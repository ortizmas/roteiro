<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\ManageProgramRecurrence;
use App\Models\Organization;
use App\Models\Person;
use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\ProgramRecurrence;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramRecurrenceTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{0: Organization, 1: Program, 2: Person, 3: string} */
    private function saturdayProgram(): array
    {
        $organization = Organization::factory()->create();
        $person = Person::factory()->create(['organization_id' => $organization->id]);
        // 2026-12-12 is a Saturday.
        $program = Program::factory()->create([
            'organization_id' => $organization->id, 'title' => 'Culto de sábado', 'date' => '2026-12-12',
            'start_time' => '19:00', 'status' => 'published', 'public_token' => 'token-original',
        ]);
        $section = $program->sections()->create(['title' => 'Abertura', 'position' => 1]);
        $louvor = $section->items()->create(['title' => 'Louvor', 'position' => 1]);
        $louvor->people()->attach($person);
        $section->items()->create(['title' => 'Música 1', 'position' => 1, 'parent_id' => $louvor->id]);

        return [$organization, $program, $person, "/api/v1/organizations/{$organization->slug}/programs/{$program->id}/recurrence"];
    }

    private function member(Organization $organization, string $role): User
    {
        return User::factory()->hasAttached($organization, ['role' => $role], 'organizations')->create();
    }

    public function test_editor_configures_weekly_recurrence_and_generates_occurrences(): void
    {
        [$organization, $program, $person, $url] = $this->saturdayProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $this->getJson($url)->assertOk()->assertExactJson(['data' => null]);
        $this->putJson($url, ['interval_weeks' => 1, 'ends_on' => '2027-01-02', 'copy_people' => true])
            ->assertCreated()
            ->assertJsonPath('data.interval_weeks', 1)
            ->assertJsonPath('data.ends_on', '2027-01-02')
            ->assertJsonPath('data.copy_people', true)
            ->assertJsonPath('data.pending_dates', ['2026-12-19', '2026-12-26', '2027-01-02'])
            ->assertJsonPath('data.occurrences', []);

        $this->postJson("$url/generate")->assertOk()
            ->assertJsonPath('meta.created', 3)
            ->assertJsonPath('data.pending_dates', [])
            ->assertJsonPath('data.occurrences.0.date', '2026-12-19')
            ->assertJsonPath('data.occurrences.0.title', 'Culto de sábado')
            ->assertJsonPath('data.occurrences.0.status', 'draft')
            ->assertJsonPath('data.occurrences.2.date', '2027-01-02');

        $occurrence = Program::query()->where('date', '2026-12-19')->firstOrFail();
        $this->assertSame($organization->id, $occurrence->organization_id);
        $this->assertNull($occurrence->public_token);
        // Each occurrence is a full copy (sections, items, subitems and, here, people) that links back to the source.
        $this->getJson("/api/v1/organizations/{$organization->slug}/programs/{$occurrence->id}")->assertOk()
            ->assertJsonPath('data.series_program_id', $program->id)
            ->assertJsonPath('data.start_time', '19:00')
            ->assertJsonPath('data.sections.0.items.0.title', 'Louvor')
            ->assertJsonPath('data.sections.0.items.0.people.0.id', $person->id)
            ->assertJsonPath('data.sections.0.items.0.subitems.0.title', 'Música 1');
        $this->getJson("/api/v1/organizations/{$organization->slug}/programs/{$program->id}")
            ->assertJsonPath('data.series_program_id', null);

        // The source program stays untouched.
        $this->assertDatabaseHas('programs', ['id' => $program->id, 'status' => 'published', 'recurrence_id' => null]);
    }

    public function test_running_the_generation_again_does_not_duplicate_occurrences(): void
    {
        [$organization, $program, , $url] = $this->saturdayProgram();
        $this->actingAs($this->member($organization, 'admin'), 'web');
        $this->putJson($url, ['interval_weeks' => 2, 'ends_on' => '2027-01-09'])->assertCreated();

        $this->postJson("$url/generate")->assertJsonPath('meta.created', 2); // 26/12 and 09/01
        $this->postJson("$url/generate")->assertOk()->assertJsonPath('meta.created', 0);
        $this->assertSame(3, Program::query()->count());
        $this->assertSame(6, ProgramItem::query()->count());

        // Extending the series only fills the new dates; a deleted occurrence comes back once, never twice.
        $this->putJson($url, ['interval_weeks' => 2, 'ends_on' => '2027-02-06'])->assertOk()
            ->assertJsonPath('data.pending_dates', ['2027-01-23', '2027-02-06']);
        Program::query()->where('date', '2026-12-26')->firstOrFail()->delete();
        $this->postJson("$url/generate")->assertJsonPath('meta.created', 3);
        $this->postJson("$url/generate")->assertJsonPath('meta.created', 0);

        $dates = Program::query()->whereNotNull('recurrence_id')->orderBy('date')->pluck('date')
            ->map(fn ($date) => substr((string) $date, 0, 10))->all();
        $this->assertSame(['2026-12-26', '2027-01-09', '2027-01-23', '2027-02-06'], $dates);
    }

    public function test_the_database_rejects_a_second_occurrence_for_the_same_date(): void
    {
        [, $program] = $this->saturdayProgram();
        $rule = app(ManageProgramRecurrence::class)->configure($program, ['interval_weeks' => 1, 'ends_on' => '2026-12-19']);
        $first = Program::factory()->create(['organization_id' => $program->organization_id, 'date' => '2026-12-19']);
        $first->recurrence_id = $rule->id;
        $first->save();

        $this->expectException(UniqueConstraintViolationException::class);
        $second = Program::factory()->create(['organization_id' => $program->organization_id, 'date' => '2026-12-19']);
        $second->recurrence_id = $rule->id;
        $second->save();
    }

    public function test_people_are_not_copied_by_default(): void
    {
        [$organization, , , $url] = $this->saturdayProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');
        $this->putJson($url, ['interval_weeks' => 1, 'ends_on' => '2026-12-19'])->assertJsonPath('data.copy_people', false);
        $this->postJson("$url/generate")->assertJsonPath('meta.created', 1);

        $occurrence = Program::query()->where('date', '2026-12-19')->firstOrFail();
        $this->assertSame(0, ProgramItem::query()
            ->whereHas('section', fn ($sections) => $sections->where('program_id', $occurrence->id))
            ->whereHas('people')->count());
    }

    public function test_rule_validation(): void
    {
        [$organization, $program, , $url] = $this->saturdayProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $this->putJson($url, ['interval_weeks' => 0, 'ends_on' => '02/01/2027', 'copy_people' => 'talvez'])
            ->assertUnprocessable()->assertJsonValidationErrors(['interval_weeks', 'ends_on', 'copy_people']);
        $this->putJson($url, ['interval_weeks' => 5, 'ends_on' => '2027-01-02'])->assertJsonValidationErrors(['interval_weeks']);
        $this->putJson($url, ['interval_weeks' => 1, 'ends_on' => '2026-12-12'])
            ->assertJsonValidationErrors(['ends_on' => 'A data final deve ser depois da data do programa.']);
        $this->putJson($url, ['interval_weeks' => 1, 'ends_on' => '2027-12-13'])
            ->assertJsonValidationErrors(['ends_on' => 'A repetição pode ir no máximo até 12/12/2027 (12 meses depois da data do programa).']);
        $this->putJson($url, ['interval_weeks' => 1, 'ends_on' => '2027-12-12'])->assertCreated();

        // An occurrence cannot start a series of its own.
        $this->postJson("$url/generate")->assertOk();
        $occurrence = Program::query()->whereNotNull('recurrence_id')->firstOrFail();
        $this->putJson("/api/v1/organizations/{$organization->slug}/programs/{$occurrence->id}/recurrence",
            ['interval_weeks' => 1, 'ends_on' => '2028-01-01'])->assertJsonValidationErrors(['program']);
        $this->assertSame(1, ProgramRecurrence::query()->count());
        $this->assertSame(53, Program::query()->count()); // source + 52 Saturdays
    }

    public function test_generate_without_rule_is_404_and_removing_the_rule_keeps_the_occurrences(): void
    {
        [$organization, $program, , $url] = $this->saturdayProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $this->postJson("$url/generate")->assertNotFound()->assertJsonPath('message', 'Este programa não tem repetição configurada.');
        $this->putJson($url, ['interval_weeks' => 1, 'ends_on' => '2026-12-26'])->assertCreated();
        $this->postJson("$url/generate")->assertJsonPath('meta.created', 2);

        $this->deleteJson($url)->assertNoContent();
        $this->getJson($url)->assertExactJson(['data' => null]);
        $this->assertSame(0, ProgramRecurrence::query()->count());
        $this->assertSame(2, Program::query()->where('id', '!=', $program->id)->whereNull('recurrence_id')->count());
        $this->deleteJson($url)->assertNoContent();
    }

    public function test_templates_are_not_programs_here(): void
    {
        [$organization] = $this->saturdayProgram();
        $template = Program::factory()->create(['organization_id' => $organization->id, 'is_template' => true, 'date' => null]);
        $this->actingAs($this->member($organization, 'admin'), 'web');

        $this->putJson("/api/v1/organizations/{$organization->slug}/programs/{$template->id}/recurrence",
            ['interval_weeks' => 1, 'ends_on' => '2027-01-02'])->assertNotFound();
    }

    public function test_viewer_reads_but_cannot_change_and_other_organizations_are_blocked(): void
    {
        [$organization, $program, , $url] = $this->saturdayProgram();
        $rule = app(ManageProgramRecurrence::class)->configure($program, ['interval_weeks' => 1, 'ends_on' => '2026-12-26']);
        $otherOrganization = Organization::factory()->create();
        $outsider = $this->member($otherOrganization, 'admin');
        $outsiderProgram = Program::factory()->create(['organization_id' => $otherOrganization->id, 'date' => '2026-12-12']);
        $body = ['interval_weeks' => 1, 'ends_on' => '2027-01-02'];

        $this->getJson($url)->assertUnauthorized();
        $this->postJson("$url/generate")->assertUnauthorized();

        $this->actingAs($this->member($organization, 'viewer'), 'web');
        $this->getJson($url)->assertOk()->assertJsonPath('data.id', $rule->id);
        $this->putJson($url, $body)->assertForbidden();
        $this->postJson("$url/generate")->assertForbidden();
        $this->deleteJson($url)->assertForbidden();

        // Admin of another organization: the URL of this organization is 403 (not a member)...
        $this->app['auth']->forgetGuards();
        $this->actingAs($outsider, 'web');
        $this->getJson($url)->assertForbidden();
        $this->postJson("$url/generate")->assertForbidden();
        // ...and this program's id under their own organization is 404.
        $crossUrl = "/api/v1/organizations/{$otherOrganization->slug}/programs/{$program->id}/recurrence";
        $this->getJson($crossUrl)->assertNotFound();
        $this->putJson($crossUrl, $body)->assertNotFound();
        $this->postJson("$crossUrl/generate")->assertNotFound();
        $this->deleteJson($crossUrl)->assertNotFound();
        $this->putJson("/api/v1/organizations/{$otherOrganization->slug}/programs/{$outsiderProgram->id}/recurrence", $body)
            ->assertCreated();

        $this->assertSame(1, Program::query()->where('organization_id', $organization->id)->count());
        $this->assertDatabaseHas('program_recurrences', ['id' => $rule->id, 'ends_on' => '2026-12-26']);
    }

    public function test_super_admin_can_generate_in_any_organization(): void
    {
        [$organization, , , $url] = $this->saturdayProgram();
        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web');

        $this->putJson($url, ['interval_weeks' => 1, 'ends_on' => '2026-12-19'])->assertCreated();
        $this->postJson("$url/generate")->assertOk()->assertJsonPath('meta.created', 1);
        $this->assertSame(2, Program::query()->where('organization_id', $organization->id)->count());
    }
}
