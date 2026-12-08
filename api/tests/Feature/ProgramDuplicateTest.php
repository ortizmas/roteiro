<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Person;
use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramDuplicateTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{0: Organization, 1: Program, 2: Person} */
    private function programWithStructure(): array
    {
        $organization = Organization::factory()->create();
        $person = Person::factory()->create(['organization_id' => $organization->id]);
        $program = Program::factory()->create([
            'organization_id' => $organization->id, 'title' => 'Culto de domingo', 'date' => '2026-12-13',
            'start_time' => '09:00', 'location' => 'Templo', 'status' => 'published', 'public_token' => 'token-original',
        ]);

        // Positions are created out of order on purpose: the copy must follow position, not id.
        $second = $program->sections()->create(['title' => 'Palavra', 'position' => 2]);
        $first = $program->sections()->create(['title' => 'Abertura', 'position' => 1]);
        $first->items()->create(['title' => 'Avisos', 'position' => 2]);
        $louvor = $first->items()->create(['title' => 'Louvor', 'position' => 1, 'duration_minutes' => 15, 'notes' => 'Banda']);
        $louvor->people()->attach($person);
        $first->items()->create(['title' => 'Música 2', 'position' => 2, 'parent_id' => $louvor->id]);
        $musica = $first->items()->create(['title' => 'Música 1', 'position' => 1, 'parent_id' => $louvor->id, 'status' => 'confirmed']);
        $musica->people()->attach($person);
        $second->items()->create(['title' => 'Pregação', 'position' => 1, 'start_time' => '10:00']);

        return [$organization, $program, $person];
    }

    public function test_editor_duplicates_structure_in_order_with_new_ids_and_keeps_the_original(): void
    {
        [$organization, $program, $person] = $this->programWithStructure();
        $editor = User::factory()->hasAttached($organization, ['role' => 'editor'], 'organizations')->create();
        $url = "/api/v1/organizations/{$organization->slug}/programs";
        $originalItemIds = ProgramItem::query()->pluck('id')->all();

        $this->actingAs($editor, 'web');
        $response = $this->postJson("$url/{$program->id}/duplicate", ['date' => '2026-12-20', 'copy_people' => true])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Culto de domingo (cópia)')
            ->assertJsonPath('data.date', '2026-12-20')
            ->assertJsonPath('data.start_time', '09:00')
            ->assertJsonPath('data.location', 'Templo')
            ->assertJsonPath('data.status', 'draft');
        $copyId = $response->json('data.id');
        $this->assertNotSame($program->id, $copyId);

        $copy = Program::findOrFail($copyId);
        $this->assertSame($organization->id, $copy->organization_id);
        $this->assertSame($editor->id, $copy->created_by);
        $this->assertNull($copy->public_token);

        $detail = $this->getJson("$url/$copyId")->assertOk()
            ->assertJsonPath('data.sections.0.title', 'Abertura')
            ->assertJsonPath('data.sections.1.title', 'Palavra')
            ->assertJsonPath('data.sections.0.items.0.title', 'Louvor')
            ->assertJsonPath('data.sections.0.items.0.duration_minutes', 15)
            ->assertJsonPath('data.sections.0.items.0.notes', 'Banda')
            ->assertJsonPath('data.sections.0.items.0.people.0.id', $person->id)
            ->assertJsonPath('data.sections.0.items.0.subitems.0.title', 'Música 1')
            ->assertJsonPath('data.sections.0.items.0.subitems.0.status', 'confirmed')
            ->assertJsonPath('data.sections.0.items.0.subitems.0.people.0.id', $person->id)
            ->assertJsonPath('data.sections.0.items.0.subitems.1.title', 'Música 2')
            ->assertJsonPath('data.sections.0.items.1.title', 'Avisos')
            ->assertJsonPath('data.sections.1.items.0.start_time', '10:00')
            ->json('data');

        $copiedItemIds = collect($detail['sections'])->flatMap(fn (array $section) => collect($section['items'])
            ->flatMap(fn (array $item) => [$item['id'], ...array_column($item['subitems'], 'id')]))->all();
        $this->assertCount(5, $copiedItemIds);
        $this->assertEmpty(array_intersect($copiedItemIds, $originalItemIds));

        // The original stays untouched.
        $this->assertDatabaseHas('programs', ['id' => $program->id, 'status' => 'published', 'public_token' => 'token-original']);
        $this->assertSame(5, ProgramItem::query()->whereIn('id', $originalItemIds)->count());
        $this->assertSame(10, ProgramItem::query()->count());
    }

    public function test_people_are_not_copied_by_default_and_title_can_be_changed(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $admin = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $url = "/api/v1/organizations/{$organization->slug}/programs/{$program->id}/duplicate";

        $this->actingAs($admin, 'web');
        $this->postJson($url, ['date' => '13/12/2026', 'title' => '', 'copy_people' => 'talvez'])
            ->assertUnprocessable()->assertJsonValidationErrors(['date', 'title', 'copy_people']);
        $copyId = $this->postJson($url, ['title' => 'Culto especial'])->assertCreated()
            ->assertJsonPath('data.title', 'Culto especial')
            ->assertJsonPath('data.date', '2026-12-13')
            ->json('data.id');

        $this->assertSame(0, ProgramItem::query()
            ->whereHas('section', fn ($sections) => $sections->where('program_id', $copyId))
            ->whereHas('people')->count());
    }

    public function test_viewer_and_other_organizations_cannot_duplicate(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $viewer = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();
        $otherOrganization = Organization::factory()->create();
        $outsider = User::factory()->hasAttached($otherOrganization, ['role' => 'admin'], 'organizations')->create();
        $path = "programs/{$program->id}/duplicate";

        $this->postJson("/api/v1/organizations/{$organization->slug}/$path")->assertUnauthorized();

        $this->actingAs($viewer, 'web');
        $this->postJson("/api/v1/organizations/{$organization->slug}/$path")->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->actingAs($outsider, 'web');
        // Not a member of the program's organization.
        $this->postJson("/api/v1/organizations/{$organization->slug}/$path")->assertForbidden();
        // Program id from another organization sent under the outsider's own organization.
        $this->postJson("/api/v1/organizations/{$otherOrganization->slug}/$path")->assertNotFound();

        $this->assertSame(1, Program::query()->count());
    }

    public function test_super_admin_can_duplicate_in_any_organization(): void
    {
        [$organization, $program] = $this->programWithStructure();

        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web')
            ->postJson("/api/v1/organizations/{$organization->slug}/programs/{$program->id}/duplicate")
            ->assertCreated()->assertJsonPath('data.status', 'draft');
    }
}
