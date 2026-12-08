<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\ManageProgramPublicLink;
use App\Http\Resources\PublicProgramResource;
use App\Models\Program;

/** Public read-only page of a program. No login: the token in the URL is the only key. */
class PublicProgramController extends Controller
{
    public function show(string $token): PublicProgramResource
    {
        $program = null;

        if (strlen($token) === ManageProgramPublicLink::TOKEN_LENGTH) {
            $program = Program::query()
                ->where('public_token', $token)
                ->where('status', 'published')
                ->where('is_template', false)
                ->whereHas('organization', fn ($organization) => $organization->where('active', true))
                ->with(['organization', 'sections.items' => fn ($items) => $items
                    ->whereNull('parent_id')->orderBy('position')->orderBy('id')->with(['people', 'children.people'])])
                ->first();
        }

        // Same answer for every failure (unknown, replaced, draft, template, suspended institution):
        // the response never tells whether a token once existed.
        abort_if($program === null, 404, 'Programa não encontrado.');

        return new PublicProgramResource($program);
    }
}
