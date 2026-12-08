<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\CreateProgramFromSuggestion;
use App\Actions\DuplicateProgram;
use App\Http\Requests\ApplyProgramTemplateRequest;
use App\Http\Requests\StoreProgramTemplateRequest;
use App\Http\Resources\ProgramResource;
use App\Http\Resources\ProgramTemplateResource;
use App\Models\Organization;
use App\Models\Program;
use App\Support\SuggestedTemplates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class ProgramTemplateController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $organization = $this->organization($request);
        Gate::authorize('view', $organization);

        return ProgramTemplateResource::collection($organization->programs()
            ->where('is_template', true)
            ->withCount('sections')
            ->orderBy('title')
            ->orderBy('id')
            ->get());
    }

    public function show(Request $request): ProgramTemplateResource
    {
        return new ProgramTemplateResource($this->findTemplate($request, 'view')->load(['sections.items' => fn ($items) => $items
            ->whereNull('parent_id')->orderBy('position')->orderBy('id')->with('children')]));
    }

    /** Saves a copy of an existing program as a template: later changes to the program do not affect it. */
    public function store(StoreProgramTemplateRequest $request, DuplicateProgram $action): ProgramTemplateResource
    {
        $organization = $this->organization($request);
        $program = $organization->programs()->findOrFail($request->integer('program_id'));

        $template = $action->execute($program, $request->user(), [
            'title' => $request->string('title', $program->title)->toString(),
            'as_template' => true,
        ]);

        return new ProgramTemplateResource($template->loadCount('sections'));
    }

    public function destroy(Request $request): Response
    {
        $this->findTemplate($request, 'manageTemplates')->delete();

        return response()->noContent();
    }

    /** Generates a new, independent draft program from an institutional template. */
    public function apply(ApplyProgramTemplateRequest $request, DuplicateProgram $action): ProgramResource
    {
        $template = $this->findTemplate($request, 'manageTemplates');

        $program = $action->execute($template, $request->user(), [
            'title' => $request->string('title', $template->title)->toString(),
            'date' => $request->string('date')->toString(),
        ]);

        return new ProgramResource($program->refresh());
    }

    public function suggested(Request $request, SuggestedTemplates $suggestions): JsonResponse
    {
        $organization = $this->organization($request);
        Gate::authorize('view', $organization);

        return response()->json(['data' => $suggestions->forType($organization->type)]);
    }

    public function applySuggested(
        ApplyProgramTemplateRequest $request,
        SuggestedTemplates $suggestions,
        CreateProgramFromSuggestion $action,
    ): ProgramResource {
        $organization = $this->organization($request);
        // Only suggestions of the organization's own type can be applied.
        $suggestion = $suggestions->find($organization->type, (string) $request->route('key'));
        abort_if($suggestion === null, 404, 'Modelo sugerido não encontrado para este tipo de instituição.');

        /** @var array{title?: string, date: string} $options */
        $options = $request->validated();

        return new ProgramResource($action->execute($organization, $request->user(), $suggestion, $options)->refresh());
    }

    private function findTemplate(Request $request, string $ability): Program
    {
        $organization = $this->organization($request);
        Gate::authorize($ability, $organization);

        // Scoped by organization and by is_template: a regular program id or another organization's id returns 404.
        $template = $organization->programs()->where('is_template', true)->find($request->route('template'));
        abort_if($template === null, 404, 'Modelo não encontrado nesta instituição.');

        return $template;
    }

    private function organization(Request $request): Organization
    {
        /** @var Organization $organization set by EnsureOrganizationAccess */
        $organization = $request->route('organization');

        return $organization;
    }
}
