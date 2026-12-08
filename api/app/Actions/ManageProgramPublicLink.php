<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Program;
use Illuminate\Support\Str;

/**
 * Creates, replaces or removes the public read-only link of a program.
 * The link is only a long random token: whoever has it can read the published program, without login.
 */
class ManageProgramPublicLink
{
    /** 48 letters and digits (about 285 bits of randomness): impossible to guess. */
    public const TOKEN_LENGTH = 48;

    /** Generates a new token. If the program already had one, the old link stops working. */
    public function regenerate(Program $program): Program
    {
        do {
            $token = Str::random(self::TOKEN_LENGTH);
        } while (Program::query()->where('public_token', $token)->exists());

        $program->public_token = $token;
        $program->save();

        return $program;
    }

    public function revoke(Program $program): Program
    {
        $program->public_token = null;
        $program->save();

        return $program;
    }
}
