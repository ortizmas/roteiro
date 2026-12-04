<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrganizationManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_listing_requires_authentication_and_only_returns_linked_organizations(): void
    {
        $this->getJson('/api/v1/organizations')->assertUnauthorized();

        Organization::factory()->create();
        $linked = Organization::factory()->create();
        $user = User::factory()->hasAttached($linked, ['role' => 'viewer'], 'organizations')->create();

        $this->actingAs($user, 'web')->getJson('/api/v1/organizations')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $linked->id);
    }

    public function test_only_super_admin_can_create_organizations_and_input_is_validated(): void
    {
        $existing = Organization::factory()->create();
        $admin = User::factory()->hasAttached($existing, ['role' => 'admin'], 'organizations')->create();
        $data = ['name' => 'Nova instituição', 'slug' => 'nova-instituicao', 'type' => 'church'];

        $this->actingAs($admin, 'web')->postJson('/api/v1/organizations', $data)->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web');

        $this->postJson('/api/v1/organizations', array_replace($data, [
            'slug' => $existing->slug, 'type' => 'invalid', 'active' => false,
        ]))->assertUnprocessable()->assertJsonValidationErrors(['slug', 'type', 'active']);

        $this->postJson('/api/v1/organizations', $data)
            ->assertCreated()->assertJsonPath('data.slug', $data['slug'])->assertJsonPath('data.active', true);
        $this->assertDatabaseHas('organizations', $data);
    }

    public function test_updates_respect_institutional_roles_and_validate_the_slug(): void
    {
        $organization = Organization::factory()->create();
        $outside = Organization::factory()->create();
        $user = User::factory()
            ->hasAttached($organization, ['role' => 'admin'], 'organizations')
            ->hasAttached($outside, ['role' => 'editor'], 'organizations')
            ->create();
        $url = "/api/v1/organizations/{$organization->slug}";
        $outsideUrl = "/api/v1/organizations/{$outside->slug}";
        $data = ['name' => 'Nome atualizado', 'slug' => $organization->slug, 'type' => 'other'];

        $this->actingAs($user, 'web');
        $this->putJson($outsideUrl, $data)->assertForbidden();
        $this->putJson($url, array_replace($data, ['slug' => $outside->slug]))
            ->assertUnprocessable()->assertJsonValidationErrors('slug');
        $this->putJson($url, $data)->assertOk()->assertJsonPath('data.name', $data['name']);
        $this->assertDatabaseHas('organizations', ['id' => $organization->id, ...$data]);

        $this->app['auth']->forgetGuards();
        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web')
            ->putJson($outsideUrl, array_replace($data, ['slug' => $outside->slug]))->assertOk();
    }
}
