<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    public function test_global_routes_require_super_admin(): void
    {
        $organization = Organization::factory()->create();
        $url = "/api/v1/admin/organizations/{$organization->slug}/suspend";
        $this->getJson('/api/v1/admin/users')->assertUnauthorized();
        $this->postJson('/api/v1/admin/users', [])->assertUnauthorized();

        $member = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $this->actingAs($member, 'web');
        $this->getJson('/api/v1/admin/users')->assertForbidden();
        $this->postJson('/api/v1/admin/users', [])->assertForbidden();
        $this->patchJson("/api/v1/admin/users/{$member->id}", [])->assertForbidden();
        $this->getJson('/api/v1/admin/organizations')->assertForbidden();
        $this->postJson('/api/v1/admin/organizations', [])->assertForbidden();
        $this->patchJson($url, ['active' => false])->assertForbidden();
    }

    public function test_super_admin_can_list_create_suspend_and_reactivate(): void
    {
        $organization = Organization::factory()->create();
        $member = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $superAdmin = User::factory()->create(['is_super_admin' => true]);
        $url = "/api/v1/admin/organizations/{$organization->slug}/suspend";
        $detail = "/api/v1/organizations/{$organization->slug}";

        $this->actingAs($superAdmin, 'web');
        $this->getJson('/api/v1/admin/users')->assertOk()->assertJsonCount(2, 'data')->assertJsonMissingPath('data.0.password');
        $this->getJson('/api/v1/admin/organizations')->assertOk()->assertJsonPath('data.0.id', $organization->id);
        $this->postJson('/api/v1/admin/organizations', ['name' => 'Nova', 'slug' => 'nova', 'type' => 'other'])->assertCreated();
        $this->patchJson($url, [])->assertUnprocessable();
        $this->patchJson($url, ['active' => false])->assertOk()->assertJsonPath('data.active', false);
        $this->getJson($detail)->assertOk();

        $this->app['auth']->forgetGuards();
        $this->actingAs($member, 'web')->getJson($detail)->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->actingAs($superAdmin, 'web')->patchJson($url, ['active' => true])->assertOk()->assertJsonPath('data.active', true);

        $this->app['auth']->forgetGuards();
        $this->actingAs($member, 'web')->getJson($detail)->assertOk();
    }

    public function test_super_admin_can_create_regular_users_without_switching_session(): void
    {
        $admin = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($admin, 'web');
        $data = [
            'name' => 'Nova pessoa',
            'email' => 'nova@example.test',
            'password' => 'Senha-de-teste',
            'password_confirmation' => 'Senha-de-teste',
            'is_super_admin' => true,
        ];

        $this->postJson('/api/v1/admin/users', $data)->assertCreated()
            ->assertJsonPath('data.is_super_admin', false)
            ->assertJsonMissingPath('data.password');
        $this->postJson('/api/v1/admin/users', $data)->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.id', $admin->id);
    }

    public function test_super_admin_can_update_and_assign_a_user_to_an_organization(): void
    {
        $organization = Organization::factory()->create();
        $user = User::factory()->create();
        $admin = User::factory()->create(['is_super_admin' => true]);
        $this->actingAs($admin, 'web');

        $url = "/api/v1/admin/users/{$user->id}";
        $this->patchJson($url, ['name' => 'Atualizado', 'email' => $admin->email])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->patchJson($url, ['name' => 'Atualizado', 'email' => $user->email, 'is_super_admin' => true])
            ->assertOk()->assertJsonPath('data.name', 'Atualizado')->assertJsonPath('data.is_super_admin', false);

        $this->postJson("/api/v1/organizations/{$organization->slug}/members", [
            'user_id' => $user->id, 'role' => 'editor',
        ])->assertCreated()->assertJsonPath('data.role', 'editor');
        $this->assertDatabaseHas('organization_user', [
            'organization_id' => $organization->id, 'user_id' => $user->id, 'role' => 'editor',
        ]);
    }
}
