<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Person;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramPresentationTest extends TestCase
{
    use RefreshDatabase;

    private function member(Organization $organization, string $role): User
    {
        return User::factory()->hasAttached($organization, ['role' => $role], 'organizations')->create();
    }

    private function url(Organization $organization, Program $program): string
    {
        return "/api/v1/organizations/{$organization->slug}/programs/{$program->id}/presentation";
    }

    /** @return array{0: Organization, 1: Program} */
    private function program(): array
    {
        $organization = Organization::factory()->create();
        $ana = Person::factory()->create(['organization_id' => $organization->id, 'name' => 'Ana Lúcia']);
        $program = Program::factory()->create([
            'organization_id' => $organization->id, 'title' => 'Culto de Sábado', 'date' => '2026-11-21',
            'start_time' => '09:00', 'location' => 'Igreja Ação', 'status' => 'draft',
        ]);

        // Created out of order on purpose: the steps follow "position", not the id.
        $culto = $program->sections()->create(['title' => 'Culto', 'position' => 2]);
        $program->sections()->create(['title' => 'Bloco vazio', 'position' => 3]);
        $escola = $program->sections()->create(['title' => 'Escola Sabatina', 'position' => 1]);
        $abertura = $escola->items()->create(['title' => 'Abertura', 'position' => 2, 'start_time' => '09:05', 'duration_minutes' => 10]);
        $escola->items()->create(['title' => 'Boas-vindas', 'position' => 1, 'start_time' => '09:00']);
        $escola->items()->create(['title' => 'Oração', 'position' => 1, 'parent_id' => $abertura->id, 'duration_minutes' => 2])
            ->people()->attach($ana);
        $culto->items()->create(['title' => 'Sermão', 'position' => 2, 'duration_minutes' => 40, 'notes' => 'Texto: João 3']);
        $culto->items()->create(['title' => 'Hino final', 'position' => 3, 'start_time' => '23:50', 'duration_minutes' => 20]);
        $culto->items()->create(['title' => 'Música de saída', 'position' => 1])->people()->attach($ana);

        return [$organization, $program];
    }

    public function test_viewer_gets_top_level_items_as_steps_in_persisted_order(): void
    {
        [$organization, $program] = $this->program();
        $this->actingAs($this->member($organization, 'viewer'), 'web');

        $response = $this->getJson($this->url($organization, $program))->assertOk();

        $this->assertSame(
            ['Boas-vindas', 'Abertura', 'Música de saída', 'Sermão', 'Hino final'],
            array_column($response->json('data.steps'), 'title'),
        );
        $this->assertSame([0, 1, 2, 3, 4], array_column($response->json('data.steps'), 'index'));
        $response->assertJsonPath('data.program.title', 'Culto de Sábado')
            ->assertJsonPath('data.program.date', '2026-11-21')
            ->assertJsonPath('data.program.start_time', '09:00')
            // Date and time of the program in São Paulo, so the browser's time zone does not matter.
            ->assertJsonPath('data.starts_at', '2026-11-21T09:00:00-03:00')
            ->assertJsonPath('data.total_duration_minutes', 70)
            ->assertJsonPath('data.steps.1.section.title', 'Escola Sabatina')
            ->assertJsonPath('data.steps.3.section.title', 'Culto')
            // Subitems stay inside their parent's step, with their people.
            ->assertJsonPath('data.steps.1.subitems.0.title', 'Oração')
            ->assertJsonPath('data.steps.1.subitems.0.people.0.name', 'Ana Lúcia')
            ->assertJsonPath('data.steps.3.notes', 'Texto: João 3');
    }

    public function test_items_without_time_or_duration_have_no_countdown_or_end(): void
    {
        [$organization, $program] = $this->program();
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $steps = $this->getJson($this->url($organization, $program))->assertOk()->json('data.steps');

        // Time and duration: countdown and end time.
        $this->assertSame(['09:05', 10, '09:15', 600], [$steps[1]['start_time'], $steps[1]['duration_minutes'], $steps[1]['end_time'], $steps[1]['countdown_seconds']]);
        // Time without duration: no countdown and no end time.
        $this->assertSame(['09:00', null, null, null], [$steps[0]['start_time'], $steps[0]['duration_minutes'], $steps[0]['end_time'], $steps[0]['countdown_seconds']]);
        // Duration without time: countdown, but no time is guessed.
        $this->assertSame([null, 40, null, 2400], [$steps[3]['start_time'], $steps[3]['duration_minutes'], $steps[3]['end_time'], $steps[3]['countdown_seconds']]);
        // Neither time nor duration.
        $this->assertSame([null, null, null, null], [$steps[2]['start_time'], $steps[2]['duration_minutes'], $steps[2]['end_time'], $steps[2]['countdown_seconds']]);
        // End time wraps past midnight.
        $this->assertSame('00:10', $steps[4]['end_time']);
    }

    public function test_program_without_start_time_or_items(): void
    {
        $organization = Organization::factory()->create();
        $program = Program::factory()->create(['organization_id' => $organization->id, 'start_time' => null]);
        $program->sections()->create(['title' => 'Só o bloco', 'position' => 1]);
        $this->actingAs($this->member($organization, 'viewer'), 'web');

        $this->getJson($this->url($organization, $program))->assertOk()
            ->assertJsonPath('data.starts_at', null)
            ->assertJsonPath('data.program.start_time', null)
            ->assertJsonPath('data.total_duration_minutes', 0)
            ->assertJsonPath('data.steps', []);
    }

    public function test_guests_other_organizations_suspended_and_templates_cannot_present(): void
    {
        [$organization, $program] = $this->program();
        $otherOrganization = Organization::factory()->create();
        $outsider = $this->member($otherOrganization, 'admin');

        $this->getJson($this->url($organization, $program))->assertUnauthorized();

        $this->actingAs($outsider, 'web');
        // Not a member of the program's organization.
        $this->getJson($this->url($organization, $program))->assertForbidden();
        // Program id from another organization sent under the outsider's own organization.
        $this->getJson($this->url($otherOrganization, $program))->assertNotFound();

        $member = $this->member($organization, 'viewer');
        $this->app['auth']->forgetGuards();
        $this->actingAs($member, 'web');
        $program->forceFill(['is_template' => true, 'date' => null])->save();
        $this->getJson($this->url($organization, $program))->assertNotFound();

        $program->forceFill(['is_template' => false, 'date' => '2026-11-21'])->save();
        $organization->forceFill(['active' => false])->save();
        $this->getJson($this->url($organization, $program))->assertForbidden();
    }

    public function test_super_admin_presents_from_any_organization(): void
    {
        [$organization, $program] = $this->program();

        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web')
            ->getJson($this->url($organization, $program))
            ->assertOk()->assertJsonCount(5, 'data.steps');
    }
}
