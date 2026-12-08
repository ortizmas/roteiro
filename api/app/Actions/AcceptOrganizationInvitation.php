<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * The logged-in user accepts an invitation and becomes a member with the invited role.
 * Rules: the token is current (not used, not replaced), not expired, the institution is active
 * and the user's e-mail is the invited one. An existing membership is never changed.
 */
class AcceptOrganizationInvitation
{
    public function execute(string $token, User $user): OrganizationInvitation
    {
        $found = self::find($token);

        return $found->organization->getConnection()->transaction(function () use ($found, $user): OrganizationInvitation {
            // Lock order matches ChangeOrganizationMember (institution first) to avoid deadlocks.
            $organization = Organization::query()->lockForUpdate()->findOrFail($found->organization_id);
            // Re-read under lock: two simultaneous clicks cannot both use the same invitation.
            $invitation = OrganizationInvitation::query()->pending()->lockForUpdate()->find($found->id);

            abort_if($invitation === null, 404, 'Convite não encontrado.');
            abort_if($invitation->isExpired(), 410, 'Este convite expirou. Peça um novo convite ao administrador.');
            abort_unless($organization->active, 403, 'Esta instituição está suspensa.');
            abort_unless(Str::lower($user->email) === $invitation->email, 403, 'Este convite foi enviado para outro e-mail. Entre com a conta de '.$invitation->email.'.');
            abort_if($organization->users()->whereKey($user->id)->exists(), 409, 'Você já é membro desta instituição.');

            $organization->users()->attach($user->id, ['role' => $invitation->role]);
            $invitation->forceFill(['accepted_at' => now(), 'accepted_by' => $user->id])->save();

            return $invitation->setRelation('organization', $organization);
        }, 3);
    }

    /** Looks up a pending invitation by its plain token; 404 when unknown, used or replaced. */
    public static function find(string $token): OrganizationInvitation
    {
        $invitation = strlen($token) === SendOrganizationInvitation::TOKEN_LENGTH
            ? OrganizationInvitation::query()->pending()->with('organization')
                ->where('token_hash', OrganizationInvitation::hashToken($token))->first()
            : null;

        abort_if($invitation === null, 404, 'Convite não encontrado.');

        return $invitation;
    }
}
