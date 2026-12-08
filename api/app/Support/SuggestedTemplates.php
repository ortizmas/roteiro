<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Ready-made program structures offered by organization type.
 * They live in code (not in the database) because they are the same for every
 * organization of a type: nothing here belongs to a single organization.
 *
 * @phpstan-type SuggestedItem array{title: string, duration_minutes?: int, subitems?: list<string>}
 * @phpstan-type SuggestedTemplate array{key: string, title: string, description: string, start_time: ?string, sections: list<array{title: string, items: list<SuggestedItem>}>}
 */
class SuggestedTemplates
{
    /** @var array<string, list<SuggestedTemplate>> */
    private const BY_TYPE = [
        'church' => [
            [
                'key' => 'culto-dominical',
                'title' => 'Culto dominical',
                'description' => 'Abertura, louvor, palavra e encerramento.',
                'start_time' => '19:00',
                'sections' => [
                    ['title' => 'Abertura', 'items' => [
                        ['title' => 'Boas-vindas', 'duration_minutes' => 5],
                        ['title' => 'Oração inicial', 'duration_minutes' => 5],
                    ]],
                    ['title' => 'Louvor', 'items' => [
                        ['title' => 'Ministério de louvor', 'duration_minutes' => 25, 'subitems' => ['Música 1', 'Música 2', 'Música 3']],
                    ]],
                    ['title' => 'Palavra', 'items' => [
                        ['title' => 'Leitura bíblica', 'duration_minutes' => 5],
                        ['title' => 'Pregação', 'duration_minutes' => 40],
                    ]],
                    ['title' => 'Encerramento', 'items' => [
                        ['title' => 'Avisos', 'duration_minutes' => 5],
                        ['title' => 'Oração final e bênção', 'duration_minutes' => 5],
                    ]],
                ],
            ],
            [
                'key' => 'santa-ceia',
                'title' => 'Culto de Santa Ceia',
                'description' => 'Culto com momento de ceia após a palavra.',
                'start_time' => '19:00',
                'sections' => [
                    ['title' => 'Abertura', 'items' => [
                        ['title' => 'Boas-vindas e oração', 'duration_minutes' => 10],
                    ]],
                    ['title' => 'Louvor', 'items' => [
                        ['title' => 'Ministério de louvor', 'duration_minutes' => 20, 'subitems' => ['Música 1', 'Música 2']],
                    ]],
                    ['title' => 'Palavra', 'items' => [
                        ['title' => 'Pregação', 'duration_minutes' => 30],
                    ]],
                    ['title' => 'Santa Ceia', 'items' => [
                        ['title' => 'Distribuição dos elementos', 'duration_minutes' => 15],
                        ['title' => 'Oração de gratidão', 'duration_minutes' => 5],
                    ]],
                ],
            ],
        ],
        'company' => [
            [
                'key' => 'reuniao-geral',
                'title' => 'Reunião geral',
                'description' => 'Abertura, resultados, apresentações e próximos passos.',
                'start_time' => '09:00',
                'sections' => [
                    ['title' => 'Abertura', 'items' => [
                        ['title' => 'Boas-vindas', 'duration_minutes' => 5],
                    ]],
                    ['title' => 'Conteúdo', 'items' => [
                        ['title' => 'Resultados do período', 'duration_minutes' => 20],
                        ['title' => 'Apresentações das áreas', 'duration_minutes' => 30, 'subitems' => ['Área 1', 'Área 2']],
                    ]],
                    ['title' => 'Encerramento', 'items' => [
                        ['title' => 'Perguntas', 'duration_minutes' => 15],
                        ['title' => 'Próximos passos', 'duration_minutes' => 5],
                    ]],
                ],
            ],
        ],
        'wedding' => [
            [
                'key' => 'cerimonia-casamento',
                'title' => 'Cerimônia de casamento',
                'description' => 'Entradas, celebração, votos e saída dos noivos.',
                'start_time' => '17:00',
                'sections' => [
                    ['title' => 'Entradas', 'items' => [
                        ['title' => 'Entrada do noivo', 'duration_minutes' => 3],
                        ['title' => 'Entrada dos padrinhos', 'duration_minutes' => 5],
                        ['title' => 'Entrada da noiva', 'duration_minutes' => 4],
                    ]],
                    ['title' => 'Celebração', 'items' => [
                        ['title' => 'Mensagem', 'duration_minutes' => 15],
                        ['title' => 'Votos', 'duration_minutes' => 5],
                        ['title' => 'Troca de alianças', 'duration_minutes' => 3],
                    ]],
                    ['title' => 'Encerramento', 'items' => [
                        ['title' => 'Assinaturas', 'duration_minutes' => 5],
                        ['title' => 'Saída dos noivos', 'duration_minutes' => 3],
                    ]],
                ],
            ],
        ],
        'other' => [
            [
                'key' => 'evento-simples',
                'title' => 'Evento simples',
                'description' => 'Abertura, programação principal e encerramento.',
                'start_time' => null,
                'sections' => [
                    ['title' => 'Abertura', 'items' => [['title' => 'Boas-vindas', 'duration_minutes' => 10]]],
                    ['title' => 'Programação', 'items' => [['title' => 'Atividade principal', 'duration_minutes' => 60]]],
                    ['title' => 'Encerramento', 'items' => [['title' => 'Agradecimentos', 'duration_minutes' => 10]]],
                ],
            ],
        ],
    ];

    /** @return list<SuggestedTemplate> */
    public function forType(string $type): array
    {
        return self::BY_TYPE[$type] ?? [];
    }

    /** @return SuggestedTemplate|null */
    public function find(string $type, string $key): ?array
    {
        foreach ($this->forType($type) as $template) {
            if ($template['key'] === $key) {
                return $template;
            }
        }

        return null;
    }
}
