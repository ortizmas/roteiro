<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Song;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SongLibraryTest extends TestCase
{
    use RefreshDatabase;

    public function test_editor_manages_songs_only_in_their_organization(): void
    {
        $organization = Organization::factory()->create();
        $editor = User::factory()->hasAttached($organization, ['role' => 'editor'], 'organizations')->create();
        $outside = Song::factory()->create(['title' => 'Música de fora']);
        $url = "/api/v1/organizations/{$organization->slug}/songs";

        $this->getJson($url)->assertUnauthorized();
        $this->actingAs($editor, 'web');

        $this->postJson($url, ['title' => '', 'link' => 'javascript:alert(1)', 'organization_id' => $outside->organization_id])
            ->assertUnprocessable()->assertJsonValidationErrors(['title', 'link', 'organization_id']);

        $id = $this->postJson($url, ['title' => 'Grande é o Senhor', 'artist' => 'Adhemar de Campos', 'key' => 'G', 'link' => 'https://example.com/musica'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'Grande é o Senhor')
            ->assertJsonPath('data.key', 'G')
            ->json('data.id');

        // The same title and artist cannot be registered twice in the same organization...
        $this->postJson($url, ['title' => 'Grande é o Senhor', 'artist' => 'Adhemar de Campos'])
            ->assertUnprocessable()->assertJsonPath('errors.title.0', 'Esta música já está na biblioteca.');
        // ...but another artist, or a title that only exists elsewhere, is fine.
        $this->postJson($url, ['title' => 'Grande é o Senhor', 'artist' => 'Outro ministério'])->assertCreated();
        $this->postJson($url, ['title' => 'Música de fora'])->assertCreated();

        $this->putJson("$url/$id", ['title' => 'Grande é o Senhor', 'artist' => 'Adhemar de Campos', 'key' => 'A'])
            ->assertOk()->assertJsonPath('data.key', 'A')->assertJsonPath('data.link', null);

        $this->putJson("$url/{$outside->id}", ['title' => 'Invadida'])->assertNotFound();
        $this->deleteJson("$url/{$outside->id}")->assertNotFound();
        $this->deleteJson("$url/$id")->assertNoContent();
        $this->assertDatabaseMissing('songs', ['id' => $id]);
        $this->assertDatabaseHas('songs', ['id' => $outside->id, 'title' => 'Música de fora']);
    }

    public function test_search_respects_the_organization_scope(): void
    {
        $organization = Organization::factory()->create();
        $other = Organization::factory()->create();
        $viewer = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();
        Song::factory()->create(['organization_id' => $organization->id, 'title' => 'Santo, Santo, Santo']);
        Song::factory()->create(['organization_id' => $organization->id, 'title' => 'Aleluia', 'artist' => 'Coral Santo Amaro']);
        Song::factory()->create(['organization_id' => $organization->id, 'title' => 'Porque Ele vive']);
        Song::factory()->create(['organization_id' => $other->id, 'title' => 'Santo é o Senhor']);
        $url = "/api/v1/organizations/{$organization->slug}/songs";

        $this->actingAs($viewer, 'web');

        // Matches title or artist, ordered by title, never the other organization's song.
        $this->getJson("$url?search=santo")->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.title', 'Aleluia')
            ->assertJsonPath('data.1.title', 'Santo, Santo, Santo');
        $this->getJson("$url?search=".urlencode('%'))->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("$url?per_page=1")->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('meta.last_page', 3);
        $this->getJson("$url?per_page=500")->assertUnprocessable()->assertJsonValidationErrors(['per_page']);

        // Viewer reads but cannot write.
        $song = Song::query()->where('organization_id', $organization->id)->firstOrFail();
        $this->postJson($url, ['title' => 'Nova'])->assertForbidden();
        $this->putJson("$url/{$song->id}", ['title' => 'Alterada'])->assertForbidden();
        $this->deleteJson("$url/{$song->id}")->assertForbidden();
    }

    public function test_member_of_another_organization_cannot_reach_the_library(): void
    {
        $organization = Organization::factory()->create();
        $song = Song::factory()->create(['organization_id' => $organization->id]);
        $stranger = User::factory()->hasAttached(Organization::factory(), ['role' => 'admin'], 'organizations')->create();
        $url = "/api/v1/organizations/{$organization->slug}/songs";

        $this->actingAs($stranger, 'web');
        $this->getJson("$url?search=a")->assertForbidden();
        $this->postJson($url, ['title' => 'Nova'])->assertForbidden();
        $this->putJson("$url/{$song->id}", ['title' => 'Alterada'])->assertForbidden();
        $this->deleteJson("$url/{$song->id}")->assertForbidden();
        $this->assertDatabaseHas('songs', ['id' => $song->id, 'title' => $song->title]);
    }
}
