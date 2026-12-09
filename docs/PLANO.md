# Plano: Sistema de Programação de Cultos e Eventos

## 1. Visão

Plataforma onde instituições (igreja, empresa, cerimônia de casamento etc.) criam programações de eventos com blocos, itens e responsáveis, controlam quem pode editar e compartilham o resultado por texto de WhatsApp, PDF ou link público.

**Arquitetura:** API REST em Laravel (`api/`) + SPA em React com TypeScript (`web/`). O projeto também é um veículo de aprendizado de React e consumo de API, então o código prioriza clareza e os agentes explicam os conceitos novos.

## 2. Programa de referência (Sábado 21/11)

Este programa real guia o modelo de dados e vira o seeder de demonstração.

**Evento:** Sábado, 21/11, local: a definir.

**Bloco 1: Escola Sabatina**
| Horário | Item | Detalhes |
|---|---|---|
| 08:55 | Contagem Regressiva | |
| 09:00 | Escola Sabatina | Subitens: Oração e Boas-vindas; Louvor Congregacional (Deus é tão bom); Vídeo Informativo mundial das missões |
| 09:10 | Divisão em Classes | Subitens: Introdução à Lição da ES; Oração pelos Professores e Alunos; Estudo e Pastoreio |
| 09:55 | Contagem Regressiva para o Término da Lição | 5 minutos |
| 10:00 | Encerramento da ES | Subitem: Oração Final |
| 10:02 | Louvor Congregacional | Deus é tão bom |

**Bloco 2: Culto**
| Horário | Item | Responsável | Detalhes |
|---|---|---|---|
| 10:05 | Anúncios | | Vídeo |
| 10:10 | Momento da Família | | Status: pendente ("vou confirmar se terá") |
| 10:15 | Adoração Infantil | Josy Aquino | |
| 10:25 | Provai e Vede: Fidelidade | | Subitens: Vídeo do Provai e Vede; Música de Dízimos e Ofertas (escalados sobem para cantar junto); Oração de Fidelidade |
| 10:35 | Louvor Congregacional | | Subitens: Só tu és santo (Morada); Em teus braços (Laura Sogellis); Caminho no deserto (Soraya Moraes) |
| 10:50 | Momento de Oração | | Com fundo musical |
| 11:00 | Sermão | Prof. Ailton Santana | |
| 11:40 | Apelo, Oração Final e Encerramento do Culto | | |
| (sem horário) | Música de saída | | Status: pendente ("a definir") |

## 3. Requisitos funcionais

### Fase 1: Núcleo (MVP)
1. Cadastro, login e logout de usuários.
2. Instituições: criar, editar, trocar de instituição ativa.
3. Membros e papéis por instituição (admin, editor, viewer).
4. Super admin: listar, criar, suspender instituições e gerenciar usuários.
5. Programas: CRUD com título, data, horário de início, local e status (rascunho/publicado).
6. Blocos dentro do programa; itens dentro dos blocos; subitens dentro dos itens (um nível).
7. Reordenação de blocos, itens e subitens por arrastar e soltar.
8. Item com: título, horário (opcional), duração em minutos (opcional), observações, status (confirmado/pendente).
9. Cadastro de pessoas por instituição e atribuição de uma ou mais pessoas como responsáveis de um item.

### Fase 2: Uso diário
10. Duplicar programa (copia blocos, itens, subitens; responsáveis opcionais).
11. Modelos de programa por instituição e modelos sugeridos por tipo (igreja, empresa, casamento).
12. Exportar texto formatado para WhatsApp (negrito com `*`), PDF e link público somente leitura (`public_token`).
13. Convite de membros por e-mail com papel definido.
14. Recalcular horários dos itens a partir de `duration_minutes` quando solicitado (reordenar nunca altera horários).

### Fase 3: Extras
15. Biblioteca de músicas por instituição com autocompletar.
16. Eventos recorrentes (ex.: todo sábado).
17. Modo apresentação com contagem regressiva.
18. Notificação aos responsáveis escalados.

## 4. Papéis e permissões

