<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramRecalculateTimesTest extends TestCase
{
    use RefreshDatabase;

    private function member(Organization $organization, string $role): User
    {
        return User::factory()->hasAttached($organization, ['role' => $role], 'organizations')->create();
    }

    private function url(Organization $organization, Program $program): string
    {
        return "/api/v1/organizations/{$organization->slug}/programs/{$program->id}/recalculate-times";
    }

    /** @return array{0: Organization, 1: Program, 2: array<string, ProgramItem>} */
    private function program(string $start = '09:00'): array
    {
        $organization = Organization::factory()->create();
        $program = Program::factory()->create(['organization_id' => $organization->id, 'start_time' => $start]);

        // Sections and items are created out of order on purpose: what counts is "position".
        $culto = $program->sections()->create(['title' => 'Culto', 'position' => 2]);
        $escola = $program->sections()->create(['title' => 'Escola Sabatina', 'position' => 1]);
        $items = [
            'abertura' => $escola->items()->create(['title' => 'Abertura', 'position' => 1, 'duration_minutes' => 10, 'start_time' => '08:00']),
            'saida' => $escola->items()->create(['title' => 'Música de saída', 'position' => 3]),
            'manual' => $escola->items()->create(['title' => 'Aviso', 'position' => 4, 'start_time' => '09:12']),
            'licao' => $escola->items()->create(['title' => 'Lição', 'position' => 2, 'duration_minutes' => 45]),
            'hino' => $culto->items()->create(['title' => 'Hino', 'position' => 1, 'duration_minutes' => 5]),
            'sermao' => $culto->items()->create(['title' => 'Sermão', 'position' => 2, 'duration_minutes' => 40]),
        ];
        $items['oracao'] = $escola->items()->create([
            'title' => 'Oração', 'position' => 1, 'parent_id' => $items['abertura']->id, 'duration_minutes' => 3, 'start_time' => '07:00',
        ]);

        return [$organization, $program, $items];
    }

    private function time(ProgramItem $item): ?string
    {
        $time = $item->refresh()->start_time;

        return $time === null ? null : substr($time, 0, 5);
    }

    public function test_editor_recalculates_times_from_durations_in_persisted_order(): void
    {
        [$organization, $program, $items] = $this->program();
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $response = $this->postJson($this->url($organization, $program))->assertOk();

        $this->assertSame('09:00', $this->time($items['abertura']));
        $this->assertSame('09:10', $this->time($items['licao']));
        $this->assertSame('09:55', $this->time($items['hino']));
        $this->assertSame('10:00', $this->time($items['sermao']));
        // The answer is the full detail, already with the new times.
        $response->assertJsonPath('data.sections.0.items.1.start_time', '09:10')
            ->assertJsonPath('data.sections.1.items.1.start_time', '10:00');
    }

    public function test_items_without_duration_keep_their_time_and_do_not_move_the_clock(): void
    {
        [$organization, $program, $items] = $this->program();
        $this->actingAs($this->member($organization, 'admin'), 'web');

        $this->postJson($this->url($organization, $program))->assertOk();

        $this->assertNull($this->time($items['saida']));
        $this->assertSame('09:12', $this->time($items['manual']));
        // Subitems belong to their parent's time slot and are left alone.
        $this->assertSame('07:00', $this->time($items['oracao']));
        // Lição (45 min) ends at 09:55 even with two items without duration in between.
        $this->assertSame('09:55', $this->time($items['hino']));
    }

    public function test_times_wrap_past_midnight(): void
    {
        [$organization, $program, $items] = $this->program('23:30');
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $this->postJson($this->url($organization, $program))->assertOk();

        $this->assertSame('23:40', $this->time($items['licao']));
        $this->assertSame('00:25', $this->time($items['hino']));
    }

    public function test_program_without_start_time_returns_422_and_changes_nothing(): void
    {
        [$organization, $program, $items] = $this->program();
        $program->update(['start_time' => null]);
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $this->postJson($this->url($organization, $program))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['start_time']);

        $this->assertSame('08:00', $this->time($items['abertura']));
    }

    public function test_reordering_only_keeps_manual_times(): void
    {
        [$organization, $program, $items] = $this->program();
        $this->actingAs($this->member($organization, 'editor'), 'web');
        $section = $items['abertura']->section;
        $current = [$items['abertura']->id, $items['licao']->id, $items['saida']->id, $items['manual']->id];

        $this->putJson("/api/v1/organizations/{$organization->slug}/sections/{$section->id}/items/reorder", [
            'ids' => array_reverse($current), 'expected_ids' => $current,
        ])->assertNoContent();

        // Nothing was recalculated: each item kept exactly the time it had.
        $this->assertSame('08:00', $this->time($items['abertura']));
        $this->assertNull($this->time($items['licao']));
        $this->assertSame('09:12', $this->time($items['manual']));
    }

    public function test_viewers_and_other_organizations_cannot_recalculate(): void
    {
        [$organization, $program, $items] = $this->program();
        [$otherOrganization, $otherProgram] = $this->program();

        $user = $this->member($organization, 'viewer');
        $this->actingAs($user, 'web')->postJson($this->url($organization, $program))->assertForbidden();
        $this->assertSame('08:00', $this->time($items['abertura']));

        // Same user promoted to editor (the auth guard keeps the user resolved in the first request).
        $user->organizations()->updateExistingPivot($organization->id, ['role' => 'editor']);
        // Program of another organization through my organization's URL: 404.
        $this->postJson($this->url($organization, $otherProgram))->assertNotFound();
        // My credentials on the other organization's URL: 403 from the membership middleware.
        $this->postJson($this->url($otherOrganization, $otherProgram))->assertForbidden();
        // Templates are not programs: 404 as well.
        $template = Program::factory()->create(['organization_id' => $organization->id, 'is_template' => true, 'start_time' => '09:00']);
        $this->postJson($this->url($organization, $template))->assertNotFound();
    }
}
