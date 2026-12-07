<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Person;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PeopleTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_can_manage_people_only_in_their_organization(): void
    {
        $organization = Organization::factory()->create();
        $editor = User::factory()->hasAttached($organization, ['role' => 'editor'], 'organizations')->create();
        $outside = Person::factory()->create();
        $url = "/api/v1/organizations/{$organization->slug}/people";

        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($editor, 'web');
        $this->postJson($url, ['name' => '', 'organization_id' => $outside->organization_id])
            ->assertUnprocessable()->assertJsonValidationErrors(['name', 'organization_id']);

        $id = $this->postJson($url, ['name' => 'Pessoa teste'])
            ->assertCreated()->assertJsonPath('data.phone', null)->json('data.id');
        $this->getJson($url)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);
        $this->putJson("$url/$id", ['name' => 'Pessoa editada', 'phone' => '47 99999-9999'])
            ->assertOk()->assertJsonPath('data.phone', '47 99999-9999');
        $this->putJson("$url/{$outside->id}", ['name' => 'Fora'])->assertNotFound();
        $this->deleteJson("$url/{$outside->id}")->assertNotFound();
        $this->deleteJson("$url/$id")->assertNoContent();
        $this->assertDatabaseMissing('people', ['id' => $id]);
        $this->assertDatabaseHas('people', ['id' => $outside->id, 'name' => $outside->name]);
    }

    public function test_viewer_can_read_but_cannot_write(): void
    {
        $organization = Organization::factory()->create();
        $person = Person::factory()->create(['organization_id' => $organization->id]);
        $viewer = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();
        $url = "/api/v1/organizations/{$organization->slug}/people";

        $this->actingAs($viewer, 'web');
        $this->getJson($url)->assertOk()->assertJsonPath('data.0.id', $person->id);
        $this->postJson($url, ['name' => 'Nova'])->assertForbidden();
        $this->putJson("$url/{$person->id}", ['name' => 'Alterada'])->assertForbidden();
        $this->deleteJson("$url/{$person->id}")->assertForbidden();
    }
}