| Ação | super_admin | admin | editor | viewer |
|---|:-:|:-:|:-:|:-:|
| Criar/suspender instituição | ✅ | ❌ | ❌ | ❌ |
| Editar dados da instituição | ✅ | ✅ | ❌ | ❌ |
| Gerenciar membros e papéis | ✅ | ✅ | ❌ | ❌ |
| Gerenciar pessoas e modelos | ✅ | ✅ | ✅ | ❌ |
| Criar/editar/duplicar programas | ✅ | ✅ | ✅ | ❌ |
| Excluir programas | ✅ | ✅ | ❌ | ❌ |
| Ver programas (inclusive rascunho) | ✅ | ✅ | ✅ | ✅ |

Regras:
- O papel é por instituição (tabela `organization_user`). Só `is_super_admin` é global.
- Não pode remover nem rebaixar o último admin de uma instituição.
- Instituição suspensa (`active = false`) bloqueia acesso de todos os membros, exceto super admin.
- Link público mostra apenas programas publicados e não exige login.

## 5. Modelo de dados

```mermaid
erDiagram
    USERS ||--o{ ORGANIZATION_USER : "tem vínculo"
    ORGANIZATIONS ||--o{ ORGANIZATION_USER : "tem membros"
    ORGANIZATIONS ||--o{ PEOPLE : "cadastra"
    ORGANIZATIONS ||--o{ PROGRAMS : "possui"
    PROGRAMS ||--o{ PROGRAM_SECTIONS : "tem blocos"
    PROGRAM_SECTIONS ||--o{ PROGRAM_ITEMS : "tem itens"
    PROGRAM_ITEMS ||--o{ PROGRAM_ITEMS : "subitens"
    PROGRAM_ITEMS }o--o{ PEOPLE : "responsáveis"
```

| Tabela | Colunas principais |
|---|---|
| `users` | id, name, email, password, is_super_admin (bool, default false) |
| `organizations` | id, name, slug (único), type (church, company, wedding, other), active (bool) |
| `organization_user` | organization_id, user_id, role (admin, editor, viewer); único (organization_id, user_id) |
| `people` | id, organization_id, name, phone (nullable), email (nullable; canal dos avisos de escala) |
| `programs` | id, organization_id, title, date (nullable em modelos), start_time (nullable), location (nullable), status (draft, published), is_template (bool), public_token (único, nullable), recurrence_id (nullable; único com date), created_by |
| `program_recurrences` | id, organization_id, program_id (único; programa de origem da série), interval_weeks (1 a 4), ends_on, copy_people (bool) |
| `program_sections` | id, program_id, title, position |
| `program_items` | id, program_section_id, parent_id (nullable, auto-relação), start_time (nullable), duration_minutes (nullable), title, notes (nullable), status (confirmed, pending), position |
| `person_program_item` | program_item_id, person_id; único no par |
| `program_notifications` | id, organization_id, program_id, person_id, email, sent_at (nullable enquanto está na fila); único (program_id, person_id) |

Índices: `programs (organization_id, date)`, `program_sections (program_id, position)`, `program_items (program_section_id, position)`, `program_items (parent_id)`, `people (organization_id, name)`.

Regras:
- `parent_id` só aceita item que pertença à mesma seção, e subitens não têm subitens (um nível).
- Exclusão em cascata: programa → blocos → itens.
- Posições são inteiras e sequenciais dentro do pai; reordenar atualiza em uma transação.

## 6. Arquitetura e contrato da API

### Decisões (o arquiteto confirma na primeira etapa)

- **Monorepo** com `api/` (Laravel) e `web/` (React + Vite).
- **Autenticação:** Laravel Sanctum no modo SPA (cookie de sessão + CSRF). No desenvolvimento, o Vite faz proxy de `/api` e `/sanctum` para o Laravel, evitando problemas de CORS. Se um dia houver app mobile, adiciona-se autenticação por token na mesma API.
- **Multi-tenancy:** banco único com `organization_id`. A instituição atual vai na URL (`/api/v1/organizations/{organization}/...` na API e `/o/:slug/...` no frontend). Um middleware confirma o vínculo do usuário e bloqueia instituição suspensa.
- **Autorização:** Policies que consultam o papel no pivô `organization_user`. O frontend usa as permissões devolvidas pela API apenas para esconder botões; a API é sempre a autoridade.
- **Frontend:** React Router, TanStack Query (cache e sincronização com o servidor), Axios com interceptors (CSRF, 401, 422), React Hook Form + Zod, @dnd-kit para reordenação.
- **Documentação do contrato (opcional, recomendado):** `dedoc/scramble` gera o OpenAPI a partir do código Laravel e `openapi-typescript` gera os tipos TypeScript no frontend, evitando divergência entre os dois lados.
- **PDF:** biblioteca em PHP puro (`dompdf`), compatível com hospedagem compartilhada.
- **Hospedagem:** o build do React vira arquivos estáticos; roda em servidor compartilhado com PHP 8.2+ e MySQL. Fila com driver `database` e cache/sessão em `file` ou `database`.

