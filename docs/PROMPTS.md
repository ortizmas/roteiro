# Prompts por agente: Fase 1 (React SPA + API Laravel)

Como usar: abra o Claude Code na **raiz do monorepo**, confirme que `CLAUDE.md`, `docs/PLANO.md` e `.claude/agents/` existem e cole os prompts abaixo na ordem. Cada prompt é autocontido, porque os subagentes começam sem memória da conversa. Só passe para o próximo quando a etapa anterior estiver concluída e os testes passando.

---

## 0. Criar o projeto (terminal, antes dos agentes)

```bash
mkdir roteiro && cd roteiro
git init

# Backend (API)
composer create-project laravel/laravel api
cd api
php artisan install:api        # instala o Sanctum e as rotas de API
composer require pestphp/pest pestphp/pest-plugin-laravel --dev --with-all-dependencies
cd ..

# Frontend (SPA)
npm create vite@latest web -- --template react-ts
cd web
npm install
npm install react-router-dom @tanstack/react-query axios react-hook-form zod @hookform/resolvers
npm install @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event msw jsdom
cd ..
```

Tailwind e shadcn/ui são configurados pelo agente `react-frontend` na etapa 5a. Copie para a raiz do monorepo o `CLAUDE.md`, a pasta `docs/` e a pasta `.claude/agents/`. Faça o primeiro commit e abra o Claude Code.

---

## 1. tech-lead-planner (opcional, para detalhar a Fase 1)

```
Use o subagente tech-lead-planner.

Leia CLAUDE.md e docs/PLANO.md. Explore o repositório (api/ e web/) e
produza o plano detalhado de execução da Fase 1 (requisitos 1 a 9), quebrado
em tarefas pequenas com: subagente responsável, entrada, saída esperada e
critério de aceite. Marque o que pode rodar em paralelo. Use o contrato de
API da seção 6 do plano como base e aponte qualquer lacuna ou inconsistência
nele. Faça no máximo 3 perguntas se algo estiver ambíguo; caso contrário,
liste as suas suposições e siga.
```

---

## 2. software-architect

```
Use o subagente software-architect.

Contexto: sistema de programação de cultos e eventos, multi-instituição,
monorepo com API Laravel 12 (api/) e SPA React + TypeScript (web/). O dono
do projeto está aprendendo React e consumo de API. Leia CLAUDE.md e
docs/PLANO.md (seções 4, 5 e 6) e explore o repositório.

Tarefa:
1. Confirme ou ajuste as decisões da seção 6: Sanctum no modo SPA, proxy do
   Vite em dev, instituição na URL, multi-tenancy em banco único, Policies
   com papel no pivô, OpenAPI com Scramble + openapi-typescript.
2. Defina como aplicar o escopo por instituição na API: route model binding
   com escopo, middleware que valida vínculo e instituição ativa, trait ou
   Global Scope, e como tratar o super admin.
3. Defina a estrutura de pastas de api/ (Actions, Policies, Requests,
   Resources, Enums) e de web/src (features/auth, organizations, programs,
   people, admin; shared/components, shared/api, shared/hooks).
4. Defina a estratégia de autenticação ponta a ponta (CSRF, login, cookie,
   /auth/me, logout, tratamento de 401) e as configurações necessárias
   (SANCTUM_STATEFUL_DOMAINS, SESSION_DOMAIN, CORS, proxy do Vite), tanto em
   dev quanto em produção com domínio único.
5. Defina os Enums (OrganizationType, OrganizationRole, ProgramStatus,
   ItemStatus) e revise a lista de endpoints do plano.

Não escreva código de implementação. Entregue ADR curto por decisão,
estrutura de pastas, diagrama Mermaid do fluxo de autenticação e do fluxo de
autorização, e salve tudo em docs/ARQUITETURA.md.
```

---

## 3. database-specialist

```
Use o subagente database-specialist.

Leia CLAUDE.md, docs/PLANO.md (seções 2 e 5) e docs/ARQUITETURA.md. O
backend fica em api/.

Tarefa: implemente a camada de dados da Fase 1.
1. Migrations para: alteração em users (is_super_admin), organizations,
   organization_user, people, programs, program_sections, program_items,
   person_program_item. Siga as colunas, constraints e índices da seção 5.
   Todas reversíveis, com foreign keys e onDelete adequados.
2. Enums PHP conforme a arquitetura.
3. Models com relacionamentos, casts, fillable e a trait/escopo de
   instituição definidos pelo arquiteto. Relacionamento recursivo de
   subitens ordenado por position.
4. Factories para todos os models.
5. Seeders: um super admin, duas instituições (uma igreja e um casamento)
   com usuários de cada papel, e o programa do sábado 21/11 da seção 2 do
   plano, completo, com blocos, itens, subitens, responsáveis (Josy Aquino,
   Prof. Ailton Santana) e os itens pendentes.
6. Testes Pest de modelo: cascata de exclusão, subitem só aceita pai da
   mesma seção, único (organization_id, user_id).

Rode as migrations e os testes. Entregue um resumo do que foi criado e das
decisões que tomou.
```

