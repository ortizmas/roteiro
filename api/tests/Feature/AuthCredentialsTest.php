<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthCredentialsTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_creates_an_unprivileged_user_with_a_hashed_password(): void
    {
        $payload = [
            'name' => 'Pessoa Exemplo',
            'email' => 'pessoa@example.com',
            'password' => 'senha-segura',
            'password_confirmation' => 'senha-segura',
            'is_super_admin' => true,
        ];

        $this->postJson('/api/v1/auth/register', $payload)
            ->assertCreated()
            ->assertJsonPath('data.is_super_admin', false)
            ->assertJsonMissingPath('data.password');

        $user = User::whereEmail($payload['email'])->sole();
        $this->assertFalse($user->is_super_admin);
        $this->assertTrue(Hash::check($payload['password'], $user->password));

        $this->postJson('/api/v1/auth/register', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }

    public function test_registration_requires_valid_fields_and_a_password_confirmation(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'email' => 'invalido',
            'password' => 'senha-segura',
        ])->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_login_authenticates_the_web_session(): void
    {
        $user = User::factory()->create();
        config(['sanctum.stateful' => ['localhost:5173']]);
        $headers = ['Origin' => 'http://localhost:5173'];

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonMissingPath('data.password')
            ->assertCookie(config('session.cookie'));

        $this->assertAuthenticatedAs($user, 'web');
    }

    public function test_failed_login_attempts_are_limited(): void
    {
        $user = User::factory()->create();
        config(['sanctum.stateful' => ['localhost:5173']]);
        $headers = ['Origin' => 'http://localhost:5173'];
        $credentials = ['email' => $user->email, 'password' => 'errada'];

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/login', $credentials, $headers)
                ->assertUnprocessable()
                ->assertJsonValidationErrors('email');
        }

        $this->postJson('/api/v1/auth/login', $credentials, $headers)->assertTooManyRequests();
        $this->assertGuest('web');
    }

    public function test_registration_attempts_are_limited(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/auth/register', [])->assertUnprocessable();
        }

        $this->postJson('/api/v1/auth/register', [])->assertTooManyRequests();
    }
}