### Convenções da API

- Prefixo `/api/v1`. JSON em todas as respostas.
- Sucesso: `{ "data": ... }`. Listas paginadas: `{ "data": [...], "meta": {...}, "links": {...} }`.
- Erros: 401, 403, 404 com `{ "message": "..." }`; 422 com `{ "message": "...", "errors": { "campo": ["..."] } }`.
- Datas em ISO 8601; horários de itens em `HH:mm`.
- Reordenação: o cliente envia a ordem desejada em `ids` e a ordem lida em `expected_ids` (`{ "ids": [3, 1, 2], "expected_ids": [1, 2, 3] }`). Para subitens, incluir `parent_id`; sem esse campo, a operação afeta os itens do primeiro nível. O servidor grava as posições em uma transação, retorna `204` no sucesso e `409` se o grupo mudou desde a leitura. A repetição da mesma ordem já gravada é aceita se o conjunto de IDs for o mesmo.

### Endpoints da Fase 1

**Autenticação**
| Método | Rota | Descrição |
|---|---|---|
| GET | `/sanctum/csrf-cookie` | Obtém o cookie CSRF antes do login |
| POST | `/api/v1/auth/register` | Cadastro |
| POST | `/api/v1/auth/login` | Login |
| POST | `/api/v1/auth/logout` | Logout |
| GET | `/api/v1/auth/me` | Usuário logado, suas instituições e o papel em cada uma |

**Instituições e membros**
| Método | Rota | Descrição |
|---|---|---|
| GET, POST | `/api/v1/organizations` | Lista as minhas / cria |
| GET, PUT | `/api/v1/organizations/{organization}` | Detalhe / edita |
| GET, POST | `/api/v1/organizations/{organization}/members` | Lista / adiciona membro com papel |
| PATCH, DELETE | `/api/v1/organizations/{organization}/members/{user}` | Altera papel / remove |
| GET, POST | `/api/v1/organizations/{organization}/invitations` | Lista os convites pendentes (não aceitos; os vencidos vêm com `expired: true`) / convida por e-mail. Admin e super admin. Corpo: `email`, `role`. E-mail de quem já é membro retorna 422 no campo `email`. Um novo convite para o mesmo e-mail substitui o pendente (o link anterior deixa de funcionar). Responde 201 com `id`, `email`, `role`, `expires_at`, `expired`, `invited_by`, `created_at`; o token nunca volta na API, só vai no e-mail |
| DELETE | `/api/v1/organizations/{organization}/invitations/{invitation}` | Cancela convite pendente. Id de outra instituição retorna 404 |

**Pessoas**
| Método | Rota | Descrição |
|---|---|---|
| GET, POST | `/api/v1/organizations/{organization}/people` | Lista / cria. Corpo: `name`, `phone` e `email` (opcionais; `email` é usado nos avisos de escala) |
| PUT, DELETE | `/api/v1/organizations/{organization}/people/{person}` | Edita / exclui |

**Biblioteca de músicas (Fase 3, EXT-01)**
| Método | Rota | Descrição |
|---|---|---|
| GET, POST | `/api/v1/organizations/{organization}/songs` | Lista paginada em ordem de título (qualquer membro) / cadastra (admin, editor). Filtros: `search` (parte do título ou do artista; `%` e `_` são buscados literalmente) e `per_page` (1 a 50, padrão 15). O editor usa `search` para o autocompletar do título do item. Corpo: `title` (obrigatório), `artist`, `key` (tom, até 10 caracteres), `link` (URL http/https), todos opcionais. Mesmo título com o mesmo artista (ou ambos sem artista) retorna 422 em `title` |
| PUT, DELETE | `/api/v1/organizations/{organization}/songs/{song}` | Edita (substitui: campo opcional ausente fica `null`) / exclui. Admin e editor. Id de outra instituição retorna 404. Excluir não altera itens de programa já criados (o autocompletar só copia o título) |

