<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Models\ProgramSection;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ProgramSection */
class ProgramSectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'position' => $this->position,
            'items' => ProgramItemResource::collection($this->whenLoaded('items')),
        ];
    }
}
