# Roteiro — Entrega de acesso por instituição

**Pré-requisito:** AUTH-06 concluída. Execute uma tarefa por vez. Passe para a próxima quando o entregável estiver disponível e todos os critérios de aceite tiverem sido verificados. Os IDs INST-01 a INST-05 identificam esta entrega.

## INST-01 · Resolver e validar a instituição da URL

**Dependência:** AUTH-06.  
**Entregável:** Middleware de acesso institucional aplicado às rotas autenticadas em `/api/v1/organizations/{organization}`.

- Reutilizar o modelo de instituição e o vínculo existente em `organization_user`.
- Resolver a instituição pelo parâmetro da rota e confirmar que o usuário tem vínculo com ela.
- Bloquear acesso de membros a instituições suspensas. Permitir acesso global ao super admin.

**Aceite:** Instituição inexistente retorna `404`. Usuário autenticado sem vínculo ou em instituição suspensa recebe `403`. Super admin pode acessar instituições existentes, inclusive suspensas. Requisição sem sessão recebe `401`.

## INST-02 · Aplicar permissões e entregar a primeira rota

**Dependência:** INST-01.  
**Entregável:** Rota `GET /api/v1/organizations/{organization}`, Policy institucional e API Resource.

- Autorizar a leitura para membros com papel `admin`, `editor` ou `viewer` e para o super admin.
- Definir na Policy a permissão de editar os dados da instituição para seu admin e para o super admin.
- Serializar somente os campos institucionais previstos no contrato da rota.

**Aceite:** A rota retorna `200` para os três papéis vinculados e para o super admin. A Policy autoriza a edição apenas aos perfis previstos e avalia o papel na instituição da URL.

## INST-03 · Verificar o isolamento na API

**Dependência:** INST-02.  
**Entregável:** Testes PHPUnit de acesso institucional e evidência dos resultados.

- Criar duas instituições e testar um usuário vinculado apenas à primeira.
- Testar um usuário com papéis diferentes nas duas instituições.
- Cobrir os retornos `401`, `403`, `404` e o acesso do super admin, inclusive a instituições suspensas.
- Rodar a suíte da API e o Pint.

**Aceite:** Um vínculo na instituição A não dá acesso à instituição B. O mesmo usuário tem permissões distintas quando seus papéis diferem entre A e B. A suíte passa, incluindo os testes de autenticação existentes.

## INST-04 · Selecionar a instituição no React

**Dependência:** INST-03.  
**Entregável:** Seletor de instituição no layout autenticado e página de detalhe em `/o/:slug`.

- Usar os vínculos retornados por `/api/v1/auth/me` para montar o seletor e buscar o detalhe pela rota institucional.
- Usar o slug da URL como contexto da página e incluir a instituição na chave da consulta.
- Tratar usuário sem vínculos e respostas `403` e `404`. Caso o super admin não tenha vínculos, a listagem global fica para o módulo administrativo previsto no plano.

**Aceite:** Um usuário com dois vínculos consegue alternar entre eles. Recarregar a página mantém a instituição indicada na URL. A interface trata os erros sem exibir dados da instituição anterior.

## INST-05 · Validar a entrega integrada

**Dependência:** INST-04.  
**Entregável:** Registro dos resultados da API e da validação no navegador.

- Rodar PHPUnit, Pint, lint e build.
- No navegador, entrar com um usuário vinculado a duas instituições, alternar entre elas e recarregar a página.
- Verificar a mensagem exibida para uma instituição sem acesso e confirmar que, após o logout, uma página institucional volta a exigir autenticação.

**Aceite:** Verificações automatizadas aprovadas e cenários do navegador confirmados. Registrar qualquer falha com o cenário e o resultado observado.

## Como iniciar

> Continue exclusivamente a INST-01 de `docs/TAREFAS-INSTITUICOES.md`. Consulte `docs/PLANO.md`, reutilize a autenticação e os vínculos existentes e execute os critérios de aceite antes de encerrar.