**Programas, blocos e itens**
| Método | Rota | Descrição |
|---|---|---|
| GET, POST | `/api/v1/organizations/{organization}/programs` | Lista (filtros: data, status) / cria |
| GET, PUT, DELETE | `/api/v1/organizations/{organization}/programs/{program}` | Detalhe completo (blocos, itens, subitens, responsáveis) / edita / exclui |
| POST, DELETE | `/api/v1/organizations/{organization}/programs/{program}/public-link` | Gera ou regenera (o link anterior deixa de funcionar) / desativa o link público. Admin e editor. Responde com o programa, incluindo `public_token` (token aleatório de 48 letras e dígitos, ou `null`). O detalhe do programa também devolve `public_token` para qualquer membro |
| POST | `/api/v1/organizations/{organization}/programs/{program}/recalculate-times` | Recalcula os horários a partir das durações, só quando solicitado (reordenar nunca altera horários). Admin e editor. Sem corpo. Parte do `start_time` do programa e percorre os itens de primeiro nível na ordem persistida (bloco, depois item): item com `duration_minutes` recebe o horário corrente e avança o relógio; item sem duração mantém o horário que tinha (mesmo vazio) e não avança o relógio; subitens não mudam. Passando da meia-noite, volta para 00:00. Programa sem `start_time` retorna 422 no campo `start_time`. Responde com o detalhe completo do programa |
| POST | `/api/v1/organizations/{organization}/programs/{program}/duplicate` | Duplica blocos, itens e subitens como rascunho. Corpo opcional: `title`, `date` (`Y-m-d`), `copy_people` (padrão `false`). Responde 201 com o novo programa |
| GET, PUT, DELETE | `/api/v1/organizations/{organization}/programs/{program}/recurrence` | Repetição semanal do programa (EXT-02). O programa que guarda a regra é a origem da série: cada ocorrência é uma cópia dele (como na duplicação, sempre rascunho e sem link público), no mesmo dia da semana, a cada `interval_weeks` semanas depois da data dele, até `ends_on`. GET (qualquer membro) devolve `{ "data": null }` sem regra, ou `id`, `program_id`, `interval_weeks`, `ends_on`, `copy_people`, `pending_dates` (datas da série ainda sem programa) e `occurrences` (`id`, `title`, `date`, `status`, por data). PUT (admin, editor) cria (201) ou substitui (200) a regra. Corpo: `interval_weeks` (1 a 4), `ends_on` (`Y-m-d`, depois da data do programa e no máximo 12 meses depois dela), `copy_people` (padrão `false`). Ocorrências já geradas não mudam. Programa que já é ocorrência de uma série retorna 422 no campo `program`. DELETE (admin, editor) encerra a repetição e responde 204; as ocorrências continuam como programas comuns. Modelos e ids de outra instituição retornam 404 |
| POST | `/api/v1/organizations/{organization}/programs/{program}/recurrence/generate` | Gera as ocorrências que faltam (admin, editor). Reexecutar nunca cria um segundo programa na mesma data: só as datas de `pending_dates` são criadas, e o banco garante isso com o índice único `programs (recurrence_id, date)`. Uma ocorrência excluída volta a ser gerada na próxima execução. Sem regra configurada, 404. Responde 200 com a regra (mesmo formato do GET) e `meta.created` (quantos programas foram criados agora). O detalhe de um programa traz `series_program_id`: o id do programa de origem quando ele é uma ocorrência, senão `null` |
| GET | `/api/v1/organizations/{organization}/programs/{program}/export/whatsapp` | Texto para WhatsApp na ordem persistida (título e blocos em `*negrito*`, observações e “pendente” em `_itálico_`). Responde `{ "data": { "format": "whatsapp", "text": "..." } }`. Qualquer membro (inclusive viewer) |
| GET | `/api/v1/organizations/{organization}/programs/{program}/export/pdf` | Baixa o PDF (A4, dompdf, fonte DejaVu Sans) como `attachment`, nome `<titulo>-<data>.pdf`. Qualquer membro (inclusive viewer) |
| GET | `/api/v1/organizations/{organization}/programs/{program}/presentation` | Roteiro do modo de apresentação (EXT-03). Qualquer membro (inclusive viewer). Devolve `program` (`id`, `title`, `date`, `start_time`, `location`, `status`), `starts_at` (data e início do programa em ISO 8601 no fuso `America/Sao_Paulo`, ou `null` sem `start_time`), `total_duration_minutes` (soma das durações informadas) e `steps`: uma etapa por item de primeiro nível, na ordem persistida (bloco, depois item), com `index`, `item_id`, `section` (`id`, `title`), `title`, `start_time`, `duration_minutes`, `end_time` (só com horário e duração; passa da meia-noite para 00:00), `countdown_seconds` (duração em segundos, ou `null` sem duração), `status`, `notes`, `people` e `subitems` (`id`, `title`, `start_time`, `duration_minutes`, `notes`, `people`). Nada é inventado para itens sem horário ou duração. Blocos sem itens não geram etapas. Modelos e ids de outra instituição retornam 404 |
| GET, POST | `/api/v1/organizations/{organization}/programs/{program}/notifications` | Avisos por e-mail aos responsáveis (EXT-04). Canal: e-mail cadastrado na pessoa (`people.email`). Momento: só quando admin ou editor pede (POST); nada é enviado ao salvar nem por agendamento. GET (qualquer membro) lista cada pessoa responsável por item ou subitem, por nome: `person` (`id`, `name`, `email`), `status` (`sent`, `pending` = na fila ou falhou, `not_sent`, `no_email`), `sent_at` e `assignments` (linhas `HH:mm · Bloco › Item › Subitem`). POST (admin, editor; 10 por minuto) coloca na fila (driver `database`) um e-mail por pessoa com e-mail que ainda não recebeu, e responde 200 com a lista e `meta.queued`. Reprocessar é chamar o POST de novo: só entram novos responsáveis, quem ganhou e-mail e avisos que falharam; quem já recebeu nunca recebe de novo (índice único `program_notifications (program_id, person_id)` e o job confere `sent_at` com a linha travada). Erros 422: `status` (programa em rascunho), `date` (programa antes de hoje em `America/Sao_Paulo`) e `people` (nenhum responsável com e-mail). Modelos e ids de outra instituição retornam 404 |
| GET, POST | `/api/v1/organizations/{organization}/templates` | Lista os modelos da instituição (membros) / salva um programa como modelo (admin, editor). Corpo: `program_id` (programa da própria instituição), `title` opcional. O modelo é uma cópia sem data e sem responsáveis |
| GET, DELETE | `/api/v1/organizations/{organization}/templates/{template}` | Estrutura do modelo / exclui (programas já gerados continuam existindo) |
| POST | `/api/v1/organizations/{organization}/templates/{template}/apply` | Gera um programa rascunho independente. Corpo: `date` (`Y-m-d`, obrigatório), `title` opcional. Responde 201 com o programa |
| GET | `/api/v1/organizations/{organization}/templates/suggested` | Modelos sugeridos para o tipo da instituição (`church`, `company`, `wedding`, `other`), com a estrutura completa |
| POST | `/api/v1/organizations/{organization}/templates/suggested/{key}/apply` | Gera um programa rascunho a partir da sugestão. Mesmo corpo do item anterior. Chave de outro tipo retorna 404 |
| POST | `/api/v1/organizations/{organization}/programs/{program}/sections` | Cria bloco |
| PATCH, DELETE | `/api/v1/organizations/{organization}/sections/{section}` | Edita / exclui bloco |
| PUT | `/api/v1/organizations/{organization}/programs/{program}/sections/reorder` | Reordena blocos |
| POST | `/api/v1/organizations/{organization}/sections/{section}/items` | Cria item ou subitem (`parent_id`) |
| PATCH, DELETE | `/api/v1/organizations/{organization}/items/{item}` | Edita (inclui `person_ids`) / exclui |
| PUT | `/api/v1/organizations/{organization}/sections/{section}/items/reorder` | Reordena itens do bloco ou subitens de um pai |

