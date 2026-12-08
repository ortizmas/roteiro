<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Mail\OrganizationInvitationMail;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class OrganizationInvitationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // No real e-mail leaves the tests: Mail::fake records what would be sent.
        Mail::fake();
    }

    private function member(Organization $organization, string $role, array $attributes = []): User
    {
        return User::factory()->hasAttached($organization, ['role' => $role], 'organizations')->create($attributes);
    }

    /** Switches the logged-in user. Sanctum caches the user between requests, so the guards are reset first. */
    private function signIn(User $user): static
    {
        $this->app['auth']->forgetGuards();

        return $this->actingAs($user, 'web');
    }

    private function invitationsUrl(Organization $organization): string
    {
        return "/api/v1/organizations/{$organization->slug}/invitations";
    }

    /** Sends an invitation as an admin and returns the plain token taken from the e-mail. */
    private function invite(Organization $organization, string $email, string $role = 'editor'): string
    {
        $admin = $this->member($organization, 'admin');
        $this->signIn($admin)
            ->postJson($this->invitationsUrl($organization), ['email' => $email, 'role' => $role])
            ->assertCreated();

        $token = null;
        Mail::assertSent(OrganizationInvitationMail::class, function (OrganizationInvitationMail $mail) use ($email, &$token): bool {
            $token = $mail->token;

            return $mail->hasTo($email);
        });
        $this->app['auth']->forgetGuards();

        return $token;
    }

    public function test_admin_invites_by_email_and_the_invited_user_accepts_with_the_role(): void
    {
        $organization = Organization::factory()->create(['name' => 'Igreja Ação']);
        $admin = $this->member($organization, 'admin', ['name' => 'Ana Admin']);

        $this->signIn($admin)
            ->postJson($this->invitationsUrl($organization), ['email' => ' Novo@Exemplo.com ', 'role' => 'editor'])
            ->assertCreated()
            ->assertJsonPath('data.email', 'novo@exemplo.com')
            ->assertJsonPath('data.role', 'editor')
            ->assertJsonPath('data.expired', false)
            ->assertJsonPath('data.invited_by', 'Ana Admin')
            ->assertJsonMissingPath('data.token')
            ->assertJsonMissingPath('data.token_hash');

        $token = null;
        Mail::assertSent(OrganizationInvitationMail::class, function (OrganizationInvitationMail $mail) use (&$token): bool {
            $token = $mail->token;

            return $mail->hasTo('novo@exemplo.com')
                && $mail->hasSubject('Convite para Igreja Ação no Roteiro')
                && $mail->acceptUrl() === 'http://localhost:5173/convites/'.$mail->token
                // The e-mail body names the institution, the inviter and the role, and carries the link.
                && str_contains($html = $mail->render(), 'Ana Admin')
                && str_contains($html, 'Editor')
                && str_contains($html, $mail->acceptUrl());
        });
        $this->assertSame(64, strlen($token));
        // Only the hash is stored.
        $this->assertDatabaseMissing('organization_invitations', ['token_hash' => $token]);
        $this->assertDatabaseHas('organization_invitations', ['token_hash' => hash('sha256', $token)]);

        $this->getJson($this->invitationsUrl($organization))->assertOk()->assertJsonCount(1, 'data');

        // The invited person opens the link without login…
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/invitations/{$token}")
            ->assertOk()
            ->assertJsonPath('data.organization.name', 'Igreja Ação')
            ->assertJsonPath('data.role', 'editor')
            ->assertJsonPath('data.email', 'novo@exemplo.com')
            ->assertJsonMissingPath('data.organization.id');

        // …but needs to be logged in to accept.
        $this->postJson("/api/v1/invitations/{$token}/accept")->assertUnauthorized();

        $invited = User::factory()->create(['email' => 'NOVO@exemplo.com']);
        $this->signIn($invited)
            ->postJson("/api/v1/invitations/{$token}/accept")
            ->assertOk()
            ->assertJsonPath('data.organization.slug', $organization->slug)
            ->assertJsonPath('data.role', 'editor');

        $this->assertSame('editor', $invited->organizations()->findOrFail($organization->id)->pivot->role);
        $this->getJson("/api/v1/organizations/{$organization->slug}")->assertOk();
        // The accepted invitation leaves the pending list.
        $this->signIn($admin)->getJson($this->invitationsUrl($organization))->assertJsonCount(0, 'data');
    }

    public function test_invitation_is_single_use(): void
    {
        $organization = Organization::factory()->create();
        $token = $this->invite($organization, 'unico@exemplo.com', 'viewer');
        $invited = User::factory()->create(['email' => 'unico@exemplo.com']);

        $this->signIn($invited)->postJson("/api/v1/invitations/{$token}/accept")->assertOk();

        // Removed afterwards, the user cannot come back with the same link.
        $organization->users()->detach($invited->id);
        $this->postJson("/api/v1/invitations/{$token}/accept")
            ->assertNotFound()
            ->assertJsonPath('message', 'Convite não encontrado.');
        $this->getJson("/api/v1/invitations/{$token}")->assertNotFound();
        $this->assertFalse($organization->users()->whereKey($invited->id)->exists());
    }

    public function test_expired_invitation_is_refused(): void
    {
        $organization = Organization::factory()->create();
        $token = $this->invite($organization, 'tarde@exemplo.com');
        $invited = User::factory()->create(['email' => 'tarde@exemplo.com']);

        $this->travel(7)->days();
        $this->travel(1)->minute();

        $this->getJson("/api/v1/invitations/{$token}")->assertStatus(410);
        $this->signIn($invited)
            ->postJson("/api/v1/invitations/{$token}/accept")
            ->assertStatus(410)
            ->assertJsonPath('message', 'Este convite expirou. Peça um novo convite ao administrador.');
        $this->assertFalse($organization->users()->whereKey($invited->id)->exists());
    }

    public function test_new_invitation_replaces_the_previous_link_for_the_same_email(): void
    {
        $organization = Organization::factory()->create();
        $old = $this->invite($organization, 'troca@exemplo.com', 'admin');
        Mail::fake();
        $new = $this->invite($organization, 'troca@exemplo.com', 'viewer');
        $invited = User::factory()->create(['email' => 'troca@exemplo.com']);

        $this->assertSame(1, $organization->invitations()->count());
        $this->signIn($invited)->postJson("/api/v1/invitations/{$old}/accept")->assertNotFound();
        $this->postJson("/api/v1/invitations/{$new}/accept")->assertOk()->assertJsonPath('data.role', 'viewer');
    }

    public function test_only_the_invited_email_can_accept(): void
    {
        $organization = Organization::factory()->create();
        $token = $this->invite($organization, 'certo@exemplo.com');
        $other = User::factory()->create(['email' => 'outro@exemplo.com']);

        $this->signIn($other)
            ->postJson("/api/v1/invitations/{$token}/accept")
            ->assertForbidden();
        $this->assertFalse($organization->users()->whereKey($other->id)->exists());
        // The invitation was not consumed by the failed attempt.
        $this->assertNull($organization->invitations()->firstOrFail()->accepted_at);
    }

    public function test_accepting_never_changes_an_existing_membership(): void
    {
        $organization = Organization::factory()->create();
        $token = $this->invite($organization, 'ja@exemplo.com', 'viewer');
        // Became admin through another path after the invitation was sent.
        $existing = $this->member($organization, 'admin', ['email' => 'ja@exemplo.com']);

        $this->signIn($existing)
            ->postJson("/api/v1/invitations/{$token}/accept")
            ->assertStatus(409);
        $this->assertSame('admin', $existing->organizations()->findOrFail($organization->id)->pivot->role);
    }

    public function test_suspended_institution_blocks_acceptance(): void
    {
        $organization = Organization::factory()->create();
        $token = $this->invite($organization, 'suspensa@exemplo.com');
        $organization->update(['active' => false]);
        $invited = User::factory()->create(['email' => 'suspensa@exemplo.com']);

        $this->getJson("/api/v1/invitations/{$token}")->assertNotFound();
        $this->signIn($invited)->postJson("/api/v1/invitations/{$token}/accept")->assertForbidden();
        $this->assertFalse($organization->users()->whereKey($invited->id)->exists());
    }

    public function test_cannot_invite_an_existing_member_and_validates_fields(): void
    {
        $organization = Organization::factory()->create();
        $admin = $this->member($organization, 'admin');
        $this->member($organization, 'viewer', ['email' => 'membro@exemplo.com']);

        $this->signIn($admin)
            ->postJson($this->invitationsUrl($organization), ['email' => 'MEMBRO@exemplo.com', 'role' => 'editor'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'Este e-mail já pertence a um membro da instituição.']);

        $this->postJson($this->invitationsUrl($organization), ['email' => 'nao-e-email', 'role' => 'dono'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'role']);

        Mail::assertNothingSent();
    }

    public function test_only_admin_or_super_admin_manage_invitations(): void
    {
        $organization = Organization::factory()->create();
        $payload = ['email' => 'x@exemplo.com', 'role' => 'viewer'];

        foreach (['editor', 'viewer'] as $role) {
            $this->signIn($this->member($organization, $role));
            $this->getJson($this->invitationsUrl($organization))->assertForbidden();
            $this->postJson($this->invitationsUrl($organization), $payload)->assertForbidden();
        }

        $this->signIn(User::factory()->create(['is_super_admin' => true]))
            ->postJson($this->invitationsUrl($organization), $payload)
            ->assertCreated();

        $this->app['auth']->forgetGuards();
        $this->postJson($this->invitationsUrl($organization), $payload)->assertUnauthorized();
        Mail::assertSentCount(1);
    }

    public function test_admin_cancels_a_pending_invitation(): void
    {
        $organization = Organization::factory()->create();
        $token = $this->invite($organization, 'cancela@exemplo.com');
        $invitation = $organization->invitations()->firstOrFail();

        $this->signIn($this->member($organization, 'admin'))
            ->deleteJson($this->invitationsUrl($organization).'/'.$invitation->id)
            ->assertNoContent();

        $this->signIn(User::factory()->create(['email' => 'cancela@exemplo.com']))
            ->postJson("/api/v1/invitations/{$token}/accept")
            ->assertNotFound();
    }

    public function test_cross_organization_access_is_blocked(): void
    {
        $organizationA = Organization::factory()->create();
        $organizationB = Organization::factory()->create();
        $this->invite($organizationB, 'b@exemplo.com');
        $invitationB = $organizationB->invitations()->firstOrFail();
        $adminA = $this->member($organizationA, 'admin');

        $this->signIn($adminA);
        // Not a member of B: the middleware blocks every route of B.
        $this->getJson($this->invitationsUrl($organizationB))->assertForbidden();
        $this->postJson($this->invitationsUrl($organizationB), ['email' => 'z@exemplo.com', 'role' => 'admin'])->assertForbidden();
        $this->deleteJson($this->invitationsUrl($organizationB).'/'.$invitationB->id)->assertForbidden();
        // B's invitation id under A's URL: not found, and nothing is deleted.
        $this->deleteJson($this->invitationsUrl($organizationA).'/'.$invitationB->id)->assertNotFound();
        $this->getJson($this->invitationsUrl($organizationA))->assertOk()->assertJsonCount(0, 'data');
        $this->assertDatabaseHas('organization_invitations', ['id' => $invitationB->id]);
    }

    public function test_unknown_or_malformed_tokens_return_not_found(): void
    {
        $user = User::factory()->create();

        $this->getJson('/api/v1/invitations/'.str_repeat('a', 64))->assertNotFound();
        $this->getJson('/api/v1/invitations/curto')->assertNotFound();
        $this->signIn($user)->postJson('/api/v1/invitations/'.str_repeat('b', 64).'/accept')->assertNotFound();
        $this->assertSame(0, OrganizationInvitation::query()->count());
    }
}
