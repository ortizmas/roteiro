<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Tests\TestCase;

class SpaSessionTest extends TestCase
{
    public function test_csrf_endpoint_prepares_the_spa_cookies(): void
    {
        $this->get('/sanctum/csrf-cookie')
            ->assertNoContent()
            ->assertCookie('XSRF-TOKEN', null, false)
            ->assertCookie(config('session.cookie'));
    }

    public function test_stateful_requests_without_authentication_receive_json(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);

        $this->get('/api/v1/user', ['Origin' => 'http://localhost:5173'])
            ->assertUnauthorized()
            ->assertJsonStructure(['message'])
            ->assertCookie(config('session.cookie'));
    }

    public function test_authenticated_user_can_access_the_versioned_route(): void
    {
        config(['sanctum.stateful' => ['localhost:5173']]);

        $user = User::factory()->make(['id' => 1]);

        $this->actingAs($user, 'web')
            ->getJson('/api/v1/user', ['Origin' => 'http://localhost:5173'])
            ->assertOk()
            ->assertJsonPath('id', $user->id)
            ->assertJsonMissingPath('password');
    }
}