**Super admin**
| Método | Rota | Descrição |
|---|---|---|
| GET, POST | `/api/v1/admin/organizations` | Lista / cria instituição |
| PATCH | `/api/v1/admin/organizations/{organization}/suspend` | Suspende ou reativa |
| GET | `/api/v1/admin/users` | Lista usuários |

**Convites (link do e-mail)**
| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/v1/invitations/{token}` | Sem login. Resumo do convite: `email`, `role`, `expires_at`, `organization.name`. Token de 64 letras e dígitos, guardado no banco só como SHA-256. 404 `{ "message": "Convite não encontrado." }` para token desconhecido, usado, cancelado, substituído ou de instituição suspensa; 410 para convite vencido (validade de 7 dias). Limite de 30 requisições por minuto. No frontend, a página fica em `/convites/:token` |
| POST | `/api/v1/invitations/{token}/accept` | Exige login com o mesmo e-mail do convite (sem diferenciar maiúsculas). Vincula o usuário com o papel do convite e marca o convite como usado (uso único). Responde `{ "data": { "organization": {...}, "role": "..." } }`. Erros: 404 (inválido ou já usado), 410 (vencido), 403 (outro e-mail ou instituição suspensa), 409 (já é membro: o vínculo existente nunca é alterado) |

**Público (sem login)**
| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/v1/public/programs/{token}` | Programa somente leitura. Só responde para programa publicado, que não seja modelo, de instituição ativa e com o token atual; nos demais casos, 404 `{ "message": "Programa não encontrado." }`. Devolve título, data, horário, local, `organization.name` e blocos/itens/subitens na ordem persistida, com nomes dos responsáveis e observações (sem telefones, status interno, ids de instituição ou token). Limite de 60 requisições por minuto. No frontend, a página fica em `/p/:token` |

