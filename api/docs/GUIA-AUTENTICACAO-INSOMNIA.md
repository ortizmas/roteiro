# Roteiro · Guia de autenticação no Insomnia

A API usa Laravel Sanctum com sessão por cookie e proteção CSRF. Este guia usa a API em `http://localhost:8000` e usa `http://localhost:8000` como origem no Insomnia, já reconhecida pela configuração padrão deste projeto.

## 1. Preparar os cookies

1. Envie `GET http://localhost:8000/sanctum/csrf-cookie`.
2. Confirme que a resposta é `204 No Content`.
3. Abra o gerenciador de cookies do Insomnia e confirme que foram salvos o `XSRF-TOKEN` e o cookie de sessão. Mantenha o envio e o armazenamento de cookies habilitados para as próximas requisições.

## 2. Fazer login

Envie `POST http://localhost:8000/api/v1/auth/login` com estes cabeçalhos:

```http
Accept: application/json
Content-Type: application/json
Origin: http://localhost:8000
X-XSRF-TOKEN: <valor decodificado do cookie XSRF-TOKEN>
```

Copie o valor do cookie `XSRF-TOKEN` para o cabeçalho. Se o valor estiver codificado na URL, decodifique-o uma vez. Por exemplo, `%3D` vira `=`.

No corpo JSON, informe as credenciais de uma conta cadastrada:

```json
{
  "email": "usuario@example.com",
  "password": "sua-senha"
}
```

A resposta esperada é `200 OK`, com os dados do usuário e o cookie de sessão atualizado. Deixe o Insomnia salvar os cookies da resposta.

## 3. Consultar a sessão atual

Envie `GET http://localhost:8000/api/v1/auth/me` com `Accept: application/json`, o mesmo `Origin` e os cookies atualizados pelo login.

A resposta esperada é `200 OK`, com o usuário, a flag `is_super_admin` e a lista de instituições vinculadas com o papel em cada uma.

## 4. Encerrar a sessão

Envie `POST http://localhost:8000/api/v1/auth/logout` com o mesmo `Origin`, os cookies atuais e o cabeçalho `X-XSRF-TOKEN` obtido do cookie mais recente. O login regenera o token CSRF, então copie o valor atualizado antes de fazer logout.

A resposta esperada é `204 No Content`. Uma nova chamada a `GET /api/v1/auth/me` deve retornar `401 Unauthorized`.

## Diagnóstico

| Resposta | O que verificar |
| --- | --- |
| `419` com “Sessão indisponível” | Use `Origin: http://localhost:8000` e remova qualquer `Referer` conflitante, pois o Sanctum consulta esse cabeçalho primeiro. |
| `419` por erro de CSRF | Confirme que os cookies são enviados e que `X-XSRF-TOKEN` contém o valor atual e decodificado. Se necessário, solicite os cookies novamente. |
| `401` em `/auth/me` | Confira se o login retornou `200`, se o Insomnia salvou o novo cookie de sessão e se o mesmo `Origin` está sendo enviado. |
| `422` no login | Confira os campos da resposta. A API usa esse status para dados inválidos ou credenciais incorretas. |
| `429` no login | Aguarde o prazo informado no cabeçalho `Retry-After` antes de tentar novamente. |

No `.env`, se você definiu `SANCTUM_STATEFUL_DOMAINS`, inclua `localhost:8000` na lista de valores existente para este teste. Para usar a origem do Vite, inclua também `localhost:5173`. Informe apenas host e porta, sem `http://`. Depois de alterar a configuração, execute na pasta `api`:

```bash
php artisan config:clear
```

Use o mesmo host em todas as chamadas da API. O Insomnia trata `localhost` e `127.0.0.1` como hosts distintos ao enviar cookies.

Veja também [TAREFAS-AUTENTICACAO.md](TAREFAS-AUTENTICACAO.md).
