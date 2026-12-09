<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\ProgramFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['title', 'date', 'start_time', 'location', 'status'])]
class Program extends Model
{
    /** @use HasFactory<ProgramFactory> */
    use HasFactory;

    public const STATUSES = ['draft', 'published'];

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function sections(): HasMany
    {
        return $this->hasMany(ProgramSection::class)->orderBy('position')->orderBy('id');
    }

    /** Assignment notices already sent or waiting in the queue (EXT-04). */
    public function notifications(): HasMany
    {
        return $this->hasMany(ProgramNotification::class);
    }

    /** Repetition rule when this program is the source of a series. */
    public function recurrenceRule(): HasOne
    {
        return $this->hasOne(ProgramRecurrence::class);
    }

    /** Rule that generated this program, when it is an occurrence of a series. */
    public function occurrenceOf(): BelongsTo
    {
        return $this->belongsTo(ProgramRecurrence::class, 'recurrence_id');
    }
}
