<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrganizationMembershipTest extends TestCase
{
    use RefreshDatabase;

    public function test_memberships_expose_the_role_for_each_linked_organization(): void
    {
        $church = Organization::factory()->create();
        $company = Organization::factory()->create(['type' => 'company']);
        $other = Organization::factory()->create();

        $user = User::factory()
            ->hasAttached($church, ['role' => 'admin'], 'organizations')
            ->hasAttached($company, ['role' => 'viewer'], 'organizations')
            ->create();

        $this->assertSame([
            $church->id => 'admin',
            $company->id => 'viewer',
        ], $user->organizations->sortBy('id')->pluck('pivot.role', 'id')->all());

        $this->assertSame('admin', $church->users->sole()->pivot->role);
        $this->assertTrue($other->users->isEmpty());
        $this->assertFalse($user->refresh()->is_super_admin);
    }

    public function test_a_user_cannot_hold_duplicate_memberships_in_one_organization(): void
    {
        $organization = Organization::factory()->create();
        $user = User::factory()
            ->hasAttached($organization, ['role' => 'admin'], 'organizations')
            ->create();

        $this->expectException(UniqueConstraintViolationException::class);

        $user->organizations()->attach($organization, ['role' => 'editor']);
    }
}
