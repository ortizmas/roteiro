<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Actions\ExportProgram;
use App\Models\Organization;
use App\Models\Person;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProgramExportTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{0: Organization, 1: Program} */
    private function programWithStructure(): array
    {
        $organization = Organization::factory()->create();
        $josy = Person::factory()->create(['organization_id' => $organization->id, 'name' => 'Josy Aquino']);
        $ailton = Person::factory()->create(['organization_id' => $organization->id, 'name' => 'Prof. Ailton Santana']);
        $program = Program::factory()->create([
            'organization_id' => $organization->id, 'title' => 'Programação de Sábado', 'date' => '2026-11-21',
            'start_time' => '08:55', 'location' => 'Igreja Ação', 'status' => 'published',
        ]);

        // Positions are created out of order on purpose: the export must follow position, not id.
        $culto = $program->sections()->create(['title' => 'Culto', 'position' => 2]);
        $escola = $program->sections()->create(['title' => 'Escola Sabatina', 'position' => 1]);
        // Items are pending by default; the "Escola Sabatina" items are all confirmed.
        $confirmed = ['status' => 'confirmed'];
        $escola->items()->create(['title' => 'Divisão em Classes', 'position' => 2, 'start_time' => '09:10', ...$confirmed]);
        $abertura = $escola->items()->create(['title' => 'Escola Sabatina', 'position' => 1, 'start_time' => '09:00', ...$confirmed]);
        $escola->items()->create(['title' => 'Louvor Congregacional', 'position' => 2, 'parent_id' => $abertura->id, 'notes' => "Deus é tão bom\nTom: Ré", ...$confirmed]);
        $escola->items()->create(['title' => 'Oração e Boas-vindas', 'position' => 1, 'parent_id' => $abertura->id, ...$confirmed]);
        $culto->items()->create(['title' => 'Sermão', 'position' => 2, 'start_time' => '11:00', 'status' => 'confirmed'])
            ->people()->attach($ailton);
        $culto->items()->create(['title' => 'Adoração Infantil', 'position' => 1, 'start_time' => '10:15', 'duration_minutes' => 10, 'status' => 'pending'])
            ->people()->attach($josy);
        $culto->items()->create(['title' => 'Música de saída', 'position' => 3, 'status' => 'pending']);

        return [$organization, $program];
    }

    private function url(Organization $organization, Program $program, string $format): string
    {
        return "/api/v1/organizations/{$organization->slug}/programs/{$program->id}/export/$format";
    }

    public function test_viewer_exports_whatsapp_text_in_persisted_order_with_accents(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $viewer = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();

        $this->actingAs($viewer, 'web');
        $text = $this->getJson($this->url($organization, $program, 'whatsapp'))
            ->assertOk()
            ->assertJsonPath('data.format', 'whatsapp')
            ->json('data.text');

        $this->assertSame(implode("\n", [
            '*Programação de Sábado*',
            'Sábado, 21/11/2026 · 08:55 · Igreja Ação',
            '',
            '*Escola Sabatina*',
            '• 09:00 Escola Sabatina',
            '   ◦ Oração e Boas-vindas',
            '   ◦ Louvor Congregacional',
            '      _Deus é tão bom_',
            '      _Tom: Ré_',
            '• 09:10 Divisão em Classes',
            '',
            '*Culto*',
            '• 10:15 Adoração Infantil (10 min) — Josy Aquino _(pendente)_',
            '• 11:00 Sermão — Prof. Ailton Santana',
            '• Música de saída _(pendente)_',
        ]), $text);
    }

    public function test_pdf_is_a_download_and_its_content_follows_the_same_order(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $viewer = User::factory()->hasAttached($organization, ['role' => 'viewer'], 'organizations')->create();

        $this->actingAs($viewer, 'web');
        $response = $this->get($this->url($organization, $program, 'pdf'))
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('Content-Disposition', 'attachment; filename="programacao-de-sabado-2026-11-21.pdf"');
        $this->assertStringStartsWith('%PDF-', (string) $response->getContent());

        // The PDF stream is compressed, so the content is checked in the HTML that generates it.
        $html = app(ExportProgram::class)->html($program->fresh());
        $this->assertStringContainsString('Sábado, 21/11/2026 · 08:55 · Igreja Ação', $html);
        $this->assertStringContainsString('Responsáveis: Josy Aquino', $html);
        $this->assertStringContainsString('Deus é tão bom<br />', $html);
        $order = ['Escola Sabatina</h2>', 'Oração e Boas-vindas', 'Louvor Congregacional', 'Divisão em Classes',
            'Culto</h2>', 'Adoração Infantil', 'Sermão', 'Música de saída'];
        $positions = array_map(fn (string $text): int|false => strpos($html, $text), $order);
        $this->assertNotContains(false, $positions);
        $sorted = $positions;
        sort($sorted);
        $this->assertSame($sorted, $positions);
    }

    public function test_pdf_escapes_html_typed_by_users(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $program->update(['title' => '<script>alert(1)</script> Culto']);

        $html = app(ExportProgram::class)->html($program->fresh());

        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringContainsString('&lt;script&gt;', $html);
    }

    public function test_guests_other_organizations_and_templates_cannot_be_exported(): void
    {
        [$organization, $program] = $this->programWithStructure();
        $otherOrganization = Organization::factory()->create();
        $outsider = User::factory()->hasAttached($otherOrganization, ['role' => 'admin'], 'organizations')->create();

        foreach (['whatsapp', 'pdf'] as $format) {
            $this->getJson($this->url($organization, $program, $format))->assertUnauthorized();
        }

        $this->actingAs($outsider, 'web');
        foreach (['whatsapp', 'pdf'] as $format) {
            // Not a member of the program's organization.
            $this->getJson($this->url($organization, $program, $format))->assertForbidden();
            // Program id from another organization sent under the outsider's own organization.
            $this->getJson($this->url($otherOrganization, $program, $format))->assertNotFound();
        }

        $program->forceFill(['is_template' => true, 'date' => null])->save();
        $member = User::factory()->hasAttached($organization, ['role' => 'admin'], 'organizations')->create();
        $this->app['auth']->forgetGuards();
        $this->actingAs($member, 'web');
        $this->getJson($this->url($organization, $program, 'whatsapp'))->assertNotFound();
    }

    public function test_super_admin_exports_from_any_organization(): void
    {
        [$organization, $program] = $this->programWithStructure();

        $this->actingAs(User::factory()->create(['is_super_admin' => true]), 'web')
            ->getJson($this->url($organization, $program, 'whatsapp'))
            ->assertOk()->assertJsonPath('data.format', 'whatsapp');
    }
}
