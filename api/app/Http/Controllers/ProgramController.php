<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\BuildProgramPresentation;
use App\Actions\DuplicateProgram;
use App\Actions\ExportProgram;
use App\Actions\ManageProgramPublicLink;
use App\Actions\RecalculateProgramTimes;
use App\Http\Requests\DuplicateProgramRequest;
use App\Http\Resources\ProgramResource;
use App\Models\Program;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ProgramController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $organization = $request->route('organization');
        Gate::authorize('view', $organization);

        $filters = $request->validate([
            'date' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'status' => ['sometimes', 'required', Rule::in(Program::STATUSES)],
        ]);

        return ProgramResource::collection($organization->programs()
            ->where('is_template', false)
            ->where($filters)
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->paginate()
            ->appends($filters));
    }

    public function store(Request $request): ProgramResource
    {
        $organization = $request->route('organization');
        Gate::authorize('editPrograms', $organization);

        $program = new Program($this->validateProgram($request));
        $program->created_by = $request->user()->id;
        $organization->programs()->save($program);

        return new ProgramResource($program->refresh());
    }

    public function show(Request $request): ProgramResource
    {
        return new ProgramResource($this->findProgram($request, 'view')->load(['sections.items' => fn ($items) => $items
            ->whereNull('parent_id')->orderBy('position')->orderBy('id')->with(['people', 'children.people'])])->load('occurrenceOf'));
    }

    public function update(Request $request): ProgramResource
    {
        $program = $this->findProgram($request, 'editPrograms');
        $program->update($this->validateProgram($request));

        return new ProgramResource($program->refresh());
    }

    public function destroy(Request $request): Response
    {
        $this->findProgram($request, 'deletePrograms')->delete();

        return response()->noContent();
    }

    public function duplicate(DuplicateProgramRequest $request, DuplicateProgram $action): ProgramResource
    {
        $original = $this->findProgram($request, 'editPrograms');
        /** @var array{title?: string, date?: string, copy_people?: bool} $options */
        $options = $request->validated();

        return new ProgramResource($action->execute($original, $request->user(), $options)->refresh());
    }

    /** Text ready to paste in WhatsApp. Anyone who can read the program can export it. */
    public function exportWhatsapp(Request $request, ExportProgram $export): JsonResource
    {
        $program = $this->findProgram($request, 'view');

        return new JsonResource(['format' => 'whatsapp', 'text' => $export->whatsapp($program)]);
    }

    /** PDF file download. Anyone who can read the program can export it. */
    public function exportPdf(Request $request, ExportProgram $export): Response
    {
        $program = $this->findProgram($request, 'view');

        return response($export->pdf($program), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$export->filename($program).'"',
        ]);
    }

    /**
     * Presentation mode script: one step per top-level item, in order, with countdown data.
     * Anyone who can read the program can present it (viewer included).
     */
    public function presentation(Request $request, BuildProgramPresentation $presentation): JsonResource
    {
        return new JsonResource($presentation->execute($this->findProgram($request, 'view')));
    }

    /** Creates the public link, or replaces it (the previous link stops working). Admin and editor only. */
    public function regeneratePublicLink(Request $request, ManageProgramPublicLink $link): ProgramResource
    {
        return new ProgramResource($link->regenerate($this->findProgram($request, 'editPrograms')));
    }

    /** Turns the public link off. Admin and editor only. */
    public function revokePublicLink(Request $request, ManageProgramPublicLink $link): ProgramResource
    {
        return new ProgramResource($link->revoke($this->findProgram($request, 'editPrograms')));
    }

    /**
     * Recalculates item times from their durations. Only runs when requested (never on reorder).
     * Answers with the full detail, like show(), so the screen can redraw at once.
     */
    public function recalculateTimes(Request $request, RecalculateProgramTimes $recalculate): ProgramResource
    {
        $program = $this->findProgram($request, 'editPrograms');

        // Locks the program row while the times are rewritten, the same way the structure edits do,
        // so a reorder sent at the same moment waits instead of mixing with this one.
        $program->getConnection()->transaction(function () use ($program, $recalculate): void {
            $recalculate->execute(Program::query()->lockForUpdate()->findOrFail($program->id));
        }, 3);

        return $this->show($request);
    }

    private function findProgram(Request $request, string $ability): Program
    {
        $organization = $request->route('organization');
        Gate::authorize($ability, $organization);

        $program = $organization->programs()->where('is_template', false)->find($request->route('program'));
        abort_if($program === null, 404, 'Programa não encontrado nesta instituição.');

        return $program;
    }

    /** @return array<string, mixed> */
    private function validateProgram(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'date' => ['required', 'date_format:Y-m-d'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'location' => ['nullable', 'string', 'max:255'],
            'status' => [$request->isMethod('POST') ? 'sometimes' : 'required', Rule::in(Program::STATUSES)],
            'organization_id' => ['missing'],
            'created_by' => ['missing'],
            'is_template' => ['missing'],
            'public_token' => ['missing'],
        ]);
    }
}