---

## 4. laravel-backend

```
Use o subagente laravel-backend.

Leia CLAUDE.md, docs/PLANO.md (seções 3, 4 e 6) e docs/ARQUITETURA.md. A
camada de dados já existe em api/.

Tarefa: implemente a API da Fase 1 (requisitos 1 a 9), seguindo exatamente
o contrato da seção 6 do plano.
1. Sanctum no modo SPA: configurações de CORS, sessão e domínios stateful;
   AuthController com register, login, logout e me. O endpoint me devolve o
   usuário, suas instituições e o papel em cada uma.
2. Middleware que valida o vínculo do usuário com {organization}, bloqueia
   instituição suspensa (super admin passa) e garante route model binding
   com escopo para sections, items, people e programs.
3. Policies: OrganizationPolicy, ProgramPolicy, PersonPolicy conforme a
   tabela de permissões da seção 4. Super admin passa em tudo.
4. Actions: CreateOrganization, AddOrUpdateMember, RemoveMember (impede
   remover ou rebaixar o último admin), SaveProgram, CreateSection,
   CreateItem, UpdateItem (com person_ids), ReorderNodes (recebe a lista de
   IDs na ordem final, em transação).
5. Form Requests para toda entrada, com mensagens em português.
6. API Resources para toda saída. O detalhe do programa devolve blocos,
   itens, subitens e responsáveis com eager loading (sem N+1). Inclua em
   cada recurso um campo `can` com as permissões do usuário atual
   (ex.: can.update, can.delete) para o frontend esconder botões.
7. Controllers finos, rotas em routes/api.php com prefixo v1, e o painel de
   super admin.
8. Instale e configure o dedoc/scramble para gerar a documentação OpenAPI
   (acessível em /docs/api).

Escreva o código direto no projeto, rode ./vendor/bin/pint e
./vendor/bin/pest. Ao final, explique em poucas linhas o fluxo de login do
Sanctum (csrf-cookie, login, cookie de sessão) e liste qualquer divergência
em relação ao contrato do plano, para que o plano seja atualizado.
```

---

## 5. react-frontend (em 6 etapas, uma por vez)

Rode cada etapa separadamente. Ao final de cada uma, abra o app e teste no navegador antes de seguir.

### 5a. Setup e cliente HTTP

```
Use o subagente react-frontend.

Leia CLAUDE.md, docs/PLANO.md e docs/ARQUITETURA.md. Estamos na etapa de
setup do web/.

Tarefa:
1. Configure Tailwind CSS e shadcn/ui, alias de imports (@/), proxy do Vite
   para /api e /sanctum apontando para o Laravel, e a estrutura de pastas
   definida na arquitetura.
2. Crie o cliente Axios em shared/api com: baseURL, withCredentials,
   cabeçalhos para CSRF (XSRF-TOKEN) e interceptors de resposta que tratem
   401 (redirecionar ao login) e normalizem erros 422 em um tipo
   ApiValidationError.
3. Configure o QueryClientProvider (TanStack Query) e o React Router com
   rotas públicas e protegidas (placeholders).
4. Gere os tipos da API a partir do OpenAPI do Scramble com
   openapi-typescript (script npm run gen:api), ou, se preferir, escreva os
   tipos à mão em shared/types derivados do contrato.

Rode npm run lint e npx tsc --noEmit. No final, explique em linguagem simples:
o que é o cliente Axios e os interceptors, o que o TanStack Query resolve e
por que as chamadas HTTP ficam fora dos componentes.
```

### 5b. Autenticação

```
Use o subagente react-frontend.

Leia CLAUDE.md e docs/PLANO.md. O cliente HTTP já está configurado.

Tarefa: implemente a autenticação em features/auth: páginas de login e
cadastro com React Hook Form + Zod (erros 422 por campo), hook useAuth
baseado em useQuery('me') chamando /auth/me, componente de rota protegida,
logout, e redirecionamento quando a sessão expirar. Mensagens em português,
formulários acessíveis e responsivos (mobile primeiro).

Explique ao final: o fluxo csrf-cookie → login → cookie de sessão → /me,
como o React Query guarda o usuário em cache e o que acontece num 401.
```

### 5c. Instituições, seleção e listagens

