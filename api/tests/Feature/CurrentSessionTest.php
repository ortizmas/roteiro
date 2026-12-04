<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CurrentSessionTest extends TestCase
{
    use RefreshDatabase;

    public function test_me_returns_only_the_current_users_institutions_and_roles(): void
    {
        $church = Organization::factory()->create();
        $company = Organization::factory()->create(['type' => 'company']);
        $outside = Organization::factory()->create();
        User::factory()->hasAttached($outside, ['role' => 'admin'], 'organizations')->create();

        $user = User::factory()
            ->hasAttached($church, ['role' => 'admin'], 'organizations')
            ->hasAttached($company, ['role' => 'viewer'], 'organizations')
            ->create();

        $this->actingAs($user, 'web')->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonPath('data.is_super_admin', false)
            ->assertJsonCount(2, 'data.organizations')
            ->assertJsonFragment(['id' => $church->id, 'role' => 'admin'])
            ->assertJsonFragment(['id' => $company->id, 'role' => 'viewer'])
            ->assertJsonMissing(['slug' => $outside->slug])
            ->assertJsonMissingPath('data.password');
    }

    public function test_me_returns_an_empty_list_for_a_user_without_memberships(): void
    {
        $this->actingAs(User::factory()->create(), 'web')
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.organizations', []);
    }

    public function test_both_routes_require_authentication(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->postJson('/api/v1/auth/logout')->assertUnauthorized();
    }

    public function test_logout_invalidates_the_session_and_regenerates_the_csrf_token(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);
        $headers = ['Origin' => 'http://localhost:5173'];
        $session = $this->app['session.store'];

        $this->actingAs(User::factory()->create(), 'web')
            ->withSession(['_token' => 'old-csrf-token', 'session-data' => 'old-value']);

        $this->postJson('/api/v1/auth/logout', [], $headers)
            ->assertNoContent()
            ->assertSessionMissing('session-data');

        $this->assertNotSame('old-csrf-token', $session->token());
        $this->assertGuest('web');
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/auth/me', $headers)->assertUnauthorized();
    }
}
