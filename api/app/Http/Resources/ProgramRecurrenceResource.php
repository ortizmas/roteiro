<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\ProgramRecurrence;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ProgramRecurrence
 *
 * The controller passes `pending_dates` (dates of the series still without a program) because it depends on the Action.
 */
class ProgramRecurrenceResource extends JsonResource
{
    /** @param  list<string>  $pendingDates */
    public function __construct(ProgramRecurrence $rule, private readonly array $pendingDates = [])
    {
        parent::__construct($rule);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'program_id' => $this->program_id,
            'interval_weeks' => $this->interval_weeks,
            'ends_on' => substr((string) $this->ends_on, 0, 10),
            'copy_people' => $this->copy_people,
            'pending_dates' => $this->pendingDates,
            // Short summary of each occurrence: enough to list and link them.
            'occurrences' => $this->occurrences->map(fn ($program) => [
                'id' => $program->id,
                'title' => $program->title,
                'date' => substr((string) $program->date, 0, 10),
                'status' => $program->status,
            ])->values(),
        ];
    }
}
