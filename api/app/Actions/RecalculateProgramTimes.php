<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Program;
use App\Models\ProgramItem;
use Illuminate\Validation\ValidationException;

/**
 * Rewrites the start time of the program's items from their durations, only when someone asks for it
 * (reordering never touches times, so manual adjustments survive a drag and drop).
 *
 * Rules:
 * - The clock starts at the program's start time and walks the top-level items in the persisted order
 *   (section position, then item position).
 * - An item with a duration gets the current clock time, and the clock moves forward by its duration.
 * - An item without a duration keeps its current time (even empty) and does not move the clock.
 * - Subitems happen inside their parent's time, so they are never changed.
 * - Past midnight the time wraps around (23:50 + 20 min = 00:10), like the item form does in the web app.
 */
class RecalculateProgramTimes
{
    public function execute(Program $program): Program
    {
        if ($program->start_time === null) {
            throw ValidationException::withMessages([
                'start_time' => 'Defina o horário de início do programa para recalcular os horários.',
            ]);
        }

        $clock = $this->toMinutes($program->start_time);

        $items = ProgramItem::query()
            ->join('program_sections', 'program_sections.id', '=', 'program_items.program_section_id')
            ->where('program_sections.program_id', $program->id)
            ->whereNull('program_items.parent_id')
            ->orderBy('program_sections.position')->orderBy('program_sections.id')
            ->orderBy('program_items.position')->orderBy('program_items.id')
            ->select('program_items.*')
            ->get();

        foreach ($items as $item) {
            if ($item->duration_minutes === null) {
                continue;
            }

            $item->start_time = $this->toTime($clock);
            $item->save();
            $clock += (int) $item->duration_minutes;
        }

        return $program;
    }

    /** "HH:MM" or "HH:MM:SS" to minutes since midnight. */
    private function toMinutes(string $time): int
    {
        [$hours, $minutes] = array_map('intval', explode(':', $time));

        return $hours * 60 + $minutes;
    }

    private function toTime(int $minutes): string
    {
        $minutes %= 24 * 60;

        return sprintf('%02d:%02d', intdiv($minutes, 60), $minutes % 60);
    }
}
