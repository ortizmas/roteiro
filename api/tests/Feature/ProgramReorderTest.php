<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramReorderTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_can_reorder_each_group_and_stale_updates_are_rejected(): void
    {
        $organization = Organization::factory()->create();
        $editor = User::factory()->hasAttached($organization, ['role' => 'editor'], 'organizations')->create();
        $program = Program::factory()->create(['organization_id' => $organization->id]);
        $first = $program->sections()->create(['title' => 'A', 'position' => 1]);
        $second = $program->sections()->create(['title' => 'B', 'position' => 2]);
        $a = $first->items()->create(['title' => 'A', 'position' => 1, 'start_time' => '09:00']);
        $b = $first->items()->create(['title' => 'B', 'position' => 2]);
        $childA = $first->items()->create(['title' => 'A1', 'position' => 1, 'parent_id' => $a->id]);
        $childB = $first->items()->create(['title' => 'A2', 'position' => 2, 'parent_id' => $a->id]);
        $base = "/api/v1/organizations/{$organization->slug}";
        $detail = "$base/programs/{$program->id}";
        $items = "$base/sections/{$first->id}/items/reorder";
        $sections = "$detail/sections/reorder";
        $this->actingAs($editor, 'web');

        $order = ['ids' => [$second->id, $first->id], 'expected_ids' => [$first->id, $second->id]];
        $this->putJson($sections, $order)->assertNoContent();
        $this->putJson($sections, $order)->assertNoContent();
        $this->putJson($sections, ['ids' => $order['expected_ids'], 'expected_ids' => $order['expected_ids']])->assertConflict();

        $expected = [$a->id, $b->id];
        $this->putJson($items, ['ids' => [$a->id, $a->id], 'expected_ids' => $expected])->assertUnprocessable();
        $this->putJson($items, ['ids' => [$a->id], 'expected_ids' => $expected])->assertUnprocessable();
        $this->putJson($items, ['ids' => [$a->id, $childA->id], 'expected_ids' => $expected])->assertUnprocessable();
        $this->putJson($items, ['ids' => [$b->id, $a->id], 'expected_ids' => $expected])->assertNoContent();
        $this->putJson($items, [
            'parent_id' => $a->id,
            'ids' => [$childB->id, $childA->id],
            'expected_ids' => [$childA->id, $childB->id],
        ])->assertNoContent();

        $this->getJson($detail)->assertOk()
            ->assertJsonPath('data.sections.0.id', $second->id)
            ->assertJsonPath('data.sections.0.position', 1)
            ->assertJsonPath('data.sections.1.items.0.id', $b->id)
            ->assertJsonPath('data.sections.1.items.1.start_time', '09:00')
            ->assertJsonPath('data.sections.1.items.1.subitems.0.id', $childB->id)
            ->assertJsonPath('data.sections.1.items.1.subitems.0.position', 1);
    }

    public function test_viewers_and_cross_organization_requests_cannot_reorder(): void
    {
        $organization = Organization::factory()->create();
        $program = Program::factory()->create(['organization_id' => $organization->id]);
        $outside = Program::factory()->create();
        $user = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();
        $base = "/api/v1/organizations/{$organization->slug}/programs";
        $empty = ['ids' => [], 'expected_ids' => []];

        $this->actingAs($user, 'web')->putJson("$base/{$program->id}/sections/reorder", $empty)->assertForbidden();
        $user->organizations()->updateExistingPivot($organization->id, ['role' => 'editor']);
        $this->putJson("$base/{$outside->id}/sections/reorder", $empty)->assertNotFound();
        $this->putJson("$base/{$program->id}/sections/reorder", $empty)->assertNoContent();
    }
}
