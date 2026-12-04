<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Tests\TestCase;

class OrganizationAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_must_authenticate_before_organization_lookup(): void
    {
        $this->getJson('/api/v1/organizations/missing')->assertUnauthorized();
    }

    public function test_authenticated_users_receive_not_found_for_unknown_organizations(): void
    {
        $this->actingAs(User::factory()->create(), 'web')
            ->getJson('/api/v1/organizations/missing')
            ->assertNotFound()
            ->assertExactJson(['message' => 'Instituição não encontrada.']);
    }

    public function test_members_can_only_access_active_linked_organizations(): void
    {
        $active = Organization::factory()->create();
        $suspended = Organization::factory()->create(['active' => false]);
        $unlinked = Organization::factory()->create();

        $user = User::factory()
            ->hasAttached($active, ['role' => 'viewer'], 'organizations')
            ->hasAttached($suspended, ['role' => 'admin'], 'organizations')
            ->create();

        $this->actingAs($user, 'web');
        $this->getJson("/api/v1/organizations/{$active->slug}")
            ->assertOk()
            ->assertJsonPath('data.slug', $active->slug);
        $this->getJson("/api/v1/organizations/{$suspended->slug}")->assertForbidden();
        $this->getJson("/api/v1/organizations/{$unlinked->slug}")->assertForbidden();
    }

    public function test_super_admin_can_access_active_and_suspended_organizations_without_membership(): void
    {
        $active = Organization::factory()->create();
        $suspended = Organization::factory()->create(['active' => false]);

        $admin = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($admin, 'web');
        $this->assertTrue(Gate::forUser($admin)->allows('update', $suspended));
        $this->getJson("/api/v1/organizations/{$active->slug}")->assertOk();
        $this->getJson("/api/v1/organizations/{$suspended->slug}")->assertOk();
    }

    public function test_detail_and_update_permissions_follow_the_role_in_each_organization(): void
    {
        $user = User::factory()->create();

        foreach (['admin', 'editor', 'viewer'] as $role) {
            $organization = Organization::factory()->create();
            $user->organizations()->attach($organization, ['role' => $role]);

            $this->actingAs($user, 'web')->getJson("/api/v1/organizations/{$organization->slug}")
                ->assertOk()
                ->assertExactJson(['data' => [
                    'id' => $organization->id,
                    'name' => $organization->name,
                    'slug' => $organization->slug,
                    'type' => $organization->type,
                    'active' => true,
                ]]);

            $this->assertSame($role === 'admin', Gate::forUser($user)->allows('update', $organization));
        }
    }
}
