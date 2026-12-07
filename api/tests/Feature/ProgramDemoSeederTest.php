<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\User;
use Database\Seeders\ProgramDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_program_is_seeded_once_and_available_through_the_api(): void
    {
        $this->seed(ProgramDemoSeeder::class);
        $this->seed(ProgramDemoSeeder::class);

        $organization = Organization::query()->where('slug', 'roteiro-demo-21-11')->sole();
        $program = $organization->programs()->sole();
        $viewer = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();

        $this->actingAs($viewer, 'web')->getJson("/api/v1/organizations/{$organization->slug}/programs/{$program->id}")
            ->assertOk()
            ->assertJsonPath('data.date', '2026-11-21')
            ->assertJsonCount(2, 'data.sections')
            ->assertJsonCount(6, 'data.sections.0.items')
            ->assertJsonCount(9, 'data.sections.1.items')
            ->assertJsonCount(3, 'data.sections.0.items.1.subitems')
            ->assertJsonPath('data.sections.1.items.2.people.0.name', 'Josy Aquino')
            ->assertJsonPath('data.sections.1.items.8.status', 'pending');
    }
}
