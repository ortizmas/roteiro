<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramTest extends TestCase
{
    use RefreshDatabase;

    public function test_viewer_can_filter_and_read_programs_without_crossing_organizations(): void
    {
        $organization = Organization::factory()->create();
        $viewer = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();
        $program = Program::factory()->create(['organization_id' => $organization->id, 'date' => '2026-12-12']);
        Program::factory()->create(['organization_id' => $organization->id, 'date' => '2026-12-12', 'status' => 'published']);
        Program::factory()->create(['organization_id' => $organization->id, 'date' => '2026-12-13']);
        $outside = Program::factory()->create(['date' => '2026-12-12']);
        $url = "/api/v1/organizations/{$organization->slug}/programs";

        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($viewer, 'web');
        $this->getJson("$url?date=2026-12-12&status=draft")->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $program->id);
        $this->getJson("$url/{$program->id}")->assertOk();
        $this->getJson("$url/{$outside->id}")->assertNotFound();
        $this->postJson($url, [])->assertForbidden();
        $this->putJson("$url/{$program->id}", [])->assertForbidden();
        $this->deleteJson("$url/{$program->id}")->assertForbidden();
    }

    public function test_editor_can_create_and_update_but_cannot_delete(): void
    {
        $organization = Organization::factory()->create();
        $editor = User::factory()->hasAttached($organization, ['role' => 'editor'], 'organizations')->create();
        $url = "/api/v1/organizations/{$organization->slug}/programs";
        $data = ['title' => 'Culto', 'date' => '2026-12-12', 'start_time' => '09:00', 'location' => 'Salão'];

        $this->actingAs($editor, 'web');
        $this->postJson($url, [...$data, 'status' => 'invalid', 'organization_id' => 1])
            ->assertUnprocessable()->assertJsonValidationErrors(['status', 'organization_id']);
        $id = $this->postJson($url, $data)->assertCreated()
            ->assertJsonPath('data.start_time', '09:00')->assertJsonPath('data.status', 'draft')->json('data.id');
        $this->assertDatabaseHas('programs', ['id' => $id, 'created_by' => $editor->id, 'organization_id' => $organization->id]);
        $this->putJson("$url/$id", [...$data, 'status' => 'published'])->assertOk()
            ->assertJsonPath('data.status', 'published');
        $this->deleteJson("$url/$id")->assertForbidden();
    }

    public function test_local_admin_and_super_admin_can_delete_programs(): void
    {
        $organization = Organization::factory()->create();
        $admin = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $program = Program::factory()->create(['organization_id' => $organization->id]);
        $outside = Program::factory()->create();
        $url = "/api/v1/organizations/{$organization->slug}/programs";

        $this->actingAs($admin, 'web');
        $this->deleteJson("$url/{$outside->id}")->assertNotFound();
        $this->deleteJson("$url/{$program->id}")->assertNoContent();
        $this->assertDatabaseMissing('programs', ['id' => $program->id]);

        $this->app['auth']->forgetGuards();
        $outsideSlug = Organization::findOrFail($outside->organization_id)->slug;
        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web')
            ->deleteJson("/api/v1/organizations/$outsideSlug/programs/{$outside->id}")->assertNoContent();
    }
}
