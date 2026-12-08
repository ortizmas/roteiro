<?php

declare(strict_types=1);

namespace App\Actions;

use App\Models\Organization;
use App\Models\Program;
use App\Models\User;
use App\Support\SuggestedTemplates;

/**
 * @phpstan-import-type SuggestedTemplate from SuggestedTemplates
 */
class CreateProgramFromSuggestion
{
    /**
     * Builds a new draft program in the organization from a suggested template.
     * Positions follow the order in which sections, items and subitems are declared.
     *
     * @param  SuggestedTemplate  $suggestion
     * @param  array{title?: string, date: string}  $options
     */
    public function execute(Organization $organization, User $user, array $suggestion, array $options): Program
    {
        return $organization->getConnection()->transaction(function () use ($organization, $user, $suggestion, $options): Program {
            $program = new Program([
                'title' => $options['title'] ?? $suggestion['title'],
                'date' => $options['date'],
                'start_time' => $suggestion['start_time'],
                'status' => 'draft',
            ]);
            $program->created_by = $user->id;
            $organization->programs()->save($program);

            foreach ($suggestion['sections'] as $sectionIndex => $sectionData) {
                $section = $program->sections()->create(['title' => $sectionData['title'], 'position' => $sectionIndex + 1]);

                foreach ($sectionData['items'] as $itemIndex => $itemData) {
                    $item = $section->items()->create([
                        'title' => $itemData['title'],
                        'duration_minutes' => $itemData['duration_minutes'] ?? null,
                        'position' => $itemIndex + 1,
                    ]);

                    foreach ($itemData['subitems'] ?? [] as $subitemIndex => $subitemTitle) {
                        $section->items()->create(['title' => $subitemTitle, 'parent_id' => $item->id, 'position' => $subitemIndex + 1]);
                    }
                }
            }

            return $program;
        });
    }
}
