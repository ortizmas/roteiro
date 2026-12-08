<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\SongFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['title', 'artist', 'key', 'link'])]
class Song extends Model
{
    /** @use HasFactory<SongFactory> */
    use HasFactory;
}
