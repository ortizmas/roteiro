# Projeto: Sistema de Programação de Cultos e Eventos

Sistema multi-instituição para criar, organizar e compartilhar programações de cultos e eventos (igrejas, empresas, cerimônias de casamento etc.).

Documentos de referência (leia antes de qualquer tarefa):
- `docs/PLANO.md`: requisitos, papéis, modelo de dados, contrato da API, fases.
- `docs/PROMPTS.md`: prompts de cada etapa.

## Arquitetura
Monorepo com duas aplicações independentes que conversam por API REST (JSON):
- `api/`: Laravel 13, PHP 8.5+, MySQL ou PostgreSQL. Somente API, sem views.
- `web/`: React 19 + TypeScript estrito + Vite (SPA).

## Stack
- Backend: Laravel Sanctum (autenticação SPA por cookie), API Resources, Policies, Form Requests. Testes com Pest.
- Frontend: React Router, TanStack Query (dados do servidor), Axios, React Hook Form + Zod, Tailwind CSS + shadcn/ui, @dnd-kit. Testes com Vitest + Testing Library + MSW.
- Lint: Pint e PHPStan/Larastan (api); ESLint e `tsc` (web).

## Convenções
- Idioma da interface e das mensagens da API: português do Brasil. Código, classes, tabelas e colunas em inglês.
- Fuso horário: `America/Sao_Paulo`.
- Backend: `declare(strict_types=1)`, PSR-12 via Pint. Controllers finos; regra de negócio em Actions (`api/app/Actions`); validação em Form Requests; autorização em Policies; respostas sempre via API Resources.
- Frontend: organizado por feature em `web/src/features/<feature>`. Sem `any`. Chamadas HTTP só em arquivos `api/` da feature, nunca dentro de componentes. Dados do servidor com TanStack Query; estado local com useState.
- A API é versionada em `/api/v1`. O contrato está em `docs/PLANO.md` (seção 6). Mudou o contrato, atualize o documento.
- Erros da API: 401 (não autenticado), 403 (sem permissão), 404, 422 com `{ "message": "...", "errors": { "campo": ["..."] } }`.

## Modo aprendizado
O dono do projeto está aprendendo React e consumo de API. Ao implementar:
- Explique em poucas linhas, no final da resposta, os conceitos novos usados (ex.: o que é um interceptor, por que invalidar a query após uma mutation).
- Prefira código claro a código "esperto". Comente apenas o que não for óbvio.
- Quando houver mais de uma forma de fazer, diga qual escolheu e por quê.

## Regra de ouro: multi-tenancy
- Toda tabela de dados de instituição tem `organization_id`.
- Todas as rotas de dados ficam sob `/api/v1/organizations/{organization}/...`, e um middleware confirma que o usuário é membro. Nunca confie em IDs vindos da requisição sem verificar o vínculo e o escopo.
- Um usuário nunca pode ver ou alterar dados de uma instituição da qual não é membro (exceto super admin).
- Todo teste de feature novo deve incluir um caso de acesso entre instituições (403 ou 404).

## Papéis
`super_admin` (global, flag em `users`) e, por instituição, `admin`, `editor`, `viewer` (coluna `role` em `organization_user`).

## Comandos
- api: `composer test`, `./vendor/bin/pint`, `./vendor/bin/phpstan analyse`, `php artisan serve`
- web: `npm run dev`, `npm run build`, `npm run lint`, `npx tsc --noEmit`, `npm test`