## 7. Ordem de execução

1. **software-architect:** confirma as decisões da seção 6 e a estrutura de pastas de `api/` e `web/`.
2. **database-specialist:** migrations, models, factories, seeders (inclui o programa da seção 2).
3. **laravel-backend:** Sanctum, middleware de instituição, Policies, Actions, Form Requests, API Resources, rotas e testes.
4. **react-frontend**, em etapas para aprender no caminho: (a) setup e cliente HTTP, (b) autenticação, (c) listagens com TanStack Query, (d) formulários e mutations, (e) edição do programa com drag and drop, (f) painel super admin.
5. **qa-tester:** testes de feature, com foco em isolamento entre instituições; testes de componente com MSW.
6. **security-auditor:** IDOR, vazamento entre instituições, CSRF/CORS/cookies, rota pública.
7. **code-reviewer:** revisão antes de cada merge.
8. **devops-engineer:** ambiente local, CI e deploy (inclusive guia para hospedagem compartilhada).

Cada etapa só começa quando a anterior estiver com testes passando.

## 8. Riscos

| Risco | Mitigação |
|---|---|
| Vazamento de dados entre instituições | Escopo global, Policies, teste obrigatório de acesso cruzado em toda rota |
| Cookies/CSRF mal configurados entre `web` e `api` | Proxy do Vite em dev, domínio único em produção, teste manual do fluxo de login |
| Reordenação com condição de corrida | Transação e lock otimista; endpoint recebe a lista de IDs na ordem final |
| Link público expor rascunho | Só publicado; token longo e aleatório; opção de regenerar |
| Último admin removido | Validação em Action com teste |
| Horários recalculados sobrescrevendo ajustes manuais | Recalcular só quando solicitado, nunca automaticamente |

## 9. Critérios de aceite da Fase 1

- Usuário cria uma instituição, convida um editor e cria o programa do sábado 21/11 com todos os blocos, itens e subitens da seção 2.
- Reordenar um item por arrastar e soltar persiste após recarregar a página.
- Sessão expirada (401) leva o usuário ao login sem quebrar a tela; erros 422 aparecem no campo certo do formulário.
- Um editor da instituição A não consegue acessar nenhum dado da instituição B (URL direta retorna 403/404).
- Viewer vê programas mas não vê botões de edição e recebe 403 se tentar editar.
- Suíte de testes passando, Pint, PHPStan e ESLint sem erros.
