<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Organization;
use App\Models\User;

class OrganizationPolicy
{
    public function create(User $user): bool
    {
        return (bool) $user->is_super_admin;
    }

    public function view(User $user, Organization $organization): bool
    {
        return $user->is_super_admin
            || ($organization->active && $user->organizations()->whereKey($organization->getKey())
                ->wherePivotIn('role', ['admin', 'editor', 'viewer'])->exists());
    }

    public function update(User $user, Organization $organization): bool
    {
        return $user->is_super_admin
            || ($organization->active && $user->organizations()->whereKey($organization->getKey())
                ->wherePivot('role', 'admin')->exists());
    }

    public function manageMembers(User $user, Organization $organization): bool
    {
        return $this->update($user, $organization);
    }

    public function managePeople(User $user, Organization $organization): bool
    {
        return $this->editPrograms($user, $organization);
    }

    /** Templates follow the "Gerenciar pessoas e modelos" row of the plan: admin and editor. */
    public function manageTemplates(User $user, Organization $organization): bool
    {
        return $this->editPrograms($user, $organization);
    }

    /** Song library: every member reads it; admin and editor manage it, like people and templates. */
    public function manageSongs(User $user, Organization $organization): bool
    {
        return $this->editPrograms($user, $organization);
    }

    public function editPrograms(User $user, Organization $organization): bool
    {
        return $user->is_super_admin
            || ($organization->active && $user->organizations()->whereKey($organization->getKey())
                ->wherePivotIn('role', ['admin', 'editor'])->exists());
    }

    public function deletePrograms(User $user, Organization $organization): bool
    {
        return $this->update($user, $organization);
    }
}
