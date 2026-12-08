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

class ProgramTemplateTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{0: Organization, 1: Program} */
    private function programWithStructure(string $type = 'church'): array
    {
        $organization = Organization::factory()->create(['type' => $type]);
        $person = Person::factory()->create(['organization_id' => $organization->id]);
        $program = Program::factory()->create([
            'organization_id' => $organization->id, 'title' => 'Culto de sábado', 'date' => '2026-11-21',
            'start_time' => '19:30', 'location' => 'Templo', 'status' => 'published', 'public_token' => 'token-original',
        ]);

        $palavra = $program->sections()->create(['title' => 'Palavra', 'position' => 2]);
        $abertura = $program->sections()->create(['title' => 'Abertura', 'position' => 1]);
        $louvor = $abertura->items()->create(['title' => 'Louvor', 'position' => 1, 'duration_minutes' => 20]);
        $louvor->people()->attach($person);
        $abertura->items()->create(['title' => 'Música 2', 'position' => 2, 'parent_id' => $louvor->id]);
        $abertura->items()->create(['title' => 'Música 1', 'position' => 1, 'parent_id' => $louvor->id]);
        $palavra->items()->create(['title' => 'Pregação', 'position' => 1]);

        return [$organization, $program];
    }

    private function member(Organization $organization, string $role): User
    {
        return User::factory()->hasAttached($organization, ['role' => $role], 'organizations')->create();
    }

    public function test_editor_saves_program_as_template_and_generates_independent_programs(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $base = "/api/v1/organizations/{$organization->slug}";
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $templateId = $this->postJson("$base/templates", ['program_id' => $program->id, 'title' => 'Modelo de culto'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Modelo de culto')
            ->assertJsonPath('data.start_time', '19:30')
            ->assertJsonPath('data.sections_count', 2)
            ->json('data.id');

        $template = Program::findOrFail($templateId);
        $this->assertTrue((bool) $template->is_template);
        $this->assertNull($template->date);
        $this->assertNull($template->public_token);
        $this->assertSame(0, ProgramItem::query()
            ->whereHas('section', fn ($sections) => $sections->where('program_id', $templateId))
            ->whereHas('people')->count(), 'Templates never keep the people assigned to items.');

        // Templates are listed apart and never show up among regular programs.
        $this->getJson("$base/templates")->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $templateId);
        $this->getJson("$base/programs")->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $program->id);
        $this->getJson("$base/programs/$templateId")->assertNotFound();
        $this->getJson("$base/templates/{$program->id}")->assertNotFound();

        $this->getJson("$base/templates/$templateId")->assertOk()
            ->assertJsonPath('data.sections.0.title', 'Abertura')
            ->assertJsonPath('data.sections.0.items.0.title', 'Louvor')
            ->assertJsonPath('data.sections.0.items.0.subitems.0.title', 'Música 1')
            ->assertJsonPath('data.sections.0.items.0.subitems.1.title', 'Música 2')
            ->assertJsonPath('data.sections.1.items.0.title', 'Pregação');

        $this->postJson("$base/templates/$templateId/apply", ['date' => '28/11/2026'])
            ->assertUnprocessable()->assertJsonValidationErrors(['date']);

        $firstId = $this->postJson("$base/templates/$templateId/apply", ['date' => '2026-11-28'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Modelo de culto')
            ->assertJsonPath('data.date', '2026-11-28')
            ->assertJsonPath('data.status', 'draft')
            ->json('data.id');
        $secondId = $this->postJson("$base/templates/$templateId/apply", ['date' => '2026-12-05', 'title' => 'Culto especial'])
            ->assertCreated()->assertJsonPath('data.title', 'Culto especial')->json('data.id');

        $this->getJson("$base/programs/$firstId")->assertOk()
            ->assertJsonPath('data.sections.0.items.0.title', 'Louvor')
            ->assertJsonPath('data.sections.0.items.0.duration_minutes', 20)
            ->assertJsonPath('data.sections.0.items.0.subitems.0.title', 'Música 1')
            ->assertJsonPath('data.sections.0.items.0.people', []);

        // Generated programs are independent: editing one changes neither the template nor the other copy.
        $firstItemId = $this->getJson("$base/programs/$firstId")->json('data.sections.0.items.0.id');
        $this->patchJson("$base/items/$firstItemId", ['title' => 'Louvor alterado'])->assertOk();
        $this->getJson("$base/templates/$templateId")->assertJsonPath('data.sections.0.items.0.title', 'Louvor');
        $this->getJson("$base/programs/$secondId")->assertJsonPath('data.sections.0.items.0.title', 'Louvor');

        // Templates are snapshots: their structure is not editable through the program editor.
        $templateItemId = $this->getJson("$base/templates/$templateId")->json('data.sections.0.items.0.id');
        $this->patchJson("$base/items/$templateItemId", ['title' => 'Outro'])->assertNotFound();

        // Deleting the template keeps the programs generated from it.
        $this->deleteJson("$base/templates/$templateId")->assertNoContent();
        $this->assertDatabaseMissing('programs', ['id' => $templateId]);
        $this->assertDatabaseHas('programs', ['id' => $firstId]);
        $this->assertDatabaseHas('programs', ['id' => $program->id, 'status' => 'published', 'public_token' => 'token-original']);
    }

    public function test_templates_and_programs_cannot_be_mixed_up_on_save(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $base = "/api/v1/organizations/{$organization->slug}";
        $this->actingAs($this->member($organization, 'admin'), 'web');

        $templateId = $this->postJson("$base/templates", ['program_id' => $program->id])
            ->assertCreated()->assertJsonPath('data.title', 'Culto de sábado')->json('data.id');

        $this->postJson("$base/templates", [])->assertUnprocessable()->assertJsonValidationErrors(['program_id']);
        // A template cannot be the source of another template.
        $this->postJson("$base/templates", ['program_id' => $templateId])
            ->assertUnprocessable()->assertJsonValidationErrors(['program_id']);
        // A regular program id is not a template.
        $this->postJson("$base/templates/{$program->id}/apply", ['date' => '2026-12-05'])->assertNotFound();
        $this->deleteJson("$base/templates/{$program->id}")->assertNotFound();
        $this->assertDatabaseHas('programs', ['id' => $program->id]);
    }

    public function test_viewer_can_list_templates_but_cannot_manage_them(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $base = "/api/v1/organizations/{$organization->slug}";
        $template = $this->saveTemplate($organization, $program);
        $this->actingAs($this->member($organization, 'viewer'), 'web');

        $this->getJson("$base/templates")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("$base/templates/suggested")->assertOk();
        $this->postJson("$base/templates", ['program_id' => $program->id])->assertForbidden();
        $this->postJson("$base/templates/{$template->id}/apply", ['date' => '2026-12-05'])->assertForbidden();
        $this->postJson("$base/templates/suggested/culto-dominical/apply", ['date' => '2026-12-05'])->assertForbidden();
        $this->deleteJson("$base/templates/{$template->id}")->assertForbidden();

        $this->assertSame(2, Program::query()->count());
    }

    public function test_other_organizations_cannot_see_or_use_templates(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $template = $this->saveTemplate($organization, $program);
        $otherOrganization = Organization::factory()->create();
        $outsider = $this->member($otherOrganization, 'admin');
        $base = "/api/v1/organizations/{$organization->slug}";
        $ownBase = "/api/v1/organizations/{$otherOrganization->slug}";

        $this->getJson("$base/templates")->assertUnauthorized();

        $this->actingAs($outsider, 'web');
        // Not a member of the template's organization.
        $this->getJson("$base/templates")->assertForbidden();
        $this->getJson("$base/templates/{$template->id}")->assertForbidden();
        $this->postJson("$base/templates/{$template->id}/apply", ['date' => '2026-12-05'])->assertForbidden();
        // Ids from another organization sent under the outsider's own organization.
        $this->getJson("$ownBase/templates")->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("$ownBase/templates/{$template->id}")->assertNotFound();
        $this->postJson("$ownBase/templates/{$template->id}/apply", ['date' => '2026-12-05'])->assertNotFound();
        $this->deleteJson("$ownBase/templates/{$template->id}")->assertNotFound();
        $this->postJson("$ownBase/templates", ['program_id' => $program->id])
            ->assertUnprocessable()->assertJsonValidationErrors(['program_id']);

        $this->assertSame(2, Program::query()->count());
        $this->assertSame(0, $otherOrganization->programs()->count());
    }

    public function test_suggested_templates_follow_the_organization_type(): void
    {
        $church = Organization::factory()->create(['type' => 'church']);
        $wedding = Organization::factory()->create(['type' => 'wedding']);
        $editor = $this->member($church, 'editor');
        $this->actingAs($editor, 'web');
        $base = "/api/v1/organizations/{$church->slug}";

        $this->getJson($base.'/templates/suggested')->assertOk()
            ->assertJsonPath('data.0.key', 'culto-dominical')
            ->assertJsonPath('data.0.sections.0.title', 'Abertura');

        $programId = $this->postJson("$base/templates/suggested/culto-dominical/apply", ['date' => '2026-12-13'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Culto dominical')
            ->assertJsonPath('data.date', '2026-12-13')
            ->assertJsonPath('data.start_time', '19:00')
            ->assertJsonPath('data.status', 'draft')
            ->json('data.id');

        $program = Program::findOrFail($programId);
        $this->assertSame($church->id, $program->organization_id);
        $this->assertSame($editor->id, $program->created_by);
        $this->assertFalse((bool) $program->is_template);

        $this->getJson("$base/programs/$programId")->assertOk()
            ->assertJsonPath('data.sections.0.title', 'Abertura')
            ->assertJsonPath('data.sections.1.items.0.title', 'Ministério de louvor')
            ->assertJsonPath('data.sections.1.items.0.subitems.0.title', 'Música 1')
            ->assertJsonPath('data.sections.1.items.0.subitems.2.title', 'Música 3')
            ->assertJsonPath('data.sections.3.items.1.title', 'Oração final e bênção');

        // A suggestion of another type (or an unknown key) is not available to this organization.
        $this->postJson("$base/templates/suggested/cerimonia-casamento/apply", ['date' => '2026-12-13'])->assertNotFound();
        $this->postJson("$base/templates/suggested/inexistente/apply", ['date' => '2026-12-13'])->assertNotFound();
        $this->postJson("$base/templates/suggested/culto-dominical/apply", [])
            ->assertUnprocessable()->assertJsonValidationErrors(['date']);

        $this->app['auth']->forgetGuards();
        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web');
        $this->getJson("/api/v1/organizations/{$wedding->slug}/templates/suggested")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.key', 'cerimonia-casamento');
        $this->postJson("/api/v1/organizations/{$wedding->slug}/templates/suggested/cerimonia-casamento/apply", [
            'date' => '2027-01-09', 'title' => 'Casamento Ana e Pedro',
        ])->assertCreated()->assertJsonPath('data.title', 'Casamento Ana e Pedro');
    }

    private function saveTemplate(Organization $organization, Program $program): Program
    {
        $admin = $this->member($organization, 'admin');
        $id = $this->actingAs($admin, 'web')
            ->postJson("/api/v1/organizations/{$organization->slug}/templates", ['program_id' => $program->id])
            ->assertCreated()->json('data.id');
        $this->app['auth']->forgetGuards();

        return Program::findOrFail($id);
    }
}