```
Use o subagente react-frontend.

Leia CLAUDE.md e docs/PLANO.md.

Tarefa: implemente layout autenticado com seletor de instituição (URL
/o/:slug/...), telas de instituições (criar, editar), membros e papéis,
pessoas (listar, criar, editar, excluir) e a listagem de programas com
filtros por data e status e paginação. Use useQuery com chaves bem
organizadas (query keys por instituição). Esconda ações conforme o campo
`can` devolvido pela API. Estados de loading, vazio e erro em todas as
telas.

Explique ao final: o que são query keys, o que é staleTime, e por que a
instituição entra na chave da query.
```

### 5d. Formulários e mutations

```
Use o subagente react-frontend.

Leia CLAUDE.md e docs/PLANO.md.

Tarefa: implemente criação e edição de programa (título, data, horário,
local, status) com React Hook Form + Zod, usando useMutation. Após salvar,
invalide as queries corretas e navegue para a edição do programa. Trate
erros 422 por campo e erros gerais com um toast. Faça o mesmo padrão para
as demais telas de formulário (instituição, pessoa, membro).

Explique ao final: o que é uma mutation, o que significa invalidar uma
query e a diferença entre atualização otimista e refetch.
```

### 5e. Edição do programa com drag and drop

```
Use o subagente react-frontend.

Leia CLAUDE.md e docs/PLANO.md (seções 2 e 6).

Tarefa: implemente a página de edição do programa: blocos, itens e subitens
(um nível), com criação, edição e exclusão inline ou em diálogo. Campos do
item: título, horário, duração, observações, status confirmado/pendente
(badge visível) e responsáveis (multi-seleção de pessoas). Reordenação com
@dnd-kit, com alternativa por teclado e botões subir/descer, enviando a
lista final de IDs ao endpoint reorder. Use atualização otimista na
reordenação, com rollback se a API falhar. Mobile primeiro.

Explique ao final: como o dnd-kit funciona (sensores, contexto, ordenação) e
como funciona a atualização otimista com rollback no TanStack Query.
```

### 5f. Painel super admin

```
Use o subagente react-frontend.

Leia CLAUDE.md e docs/PLANO.md.

Tarefa: implemente o painel de super admin (rotas /admin/...): listar e
criar instituições, suspender e reativar, listar usuários. A rota só é
acessível se o usuário for super admin, e a API continua sendo a autoridade.
Depois rode lint, tsc e liste os testes de componente necessários.
```

---

## 6. qa-tester

```
Use o subagente qa-tester.

Leia CLAUDE.md e docs/PLANO.md (seções 4, 8 e 9). API e SPA da Fase 1 já
estão implementadas.

Tarefa:
1. Testes Pest de feature (api/) para cada endpoint da Fase 1: caminho
   feliz, validação 422, 401 e 403.
2. Teste de isolamento entre instituições, obrigatório em todo endpoint:
   usuário da instituição A acessando, alterando ou excluindo recurso da B
   por ID direto deve receber 403 ou 404. Cubra programas, seções, itens,
   pessoas e membros.
3. Testes das regras: último admin não pode ser removido ou rebaixado;
   instituição suspensa bloqueia membros; super admin acessa tudo; viewer
   não edita; reordenação persiste a ordem; subitem só em pai da mesma
   seção.
4. Testes Vitest + Testing Library + MSW (web/): login com erro 422,
   redirecionamento no 401, formulário de programa, ocultação de ações pelo
   campo can, reordenação por botões subir/descer.
5. Um teste E2E Playwright do fluxo principal: login, criar o programa do
   sábado, reordenar um item, recarregar e conferir a ordem.

Execute tudo e corrija até passar. Se algum teste revelar bug no código de
produção, não ajuste o teste: reporte o bug com arquivo e linha. Entregue o
relatório de cobertura e as lacunas restantes.
```

---

## 7. security-auditor

```
Use o subagente security-auditor.

Leia CLAUDE.md e docs/PLANO.md (seções 4, 6 e 8). Audite api/ e web/.

Foque em:
1. Vazamento entre instituições (IDOR): todo endpoint que recebe ID,
   conferindo escopo e Policy; route model binding sem escopo; queries sem
   filtro de instituição; relacionamentos carregados sem escopo.
2. Escalada de privilégio: usuário alterando o próprio papel, mass
   assignment em is_super_admin e role, acesso a /admin sem ser super admin.
3. Autenticação e sessão (Sanctum SPA): CSRF, configuração de CORS,
   SANCTUM_STATEFUL_DOMAINS, cookies (SameSite, Secure, HttpOnly), rate
   limiting em login e cadastro, regeneração de sessão.
4. Frontend: dados sensíveis em localStorage, dangerouslySetInnerHTML, chaves
   em variáveis VITE_*, dependências vulneráveis.
5. Dependências: composer audit e npm audit.

Entregue achados por severidade, com arquivo e linha, correção sugerida com
código e como testar. Não edite arquivos; eu aplicarei as correções com o
agente apropriado.
```

