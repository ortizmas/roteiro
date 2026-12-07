<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\ProgramItem;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ProgramItem */
class ProgramItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'parent_id' => $this->parent_id,
            'title' => $this->title,
            'start_time' => $this->start_time === null ? null : substr($this->start_time, 0, 5),
            'duration_minutes' => $this->duration_minutes,
            'notes' => $this->notes,
            'status' => $this->status,
            'position' => $this->position,
            'people' => PersonResource::collection($this->whenLoaded('people')),
            'subitems' => ProgramItemResource::collection($this->whenLoaded('children')),
        ];
    }
}
