<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['title', 'start_time', 'duration_minutes', 'notes', 'status', 'parent_id', 'position'])]
class ProgramItem extends Model
{
    public function section(): BelongsTo
    {
        return $this->belongsTo(ProgramSection::class, 'program_section_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id')->orderBy('position')->orderBy('id');
    }

    public function people(): BelongsToMany
    {
        return $this->belongsToMany(Person::class)->orderBy('people.name')->orderBy('people.id');
    }
}
