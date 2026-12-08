<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\Program;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An institutional template: a program row with is_template = true.
 * Date, status and public link do not apply to templates, so they are not exposed.
 *
 * @mixin Program
 */
class ProgramTemplateResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'start_time' => $this->start_time === null ? null : substr($this->start_time, 0, 5),
            'location' => $this->location,
            'sections_count' => $this->whenCounted('sections'),
            'sections' => ProgramSectionResource::collection($this->whenLoaded('sections')),
        ];
    }
}
