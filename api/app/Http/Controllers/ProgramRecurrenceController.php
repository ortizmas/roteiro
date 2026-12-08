<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\ManageProgramRecurrence;
use App\Http\Requests\SaveProgramRecurrenceRequest;
use App\Http\Resources\ProgramRecurrenceResource;
use App\Models\Program;
use App\Models\ProgramRecurrence;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/** Weekly repetition of a program (EXT-02): configure the rule and generate the occurrences. */
class ProgramRecurrenceController extends Controller
{
    public function __construct(private readonly ManageProgramRecurrence $recurrence) {}

    /** The rule with its occurrences, or `{ "data": null }` when the program does not repeat. Any member. */
    public function show(Request $request): ProgramRecurrenceResource|JsonResponse
    {
        $program = $this->findProgram($request, 'view');
        $rule = $program->recurrenceRule;

        return $rule === null ? response()->json(['data' => null]) : $this->resource($rule, $program);
    }

    /** Creates or changes the rule. Already generated occurrences are kept. Admin and editor. */
    public function update(SaveProgramRecurrenceRequest $request): ProgramRecurrenceResource
    {
        $program = $this->findProgram($request, 'editPrograms');
        /** @var array{interval_weeks: int, ends_on: string, copy_people?: bool} $data */
        $data = $request->validated();

        return $this->resource($this->recurrence->configure($program, $data), $program);
    }

    /** Stops the repetition. The programs already generated stay, as regular programs. Admin and editor. */
    public function destroy(Request $request): Response
    {
        $this->findProgram($request, 'editPrograms')->recurrenceRule?->delete();

        return response()->noContent();
    }

    /** Creates the missing occurrences. Running it again never duplicates a date. Admin and editor. */
    public function generate(Request $request): ProgramRecurrenceResource
    {
        $program = $this->findProgram($request, 'editPrograms');
        $rule = $program->recurrenceRule;
        abort_if($rule === null, 404, 'Este programa não tem repetição configurada.');

        $created = $this->recurrence->generate($rule, $request->user());

        return $this->resource($rule, $program)->additional(['meta' => ['created' => count($created)]]);
    }

    private function resource(ProgramRecurrence $rule, Program $program): ProgramRecurrenceResource
    {
        // refresh() reloads the occurrences, so the answer already lists the ones just created.
        $rule->refresh()->load('occurrences');

        return new ProgramRecurrenceResource($rule, $this->recurrence->pendingDates($rule, $program));
    }

    /** Looks the program up inside the organization of the URL; templates and other organizations' ids are 404. */
    private function findProgram(Request $request, string $ability): Program
    {
        $organization = $request->route('organization');
        Gate::authorize($ability, $organization);

        $program = $organization->programs()->where('is_template', false)->find($request->route('program'));
        abort_if($program === null, 404, 'Programa não encontrado nesta instituição.');

        return $program;
    }
}
