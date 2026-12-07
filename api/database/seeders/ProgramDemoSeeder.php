<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\Organization;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ProgramDemoSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $organization = Organization::firstOrCreate(
                ['slug' => 'roteiro-demo-21-11'],
                ['name' => 'Demonstração · Sábado 21/11', 'type' => 'church', 'active' => true],
            );
            $organization = Organization::query()->lockForUpdate()->findOrFail($organization->id);

            if ($organization->programs()->where('title', 'Sábado 21/11')->where('date', '2026-11-21')->exists()) {
                return;
            }

            $author = User::firstOrCreate(
                ['email' => 'programa-demo@roteiro.example.test'],
                ['name' => 'Demonstração Roteiro', 'password' => Str::random(48)],
            );
            $program = $organization->programs()->make([
                'title' => 'Sábado 21/11', 'date' => '2026-11-21', 'start_time' => '08:55', 'status' => 'draft',
            ]);
            $program->created_by = $author->id;
            $program->save();

            foreach ($this->sections() as $title => $rows) {
                $section = $program->sections()->create(['title' => $title, 'position' => $program->sections()->count() + 1]);

                foreach ($rows as $position => [$time, $itemTitle, $details]) {
                    $item = $section->items()->create([
                        'title' => $itemTitle,
                        'start_time' => $time,
                        'position' => $position + 1,
                        'status' => $details['status'] ?? 'confirmed',
                        'duration_minutes' => $details['duration'] ?? null,
                        'notes' => $details['notes'] ?? null,
                    ]);

                    if (isset($details['person'])) {
                        $person = $organization->people()->firstOrCreate(['name' => $details['person']]);
                        $item->people()->attach($person->id);
                    }

                    foreach ($details['children'] ?? [] as $index => $child) {
                        $section->items()->create([
                            'parent_id' => $item->id, 'title' => $child, 'position' => $index + 1, 'status' => 'confirmed',
                        ]);
                    }
                }
            }
        });
    }

    /** @return array<string, list<array{?string, string, array<string, mixed>}>> */
    private function sections(): array
    {
        return [
            'Escola Sabatina' => [
                ['08:55', 'Contagem Regressiva', []],
                ['09:00', 'Escola Sabatina', ['children' => [
                    'Oração e Boas-vindas', 'Louvor Congregacional (Deus é tão bom)', 'Vídeo Informativo mundial das missões',
                ]]],
                ['09:10', 'Divisão em Classes', ['children' => [
                    'Introdução à Lição da ES', 'Oração pelos Professores e Alunos', 'Estudo e Pastoreio',
                ]]],
                ['09:55', 'Contagem Regressiva para o Término da Lição', ['duration' => 5]],
                ['10:00', 'Encerramento da ES', ['children' => ['Oração Final']]],
                ['10:02', 'Louvor Congregacional', ['notes' => 'Deus é tão bom']],
            ],
            'Culto' => [
                ['10:05', 'Anúncios', ['notes' => 'Vídeo']],
                ['10:10', 'Momento da Família', ['status' => 'pending', 'notes' => 'Vou confirmar se terá']],
                ['10:15', 'Adoração Infantil', ['person' => 'Josy Aquino']],
                ['10:25', 'Provai e Vede: Fidelidade', ['children' => [
                    'Vídeo do Provai e Vede', 'Música de Dízimos e Ofertas (escalados sobem para cantar junto)', 'Oração de Fidelidade',
                ]]],
                ['10:35', 'Louvor Congregacional', ['children' => [
                    'Só tu és santo (Morada)', 'Em teus braços (Laura Sogellis)', 'Caminho no deserto (Soraya Moraes)',
                ]]],
                ['10:50', 'Momento de Oração', ['notes' => 'Com fundo musical']],
                ['11:00', 'Sermão', ['person' => 'Prof. Ailton Santana']],
                ['11:40', 'Apelo, Oração Final e Encerramento do Culto', []],
                [null, 'Música de saída', ['status' => 'pending', 'notes' => 'A definir']],
            ],
        ];
    }
}
