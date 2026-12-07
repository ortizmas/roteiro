<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Resources\ProgramItemResource;
use App\Http\Resources\ProgramSectionResource;
use App\Models\Organization;
use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\ProgramSection;
use Closure;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProgramStructureController extends Controller
{
    public function storeSection(Request $request): ProgramSectionResource
    {
        return $this->change($request, function (Program $program) use ($request): ProgramSectionResource {
            $data = $request->validate(['title' => ['required', 'string', 'max:255']]);
            $data['position'] = $program->sections()->count() + 1;

            return new ProgramSectionResource($program->sections()->create($data));
        });
    }

    public function updateSection(Request $request): ProgramSectionResource
    {
        return $this->change($request, function (Program $program) use ($request): ProgramSectionResource {
            $section = $program->sections()->findOrFail($request->route('section'));
            $section->update($request->validate(['title' => ['required', 'string', 'max:255']]));

            return new ProgramSectionResource($section);
        });
    }

    public function destroySection(Request $request): Response
    {
        return $this->change($request, function (Program $program) use ($request): Response {
            $section = $program->sections()->findOrFail($request->route('section'));
            $section->delete();
            $program->sections()->where('position', '>', $section->position)->decrement('position');

            return response()->noContent();
        });
    }

    public function storeItem(Request $request): ProgramItemResource
    {
        return $this->change($request, function (Program $program, Organization $organization) use ($request): ProgramItemResource {
            $section = $program->sections()->findOrFail($request->route('section'));
            $data = $this->itemData($request, $organization, $section);

            return new ProgramItemResource($this->createItem($section, $data)->refresh()->load('people'));
        });
    }

    public function storeItems(Request $request): Response
    {
        return $this->change($request, function (Program $program, Organization $organization) use ($request): Response {
            $section = $program->sections()->findOrFail($request->route('section'));
            $batch = $request->validate(['items' => ['required', 'array', 'list', 'max:50']]);
            $rules = ['items.*' => ['required', 'array:title,start_time,duration_minutes,notes,status,person_ids,parent_id']];
            foreach (array_keys($batch['items']) as $index) {
                foreach ($this->itemRules($organization, $section) as $field => $constraints) {
                    $rules["items.$index.$field"] = $constraints;
                }
            }

            foreach ($request->validate($rules)['items'] as $data) {
                $this->createItem($section, $data);
            }

            return response()->noContent();
        });
    }

    private function createItem(ProgramSection $section, array $data): ProgramItem
    {
        $people = $data['person_ids'] ?? [];
        unset($data['person_ids']);

        $data['position'] = $section->items()->where('parent_id', $data['parent_id'] ?? null)->count() + 1;
        $item = $section->items()->create($data);
        $item->people()->sync($people);

        return $item;
    }

    public function updateItem(Request $request): ProgramItemResource
    {
        return $this->change($request, function (Program $program, Organization $organization) use ($request): ProgramItemResource {
            $item = $this->findItem($program, $request);
            $data = $this->itemData($request, $organization);
            $people = $data['person_ids'] ?? null;
            unset($data['person_ids']);

            $item->update($data);
            if ($people !== null) {
                $item->people()->sync($people);
            }

            return new ProgramItemResource($item->load('people'));
        });
    }

    public function destroyItem(Request $request): Response
    {
        return $this->change($request, function (Program $program) use ($request): Response {
            $item = $this->findItem($program, $request);
            $item->delete();
            ProgramItem::query()->where('program_section_id', $item->program_section_id)
                ->where('parent_id', $item->parent_id)->where('position', '>', $item->position)->decrement('position');

            return response()->noContent();
        });
    }

    public function reorderSections(Request $request): Response
    {
        return $this->change($request, function (Program $program) use ($request): Response {
            $request->validate(['parent_id' => ['missing']]);

            return $this->reorder($request, $program->sections());
        });
    }

    public function reorderItems(Request $request): Response
    {
        return $this->change($request, function (Program $program) use ($request): Response {
            $section = $program->sections()->findOrFail($request->route('section'));
            $data = $request->validate([
                'parent_id' => ['nullable', 'integer', Rule::exists('program_items', 'id')
                    ->where('program_section_id', $section->id)->whereNull('parent_id')],
            ]);

            return $this->reorder($request, $section->items()->where('parent_id', $data['parent_id'] ?? null));
        });
    }

    private function reorder(Request $request, HasMany $siblings): Response
    {
        $data = $request->validate([
            'ids' => ['present', 'array', 'list'],
            'ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            'expected_ids' => ['present', 'array', 'list'],
            'expected_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
        ]);

        $ids = array_map('intval', $data['ids']);
        $expected = array_map('intval', $data['expected_ids']);
        $records = $siblings->reorder('position')->orderBy('id')->get()->keyBy('id');
        $current = $records->keys()->all();

        if ($ids === $current && count($expected) === count($current) && ! array_diff($expected, $current)) {
            return response()->noContent();
        }

        abort_if($expected !== $current, 409, 'A ordem foi alterada. Atualize o programa e tente novamente.');

        if (count($ids) !== count($current) || array_diff($ids, $current)) {
            throw ValidationException::withMessages(['ids' => 'Informe todos os IDs do mesmo grupo, sem incluir registros externos.']);
        }

        foreach ($ids as $index => $id) {
            $record = $records->get($id);
            $record->position = $index + 1;
            $record->save();
        }

        return response()->noContent();
    }

    private function findItem(Program $program, Request $request): ProgramItem
    {
        return ProgramItem::query()->whereHas('section', fn ($section) => $section->where('program_id', $program->id))
            ->findOrFail($request->route('item'));
    }

    /** @template T of ProgramSectionResource|ProgramItemResource|Response
     * @param  Closure(Program, Organization): T  $operation
     * @return T
     */
    private function change(Request $request, Closure $operation): ProgramSectionResource|ProgramItemResource|Response
    {
        $organization = $request->route('organization');
        Gate::authorize('editPrograms', $organization);

        return $organization->getConnection()->transaction(function () use ($request, $organization, $operation) {
            $programs = $organization->programs()->where('is_template', false);
            if ($request->route('program') !== null) {
                $programs->whereKey($request->route('program'));
            } elseif ($request->route('section') !== null) {
                $programs->whereHas('sections', fn ($sections) => $sections->whereKey($request->route('section')));
            } else {
                $programs->whereHas('sections.items', fn ($items) => $items->whereKey($request->route('item')));
            }

            $program = $programs->lockForUpdate()->first();
            abort_if($program === null, 404, 'Registro não encontrado nesta instituição.');

            return $operation($program, $organization);
        }, 3);
    }

    /** @return array<string, mixed> */
    private function itemData(Request $request, Organization $organization, ?ProgramSection $section = null): array
    {
        return $request->validate($this->itemRules($organization, $section));
    }

    /** @return array<string, mixed> */
    private function itemRules(Organization $organization, ?ProgramSection $section): array
    {
        return [
            'title' => [$section === null ? 'sometimes' : 'required', 'filled', 'string', 'max:255'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:2147483647'],
            'notes' => ['nullable', 'string', 'max:16000'],
            'status' => ['sometimes', 'required', Rule::in(['confirmed', 'pending'])],
            'person_ids' => ['sometimes', 'array', 'list'],
            'person_ids.*' => ['required', 'integer', 'distinct', Rule::exists('people', 'id')->where('organization_id', $organization->id)],
            'parent_id' => $section === null ? ['missing'] : [
                'nullable', 'integer', Rule::exists('program_items', 'id')
                    ->where('program_section_id', $section->id)->whereNull('parent_id'),
            ],
            'position' => ['missing'],
            'program_section_id' => ['missing'],
        ];
    }
}
