<?php

declare(strict_types=1);

namespace App\Policies;

use App\Models\Organization;
use App\Models\User;

class OrganizationPolicy
{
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
}
