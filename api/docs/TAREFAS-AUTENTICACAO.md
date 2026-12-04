# Roteiro · Tarefas de autenticação

Referências — [CLAUDE.md](../../CLAUDE.md), [PLANO.md](../../docs/PLANO.md) (seção 6), [PROMPTS.md](../../docs/PROMPTS.md) e [agentes](../../.claude/agents/). Stack atual — Laravel 13, Sanctum 4.5, PHPUnit e React. A SPA usa cookie de sessão com proteção CSRF.

## AUTH-01 · Dados de usuários e vínculos institucionais

**Responsável** — database-specialist  
**Dependências** — Nenhuma  
**Entregável** — Migrations reversíveis, model, relacionamentos e factories.

- Adicionar `users.is_super_admin` com padrão `false`, incluindo registros existentes.
- Criar `organizations` com `name`, `slug` único, `type` e `active`.
- Criar `organization_user` com chaves estrangeiras, papel (`admin`, `editor` ou `viewer`) e unicidade por instituição e usuário.
- Relacionar `User` e `Organization` e criar factories para vínculos com papéis distintos.

**Aceite** — As migrations aplicam e revertem em banco de testes. O banco rejeita vínculos duplicados e o relacionamento retorna o papel correto em cada instituição.

## AUTH-02 · Sessão e CSRF da API

**Responsável** — laravel-backend  
**Dependências** — Sanctum instalado  
**Entregável** — Base de autenticação da SPA.

- Ativar o middleware stateful em `bootstrap/app.php`. Conferir domínios stateful, sessão e cookies para desenvolvimento e produção.
- Organizar as rotas sob `/api/v1` e proteger as privadas com `auth:sanctum`.
- Preservar `GET /sanctum/csrf-cookie` e registrar a configuração do proxy do Vite nas referências existentes.

**Aceite** — O endpoint CSRF retorna `204` e prepara o cookie. Uma rota protegida sem sessão retorna `401` em JSON.

### Configuração da sessão

Em desenvolvimento, sirva a SPA pelo Vite e encaminhe as requisições relativas
a `/api` e `/sanctum` para a API. No `vite.config.ts` da SPA, use:

```ts
server: {
  proxy: {
    '/api': 'http://localhost:8000',
    '/sanctum': 'http://localhost:8000',
  },
},
```

Abra a SPA em `http://localhost:5173` e inclua `localhost:5173` em
`SANCTUM_STATEFUL_DOMAINS`. A porta 5173 é reconhecida por padrão quando `APP_ENV=local` e `SANCTUM_STATEFUL_DOMAINS` não está definido.
Mantenha `SESSION_DOMAIN=null` quando a SPA e a API compartilharem o mesmo
host público. Antes de enviar formulários de autenticação, consulte
`GET /sanctum/csrf-cookie` e envie o valor decodificado do cookie
`XSRF-TOKEN` no cabeçalho `X-XSRF-TOKEN`. Peça JSON com
`Accept: application/json`.

Em produção, encaminhe `/api` e `/sanctum` no mesmo domínio HTTPS da SPA.
Configure `APP_URL` com a URL pública, `SANCTUM_STATEFUL_DOMAINS` com o host
público e `SESSION_SECURE_COOKIE=true`. A sessão usa cookie HttpOnly e
SameSite Lax por padrão. O proxy de mesmo domínio dispensa CORS entre SPA e API.

## AUTH-03 · Cadastro e login

**Responsável** — laravel-backend  
**Dependências** — AUTH-01 e AUTH-02  
**Entregável** — `POST /api/v1/auth/register` e `POST /api/v1/auth/login`.

- Validar nome, e-mail único, senha e confirmação no cadastro. Usar Form Requests com mensagens em português.
- Reutilizar o hash do model. Cadastro público cria usuário comum com `is_super_admin = false`. Vínculos passam pelo fluxo autorizado.
- Validar credenciais, regenerar a sessão após autenticar e limitar tentativas nos dois endpoints.
- Manter controllers enxutos e usar API Resources para retornar dados do usuário.

**Aceite** — Cadastro retorna `201` e login válido retorna `200` com sessão. Dados inválidos, e-mail duplicado e credenciais incorretas retornam `422`. Excesso de tentativas retorna `429`. Senhas e hashes ficam fora das respostas.

## AUTH-04 · Sessão atual e logout

**Responsável** — laravel-backend  
**Dependências** — AUTH-01 e AUTH-03  
**Entregável** — `GET /api/v1/auth/me` e `POST /api/v1/auth/logout`.

- Retornar identidade, `is_super_admin` e instituições vinculadas com seus papéis. Carregar os vínculos na consulta e serializar com API Resource.
- Encerrar a autenticação, invalidar a sessão e regenerar o token CSRF no logout.

**Aceite** — Usuário sem vínculo recebe lista vazia. Usuário com dois vínculos recebe os dois papéis. Instituições sem vínculo ficam fora da resposta. Logout retorna `204` e a próxima chamada a `/auth/me` retorna `401`.

## AUTH-05 · Integração na SPA

**Responsável** — react-frontend  
**Dependências** — AUTH-03 e AUTH-04  
**Entregável** — Cadastro, login, rota protegida e logout no React.

- Configurar o proxy do Vite para `/api` e `/sanctum` e o Axios para cookies e CSRF.
- Organizar a feature em `web/src/features/auth` com React Hook Form e Zod. Consultar `/auth/me` com TanStack Query para restaurar a sessão.
- Exibir erros `422` nos campos, tratar `401` em rotas protegidas e limpar o estado autenticado no logout.

**Aceite** — Pelo navegador, o usuário consegue se cadastrar, entrar, recarregar uma rota protegida e sair. Sessão expirada leva ao login.

## AUTH-06 · Validação da entrega

**Responsáveis** — qa-tester e security-auditor  
**Dependências** — AUTH-01 a AUTH-05  
**Entregável** — Resultado dos testes e dos achados de segurança.

- Executar testes PHPUnit de cadastro, login, sessão e logout. Cobrir credenciais inválidas, limite de tentativas e tentativa de definir `is_super_admin` no cadastro.
- Validar o isolamento dos vínculos em `/auth/me`. Incluir casos `403` ou `404` quando as rotas de recursos institucionais forem implementadas.
- Validar CSRF, persistência da sessão e logout no navegador com o proxy do Vite. Rodar Pint, testes da API e verificações do frontend.

**Aceite** — Fluxo aprovado, isolamento dos vínculos demonstrado e achados que afetam autenticação ou exposição de dados corrigidos.

## Ordem de execução

AUTH-01 e AUTH-02 podem avançar em paralelo. Em seguida, AUTH-03, AUTH-04, AUTH-05 e AUTH-06. O marco da API termina em AUTH-04.
