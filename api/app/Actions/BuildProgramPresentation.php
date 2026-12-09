<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\ProgramSection;
use Illuminate\Support\Carbon;

/**
 * Builds the presentation mode script: the program as a flat list of steps, one per top-level item,
 * in the persisted order (section position, then item position; id breaks ties).
 *
 * Rules:
 * - Subitems do not become steps: they are shown inside their parent's step.
 * - Sections without items have nothing to present and are skipped.
 * - An item without a time keeps "start_time" null; nothing is guessed.
 * - An item without a duration has no countdown ("countdown_seconds" null) and no "end_time".
 * - "end_time" is only filled when the item has both a time and a duration (wrapping past midnight).
 * - "starts_at" is the program's date and start time in America/Sao_Paulo, or null without a start time,
 *   so the web app can count down to the beginning regardless of the browser's time zone.
 */
class BuildProgramPresentation
{
    public const TIMEZONE = 'America/Sao_Paulo';

    /** @return array<string, mixed> */
    public function execute(Program $program): array
    {
        $program->load(['sections.items' => fn ($items) => $items->whereNull('parent_id')
            ->orderBy('position')->orderBy('id')->with(['people', 'children.people'])]);

        $steps = [];
        foreach ($program->sections as $section) {
            foreach ($section->items as $item) {
                $steps[] = $this->step(count($steps), $section, $item);
            }
        }

        $durations = array_filter(array_map(fn (array $step) => $step['duration_minutes'], $steps), fn ($minutes) => $minutes !== null);

        return [
            'program' => [
                'id' => $program->id,
                'title' => $program->title,
                'date' => $this->date($program),
                'start_time' => $this->time($program->start_time),
                'location' => $program->location,
                'status' => $program->status,
            ],
            'starts_at' => $this->startsAt($program),
            'total_duration_minutes' => array_sum($durations),
            'steps' => $steps,
        ];
    }

    /** @return array<string, mixed> */
    private function step(int $index, ProgramSection $section, ProgramItem $item): array
    {
        $start = $this->time($item->start_time);
        $duration = $item->duration_minutes === null ? null : (int) $item->duration_minutes;

        return [
            'index' => $index,
            'item_id' => $item->id,
            'section' => ['id' => $section->id, 'title' => $section->title],
            'title' => $item->title,
            'start_time' => $start,
            'duration_minutes' => $duration,
            'end_time' => $start !== null && $duration !== null ? $this->addMinutes($start, $duration) : null,
            'countdown_seconds' => $duration === null ? null : $duration * 60,
            'status' => $item->status,
            'notes' => $item->notes,
            'people' => $this->people($item),
            'subitems' => $item->children->map(fn (ProgramItem $child) => [
                'id' => $child->id,
                'title' => $child->title,
                'start_time' => $this->time($child->start_time),
                'duration_minutes' => $child->duration_minutes === null ? null : (int) $child->duration_minutes,
                'notes' => $child->notes,
                'people' => $this->people($child),
            ])->values()->all(),
        ];
    }

    /** @return list<array{id: int, name: string}> */
    private function people(ProgramItem $item): array
    {
        return $item->people->map(fn ($person) => ['id' => (int) $person->id, 'name' => (string) $person->name])->values()->all();
    }

    private function date(Program $program): ?string
    {
        return $program->date === null ? null : substr((string) $program->date, 0, 10);
    }

    private function startsAt(Program $program): ?string
    {
        $date = $this->date($program);
        $time = $this->time($program->start_time);
        if ($date === null || $time === null) {
            return null;
        }

        return Carbon::createFromFormat('Y-m-d H:i', $date.' '.$time, self::TIMEZONE)?->toIso8601String();
    }

    /** "HH:MM:SS" (database) to "HH:MM". */
    private function time(?string $time): ?string
    {
        return $time === null ? null : substr($time, 0, 5);
    }

    private function addMinutes(string $time, int $minutes): string
    {
        [$hours, $mins] = array_map('intval', explode(':', $time));
        $total = ($hours * 60 + $mins + $minutes) % (24 * 60);

        return sprintf('%02d:%02d', intdiv($total, 60), $total % 60);
    }
}
