<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Program;
use App\Models\ProgramItem;
use App\Models\ProgramSection;
use App\Models\User;

class DuplicateProgram
{
    /**
     * Copies a program with its sections, items and subitems.
     * The copy is always an independent draft: new IDs, no public link.
     * With "as_template" the copy becomes an institutional template (no date, no people),
     * and copying a template without it generates a regular program from that template.
     *
     * @param  array{title?: string, date?: string, copy_people?: bool, as_template?: bool}  $options
     */
    public function execute(Program $original, User $user, array $options = []): Program
    {
        return $original->getConnection()->transaction(function () use ($original, $user, $options): Program {
            $asTemplate = $options['as_template'] ?? false;
            // Templates are generic: they never keep a date or the people assigned to items.
            $copyPeople = ! $asTemplate && ($options['copy_people'] ?? false);

            $copy = new Program([
                'title' => $options['title'] ?? $original->title.' (cópia)',
                'date' => $asTemplate ? null : ($options['date'] ?? $original->date),
                'start_time' => $original->start_time,
                'location' => $original->location,
                'status' => 'draft',
            ]);
            $copy->organization_id = $original->organization_id;
            $copy->created_by = $user->id;
            $copy->is_template = $asTemplate;
            $copy->save();

            $sections = $original->sections()
                ->with(['items' => fn ($items) => $items->whereNull('parent_id')
                    ->orderBy('position')->orderBy('id')->with(['people', 'children.people'])])
                ->get();

            foreach ($sections as $section) {
                $newSection = $copy->sections()->create($section->only(['title', 'position']));

                foreach ($section->items as $item) {
                    $newItem = $this->copyItem($item, $newSection, null, $copyPeople);

                    foreach ($item->children as $child) {
                        $this->copyItem($child, $newSection, $newItem->id, $copyPeople);
                    }
                }
            }

            return $copy;
        });
    }

    private function copyItem(ProgramItem $item, ProgramSection $section, ?int $parentId, bool $copyPeople): ProgramItem
    {
        $newItem = $section->items()->create([
            ...$item->only(['title', 'start_time', 'duration_minutes', 'notes', 'status', 'position']),
            'parent_id' => $parentId,
        ]);

        if ($copyPeople) {
            $newItem->people()->attach($item->people->modelKeys());
        }

        return $newItem;
    }
}
