<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Person;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramStructureTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_can_build_an_ordered_program_with_one_level_of_subitems_and_responsible_people(): void
    {
        $organization = Organization::factory()->create();
        $editor = User::factory()->hasAttached($organization, ['role' => 'editor'], 'organizations')->create();
        $program = Program::factory()->create(['organization_id' => $organization->id]);
        $person = Person::factory()->create(['organization_id' => $organization->id]);
        $outside = Person::factory()->create();
        $url = "/api/v1/organizations/{$organization->slug}";
        $detail = "$url/programs/{$program->id}";

        $this->actingAs($editor, 'web');
        $firstSection = $this->postJson("$detail/sections", ['title' => 'Abertura'])->assertCreated()->json('data.id');
        $secondSection = $this->postJson("$detail/sections", ['title' => 'Culto'])->assertCreated()->json('data.id');
        $this->patchJson("$url/sections/$firstSection", ['title' => 'Início'])->assertOk();
        $items = "$url/sections/$firstSection/items";
        $parent = $this->postJson($items, ['title' => 'Louvor'])->assertCreated()
            ->assertJsonPath('data.start_time', null)->assertJsonPath('data.duration_minutes', null)
            ->assertJsonPath('data.notes', null)->assertJsonPath('data.status', 'pending')->json('data.id');
        $child = $this->postJson($items, [
            'title' => 'Música', 'parent_id' => $parent, 'person_ids' => [$person->id],
            'start_time' => '09:10', 'duration_minutes' => 5, 'notes' => 'Versão acústica',
        ])->assertCreated()->assertJsonPath('data.position', 1)->json('data.id');

        $this->postJson($items, ['title' => 'Neto', 'parent_id' => $child])->assertJsonValidationErrors('parent_id');
        $this->postJson("$url/sections/$secondSection/items", ['title' => 'Outra seção', 'parent_id' => $parent])
            ->assertJsonValidationErrors('parent_id');
        $this->patchJson("$url/items/$child", ['person_ids' => [$outside->id]])->assertJsonValidationErrors('person_ids.0');
        $this->patchJson("$url/items/$child", ['status' => 'confirmed'])->assertOk()->assertJsonPath('data.people.0.id', $person->id);

        $this->getJson($detail)->assertOk()
            ->assertJsonPath('data.sections.0.title', 'Início')
            ->assertJsonPath('data.sections.1.id', $secondSection)
            ->assertJsonCount(1, 'data.sections.0.items')
            ->assertJsonPath('data.sections.0.items.0.subitems.0.id', $child)
            ->assertJsonPath('data.sections.0.items.0.subitems.0.start_time', '09:10')
            ->assertJsonPath('data.sections.0.items.0.subitems.0.people.0.id', $person->id);
        $this->assertDatabaseHas('person_program_item', ['program_item_id' => $child, 'person_id' => $person->id]);
        $this->deleteJson("$url/items/$parent")->assertNoContent();
        $this->assertDatabaseMissing('program_items', ['id' => $child]);
        $this->assertDatabaseMissing('person_program_item', ['program_item_id' => $child]);
        $this->deleteJson("$url/sections/$firstSection")->assertNoContent();
        $this->getJson($detail)->assertJsonPath('data.sections.0.position', 1);
    }

    public function test_structure_writes_are_scoped_to_the_organization_and_program_deletion_cascades(): void
    {
        $organization = Organization::factory()->create();
        $outside = Organization::factory()->create();
        $admin = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $program = Program::factory()->create(['organization_id' => $organization->id]);
        $otherProgram = Program::factory()->create(['organization_id' => $outside->id]);
        $section = $program->sections()->create(['title' => 'Bloco', 'position' => 1]);
        $otherSection = $otherProgram->sections()->create(['title' => 'Outro bloco', 'position' => 1]);
        $item = $section->items()->create(['title' => 'Item', 'position' => 1]);
        $outsideItem = $otherSection->items()->create(['title' => 'Outro item', 'position' => 1]);
        $url = "/api/v1/organizations/{$organization->slug}";

        $this->actingAs($admin, 'web');
        $this->postJson("$url/programs/{$otherProgram->id}/sections", ['title' => 'Outro'])->assertNotFound();
        $this->postJson("$url/sections/{$otherSection->id}/items", ['title' => 'Outro'])->assertNotFound();
        $this->deleteJson("$url/items/{$outsideItem->id}")->assertNotFound();
        $this->deleteJson("$url/programs/{$program->id}")->assertNoContent();
        $this->assertDatabaseMissing('program_sections', ['id' => $section->id]);
        $this->assertDatabaseMissing('program_items', ['id' => $item->id]);
        $this->assertDatabaseHas('program_items', ['id' => $outsideItem->id]);
    }

    public function test_batch_is_atomic_and_can_reuse_the_same_responsible_person(): void
    {
        $organization = Organization::factory()->create();
        $editor = User::factory()->hasAttached($organization, ['role' => 'editor'], 'organizations')->create();
        $program = Program::factory()->create(['organization_id' => $organization->id]);
        $section = $program->sections()->create(['title' => 'Bloco', 'position' => 1]);
        $person = Person::factory()->create(['organization_id' => $organization->id]);
        $outside = Person::factory()->create();
        $url = "/api/v1/organizations/{$organization->slug}/sections/{$section->id}/items/batch";
        $first = ['title' => 'Primeiro', 'person_ids' => [$person->id]];
        $this->actingAs($editor, 'web');

        $this->postJson($url, ['items' => [$first, ['title' => 'Segundo', 'person_ids' => [$outside->id]]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items.1.person_ids.0');
        $this->assertSame(0, $section->items()->count());

        $this->postJson($url, ['items' => [$first, ['title' => 'Segundo', 'person_ids' => [$person->id]]]])
            ->assertNoContent();
        $this->assertSame(['Primeiro', 'Segundo'], $section->items()->orderBy('position')->pluck('title')->all());
        $this->assertDatabaseCount('person_program_item', 2);
    }
}
