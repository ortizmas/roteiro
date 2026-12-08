<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Person;
use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\ProgramSection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * What anyone with the public link can see. Only what is printed on the program:
 * no phone numbers, no internal status, no token and no organization id.
 *
 * @mixin Program
 */
class PublicProgramResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'title' => $this->title,
            'date' => $this->date,
            'start_time' => $this->time($this->start_time),
            'location' => $this->location,
            'organization' => ['name' => $this->organization->name],
            'sections' => $this->sections->map(fn (ProgramSection $section): array => [
                'id' => $section->id,
                'title' => $section->title,
                'items' => $section->items->map(fn (ProgramItem $item): array => $this->item($item))->all(),
            ])->all(),
        ];
    }

    /** @return array<string, mixed> */
    private function item(ProgramItem $item): array
    {
        return [
            'id' => $item->id,
            'title' => $item->title,
            'start_time' => $this->time($item->start_time),
            'duration_minutes' => $item->duration_minutes,
            'notes' => $item->notes,
            'people' => $item->people->map(fn (Person $person): string => $person->name)->all(),
            'subitems' => $item->relationLoaded('children')
                ? $item->children->map(fn (ProgramItem $child): array => $this->item($child))->all()
                : [],
        ];
    }

    private function time(?string $time): ?string
    {
        return $time === null ? null : substr($time, 0, 5);
    }
}
