<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Http\Middleware\EnsureOrganizationAccess;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class OrganizationAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Route::get('/api/v1/organizations/{organization}/access-test', function (Request $request) {
            return ['slug' => $request->route('organization')->slug];
        })->middleware(['api', 'auth:sanctum', EnsureOrganizationAccess::class]);
    }

    public function test_guests_must_authenticate_before_organization_lookup(): void
    {
        $this->getJson('/api/v1/organizations/missing/access-test')->assertUnauthorized();
    }

    public function test_authenticated_users_receive_not_found_for_unknown_organizations(): void
    {
        $this->actingAs(User::factory()->create(), 'web')
            ->getJson('/api/v1/organizations/missing/access-test')
            ->assertNotFound();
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
        $this->getJson("/api/v1/organizations/{$active->slug}/access-test")
            ->assertOk()
            ->assertJsonPath('slug', $active->slug);
        $this->getJson("/api/v1/organizations/{$suspended->slug}/access-test")->assertForbidden();
        $this->getJson("/api/v1/organizations/{$unlinked->slug}/access-test")->assertForbidden();
    }

    public function test_super_admin_can_access_active_and_suspended_organizations_without_membership(): void
    {
        $active = Organization::factory()->create();
        $suspended = Organization::factory()->create(['active' => false]);

        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web');
        $this->getJson("/api/v1/organizations/{$active->slug}/access-test")->assertOk();
        $this->getJson("/api/v1/organizations/{$suspended->slug}/access-test")->assertOk();
    }
}
