<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrganizationMemberTest extends TestCase
{
    use RefreshDatabase;

    public function test_local_admin_can_manage_members_without_affecting_other_organizations(): void
    {
        $organization = Organization::factory()->create();
        $outside = Organization::factory()->create();
        $admin = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $candidate = User::factory()->hasAttached($outside, ['role' => 'viewer'], 'organizations')->create();
        $url = "/api/v1/organizations/{$organization->slug}/members";
        $memberUrl = "$url/{$candidate->id}";
        $data = ['user_id' => $candidate->id, 'role' => 'editor'];

        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($admin, 'web');
        $this->getJson($url)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $admin->id);
        $this->patchJson($memberUrl, ['role' => 'admin'])->assertNotFound();
        $this->deleteJson($memberUrl)->assertNotFound();
        $this->postJson($url, [...$data, 'role' => 'super_admin'])->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->postJson($url, $data)->assertCreated()->assertJsonPath('data.role', 'editor');
        $this->postJson($url, $data)->assertUnprocessable()->assertJsonValidationErrors('user_id');
        $this->patchJson($memberUrl, ['role' => 'admin'])->assertOk()->assertJsonPath('data.role', 'admin');
        $this->deleteJson($memberUrl)->assertNoContent();

        $this->assertDatabaseHas('organization_user', ['organization_id' => $outside->id, 'user_id' => $candidate->id, 'role' => 'viewer']);
        $this->assertDatabaseMissing('organization_user', ['organization_id' => $organization->id, 'user_id' => $candidate->id]);
    }

    public function test_super_admin_cannot_remove_or_demote_the_last_local_admin(): void
    {
        $organization = Organization::factory()->create();
        $admin = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $backup = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $url = "/api/v1/organizations/{$organization->slug}/members";

        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web');
        $this->patchJson("$url/{$backup->id}", ['role' => 'viewer'])->assertOk();
        $this->patchJson("$url/{$admin->id}", ['role' => 'editor'])->assertConflict();
        $this->deleteJson("$url/{$admin->id}")->assertConflict();
        $this->assertDatabaseHas('organization_user', ['organization_id' => $organization->id, 'user_id' => $admin->id, 'role' => 'admin']);
    }

    public function test_non_admin_cannot_manage_members_even_if_admin_elsewhere(): void
    {
        $organization = Organization::factory()->create();
        $outside = Organization::factory()->create();
        $user = User::factory()
            ->hasAttached($organization, ['role' => 'editor'], 'organizations')
            ->hasAttached($outside, ['role' => 'admin'], 'organizations')
            ->create();
        $url = "/api/v1/organizations/{$organization->slug}/members";

        $this->actingAs($user, 'web');
        $this->getJson($url)->assertForbidden();
        $this->postJson($url, ['user_id' => $user->id, 'role' => 'admin'])->assertForbidden();
        $this->patchJson("$url/{$user->id}", ['role' => 'admin'])->assertForbidden();
        $this->deleteJson("$url/{$user->id}")->assertForbidden();
    }
}
