<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Organization;
use App\Models\Person;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramPublicLinkTest extends TestCase
{
    use RefreshDatabase;

    private function member(Organization $organization, string $role): User
    {
        return User::factory()->hasAttached($organization, ['role' => $role], 'organizations')->create();
    }

    private function linkUrl(Organization $organization, Program $program): string
    {
        return "/api/v1/organizations/{$organization->slug}/programs/{$program->id}/public-link";
    }

    private function publicUrl(?string $token): string
    {
        return '/api/v1/public/programs/'.$token;
    }

    /** @return array{0: Organization, 1: Program} */
    private function publishedProgram(): array
    {
        $organization = Organization::factory()->create(['name' => 'Igreja Ação']);
        $program = Program::factory()->create([
            'organization_id' => $organization->id, 'title' => 'Culto de Sábado', 'date' => '2026-11-21',
            'start_time' => '09:00', 'location' => 'Templo', 'status' => 'published',
        ]);
        $person = Person::factory()->create(['organization_id' => $organization->id, 'name' => 'Josy Aquino', 'phone' => '47999990000']);

        $culto = $program->sections()->create(['title' => 'Culto', 'position' => 2]);
        $escola = $program->sections()->create(['title' => 'Escola Sabatina', 'position' => 1]);
        $abertura = $escola->items()->create(['title' => 'Abertura', 'position' => 1, 'start_time' => '09:00']);
        $escola->items()->create(['title' => 'Oração', 'position' => 1, 'parent_id' => $abertura->id]);
        $culto->items()->create(['title' => 'Sermão', 'position' => 2, 'start_time' => '11:00']);
        $culto->items()->create(['title' => 'Adoração Infantil', 'position' => 1, 'duration_minutes' => 10, 'notes' => 'Tom: Ré'])
            ->people()->attach($person);

        return [$organization, $program];
    }

    public function test_editor_generates_link_and_anyone_reads_published_program_without_login(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $token = $this->postJson($this->linkUrl($organization, $program))
            ->assertOk()
            ->json('data.public_token');

        $this->assertIsString($token);
        $this->assertSame(48, strlen($token));
        $this->assertSame($token, $program->refresh()->public_token);

        // A guest (no session) opens the link.
        $this->app['auth']->forgetGuards();
        $response = $this->getJson($this->publicUrl($token))
            ->assertOk()
            ->assertJsonPath('data.title', 'Culto de Sábado')
            ->assertJsonPath('data.start_time', '09:00')
            ->assertJsonPath('data.organization.name', 'Igreja Ação')
            ->assertJsonPath('data.sections.0.title', 'Escola Sabatina')
            ->assertJsonPath('data.sections.0.items.0.title', 'Abertura')
            ->assertJsonPath('data.sections.0.items.0.subitems.0.title', 'Oração')
            ->assertJsonPath('data.sections.1.items.0.title', 'Adoração Infantil')
            ->assertJsonPath('data.sections.1.items.0.people', ['Josy Aquino'])
            ->assertJsonPath('data.sections.1.items.0.notes', 'Tom: Ré')
            ->assertJsonPath('data.sections.1.items.1.title', 'Sermão');

        // Read only and without private data: no phone, token, organization id or internal status.
        $json = $response->getContent();
        $this->assertStringNotContainsString('47999990000', (string) $json);
        $this->assertStringNotContainsString($token, (string) $json);
        $response->assertJsonMissingPath('data.public_token')
            ->assertJsonMissingPath('data.status')
            ->assertJsonMissingPath('data.organization.id')
            ->assertJsonMissingPath('data.sections.1.items.0.status');
    }

    public function test_regenerating_replaces_the_old_link(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $this->actingAs($this->member($organization, 'admin'), 'web');

        $old = $this->postJson($this->linkUrl($organization, $program))->json('data.public_token');
        $new = $this->postJson($this->linkUrl($organization, $program))->json('data.public_token');

        $this->assertNotSame($old, $new);
        $this->getJson($this->publicUrl($old))->assertNotFound()->assertJsonPath('message', 'Programa não encontrado.');
        $this->getJson($this->publicUrl($new))->assertOk();
    }

    public function test_revoking_turns_the_link_off(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');
        $token = $this->postJson($this->linkUrl($organization, $program))->json('data.public_token');

        $this->deleteJson($this->linkUrl($organization, $program))->assertOk()->assertJsonPath('data.public_token', null);

        $this->getJson($this->publicUrl($token))->assertNotFound();
    }

    public function test_draft_program_link_returns_no_data(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');
        $token = $this->postJson($this->linkUrl($organization, $program))->json('data.public_token');

        // Going back to draft hides the program; publishing again brings the same link back.
        $program->update(['status' => 'draft']);
        $this->getJson($this->publicUrl($token))->assertNotFound()->assertJsonMissingPath('data');

        $program->update(['status' => 'published']);
        $this->getJson($this->publicUrl($token))->assertOk();
    }

    public function test_invalid_tokens_return_not_found(): void
    {
        [, $program] = $this->publishedProgram();
        $program->forceFill(['public_token' => str_repeat('a', 48)])->save();

        $this->getJson($this->publicUrl(str_repeat('b', 48)))->assertNotFound();
        $this->getJson($this->publicUrl('aaaa'))->assertNotFound();
        $this->getJson($this->publicUrl(str_repeat('a', 47)))->assertNotFound();
        $this->getJson($this->publicUrl(str_repeat('a', 48).'-x'))->assertNotFound();
    }

    public function test_templates_and_suspended_organizations_are_not_public(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $template = Program::factory()->create([
            'organization_id' => $organization->id, 'status' => 'published', 'is_template' => true, 'date' => null,
        ]);
        $template->forceFill(['public_token' => str_repeat('t', 48)])->save();
        $program->forceFill(['public_token' => str_repeat('p', 48)])->save();

        $this->getJson($this->publicUrl(str_repeat('t', 48)))->assertNotFound();
        $this->getJson($this->publicUrl(str_repeat('p', 48)))->assertOk();

        $organization->update(['active' => false]);
        $this->getJson($this->publicUrl(str_repeat('p', 48)))->assertNotFound();
    }

    public function test_viewer_sees_the_token_but_cannot_change_the_link(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $program->forceFill(['public_token' => str_repeat('v', 48)])->save();
        $this->actingAs($this->member($organization, 'viewer'), 'web');

        $this->getJson("/api/v1/organizations/{$organization->slug}/programs/{$program->id}")
            ->assertOk()->assertJsonPath('data.public_token', str_repeat('v', 48));
        $this->postJson($this->linkUrl($organization, $program))->assertForbidden();
        $this->deleteJson($this->linkUrl($organization, $program))->assertForbidden();

        $this->assertSame(str_repeat('v', 48), $program->refresh()->public_token);
    }

    public function test_guest_cannot_manage_the_link(): void
    {
        [$organization, $program] = $this->publishedProgram();

        $this->postJson($this->linkUrl($organization, $program))->assertUnauthorized();
        $this->assertNull($program->refresh()->public_token);
    }

    public function test_cannot_manage_link_of_another_organization(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $other = Organization::factory()->create();
        $this->actingAs($this->member($other, 'admin'), 'web');

        // Not a member of the program's organization.
        $this->postJson($this->linkUrl($organization, $program))->assertForbidden();
        // Program id of another organization through one's own organization URL.
        $this->postJson($this->linkUrl($other, $program))->assertNotFound();
        $this->deleteJson($this->linkUrl($other, $program))->assertNotFound();

        $this->assertNull($program->refresh()->public_token);
    }

    public function test_program_payload_cannot_set_the_token(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');

        $this->putJson("/api/v1/organizations/{$organization->slug}/programs/{$program->id}", [
            'title' => 'Novo', 'date' => '2026-11-21', 'status' => 'published', 'public_token' => str_repeat('x', 48),
        ])->assertUnprocessable()->assertJsonValidationErrors('public_token');
    }

    public function test_duplicating_does_not_copy_the_link(): void
    {
        [$organization, $program] = $this->publishedProgram();
        $this->actingAs($this->member($organization, 'editor'), 'web');
        $this->postJson($this->linkUrl($organization, $program))->assertOk();

        $this->postJson("/api/v1/organizations/{$organization->slug}/programs/{$program->id}/duplicate")
            ->assertCreated()->assertJsonPath('data.public_token', null);
    }
}
