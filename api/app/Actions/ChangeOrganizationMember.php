<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ChangeOrganizationMember
{
    public function execute(Organization $organization, int $userId, ?string $role, bool $adding = false): ?User
    {
        return $organization->getConnection()->transaction(function () use ($organization, $userId, $role, $adding): ?User {
            // Serialize membership writes before checking roles or counting admins.
            $organization = $organization->newQuery()->lockForUpdate()->findOrFail($organization->getKey());
            Gate::authorize('manageMembers', $organization);

            $members = $organization->users();
            $member = $organization->users()->find($userId);

            if ($adding) {
                if ($member !== null) {
                    throw ValidationException::withMessages(['user_id' => 'Este usuário já é membro da instituição.']);
                }

                $members->attach($userId, ['role' => $role]);

                return $members->findOrFail($userId);
            }

            abort_if($member === null, 404, 'Membro não encontrado nesta instituição.');

            if ($member->pivot->role === 'admin' && $role !== 'admin'
                && $organization->users()->wherePivot('role', 'admin')->count() === 1) {
                abort(409, 'A instituição precisa manter pelo menos um administrador.');
            }

            if ($role === null) {
                $members->detach($userId);

                return null;
            }

            $members->updateExistingPivot($userId, ['role' => $role]);

            return $members->findOrFail($userId);
        }, 3);
    }
}
