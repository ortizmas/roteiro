<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Program;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Program */
class ProgramResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'date' => $this->date,
            'start_time' => $this->start_time === null ? null : substr($this->start_time, 0, 5),
            'location' => $this->location,
            'status' => $this->status,
            'sections' => ProgramSectionResource::collection($this->whenLoaded('sections')),
        ];
    }
}
