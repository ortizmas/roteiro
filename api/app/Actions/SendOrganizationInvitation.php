<?php

declare(strict_types=1);

namespace App\Actions;

use App\Mail\OrganizationInvitationMail;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\User;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Invites an e-mail address to join an institution with a role.
 * The plain token only travels inside the e-mail; the database keeps its hash.
 */
class SendOrganizationInvitation
{
    public const TOKEN_LENGTH = 64;

    public const EXPIRES_IN_DAYS = 7;

    public function execute(Organization $organization, User $inviter, string $email, string $role): OrganizationInvitation
    {
        $email = Str::lower(trim($email));
        $token = Str::random(self::TOKEN_LENGTH);

        $invitation = $organization->getConnection()->transaction(function () use ($organization, $inviter, $email, $role, $token): OrganizationInvitation {
            // Same lock as ChangeOrganizationMember: membership writes of one institution run one at a time.
            $organization = $organization->newQuery()->lockForUpdate()->findOrFail($organization->getKey());
            Gate::forUser($inviter)->authorize('manageMembers', $organization);

            if ($organization->users()->where('email', $email)->exists()) {
                throw ValidationException::withMessages(['email' => 'Este e-mail já pertence a um membro da instituição.']);
            }

            // A new invitation replaces the pending one for the same address: the old link stops working.
            $organization->invitations()->pending()->where('email', $email)->delete();

            return $organization->invitations()->create([
                'email' => $email,
                'role' => $role,
                'token_hash' => OrganizationInvitation::hashToken($token),
                'invited_by' => $inviter->id,
                'expires_at' => now()->addDays(self::EXPIRES_IN_DAYS),
            ]);
        }, 3);

        // Sent only after the commit, so the e-mail never points to an invitation that was rolled back.
        Mail::to($email)->send(new OrganizationInvitationMail($invitation, $token));

        return $invitation;
    }
}