---

## 8. code-reviewer (antes de cada merge)

```
Use o subagente code-reviewer.

Revise as mudanças atuais (git diff) contra CLAUDE.md e docs/PLANO.md.
Verifique em especial: controllers magros, Policies em todas as ações,
escopo de instituição, N+1 nos endpoints de programa, transações nas
escritas múltiplas, API Resources em toda saída, no frontend: chamadas HTTP
fora de componentes, query keys consistentes, invalidação correta após
mutations, tipagem sem any, acessibilidade do drag and drop e qualidade dos
testes. Classifique achados em bloqueante, importante e sugestão, com
arquivo e linha, e dê um veredito: aprovar, aprovar com ressalvas ou
solicitar mudanças.
```

---

## 9. devops-engineer

```
Use o subagente devops-engineer.

Leia CLAUDE.md e explore o repositório (api/ e web/).

Tarefa:
1. Ambiente de desenvolvimento com Docker Compose (PHP, Nginx, banco, Node)
   ou Laravel Sail para a API, com README de como subir api e web juntos.
2. Pipeline GitHub Actions: Pint, PHPStan, Pest (api) e ESLint, tsc, Vitest
   e build do Vite (web), com cache de dependências; falha o PR se algo
   quebrar.
3. Guia de deploy em hospedagem compartilhada (PHP 8.2+, MySQL, sem Node em
   produção): build do React no CI, domínio único com a SPA estática na raiz
   e a API em /api (regras de .htaccess para fallback do React Router),
   configuração de .env de produção para Sanctum, filas com driver database
   rodadas por cron, scheduler por cron e otimizações (config:cache,
   route:cache). Documente também o rollback.
4. Alternativa em VPS com Docker, em docs/DEPLOY.md.

Entregue os arquivos completos e um checklist de deploy.
```

---

# Fase 2: prompts resumidos

Use depois que a Fase 1 estiver aprovada. Em cada um, comece com "Leia CLAUDE.md e docs/PLANO.md" e termine com "rode os testes e o Pint/lint".

**Duplicar programa e modelos (requisitos 10 e 11) → laravel-backend, depois react-frontend**
```
Use o laravel-backend. Implemente a Action DuplicateProgram (copia blocos,
itens e subitens; responsáveis por opção; ajusta data; cria como rascunho),
o endpoint POST .../programs/{program}/duplicate, a criação de modelo a
partir de programa e de programa a partir de modelo. Modelos sugeridos por
tipo de instituição ficam em seeders. Inclua testes de isolamento entre
instituições e atualize o contrato no plano. Depois, com o react-frontend,
adicione os botões e telas correspondentes usando useMutation.
```

**Exportação e link público (requisito 12) → laravel-backend, react-frontend, security-auditor**
```
Use o laravel-backend. Implemente: (1) endpoint que devolve o texto para
WhatsApp no formato do programa de referência (horário e título em negrito
com *, subitens com "-", responsáveis entre parênteses); (2) endpoint de PDF
com dompdf; (3) GET /api/v1/public/programs/{token}, somente leitura, sem
login, apenas para programas publicados, com token aleatório longo e ação de
regenerar. Depois use o react-frontend para a página pública /p/:token
(leve, mobile, sem login) e os botões "Copiar texto", "Baixar PDF" e "Copiar
link". Por fim, use o security-auditor para auditar o endpoint público.
```

**Convites por e-mail (requisito 13) → laravel-backend, react-frontend**
```
Use o laravel-backend. Implemente convite de membro por e-mail: tabela de
convites com token e expiração, Notification, endpoint de aceite e vínculo
com o papel definido. Impeça reutilização do token. Inclua testes. Depois,
com o react-frontend, crie a tela de convite e a página de aceite.
```

**Recalcular horários (requisito 14) → laravel-backend, react-frontend**
```
Use o laravel-backend. Crie a Action RecalculateTimes e o endpoint: a partir
do horário do primeiro item e das durações, recalcula os horários dos itens
seguintes do bloco, só quando o usuário pedir, ignorando itens sem duração.
Depois use o react-frontend para o botão "Recalcular horários" com prévia
antes de confirmar.
```

---

## Dicas

- Se um agente se perder, volte ao `docs/PLANO.md`: ele é a fonte da verdade. Atualize o contrato quando uma decisão mudar.
- Faça um commit ao final de cada etapa para poder reverter.
- Para aprender de verdade, abra o código que o agente gerou e peça: "Explique o arquivo X linha por linha" ou "Refaça este componente de forma mais simples".
- Peça o `code-reviewer` e o `security-auditor` também depois da Fase 2, pois o endpoint público é a parte mais sensível.
