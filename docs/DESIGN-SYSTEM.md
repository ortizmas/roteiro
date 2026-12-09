# Design system do Roteiro

O frontend usa React, TypeScript e CSS nativo com as versões do lockfile. A identidade combina navegação azul-marinho, superfícies claras e índigo para ações principais e seleção.

**Telas de referência: áreas Pessoas, Membros e Músicas** (`/o/{slug}?area=pessoas`, `OrganizationPeople.tsx`; `?area=membros`, `OrganizationMembers.tsx` + `OrganizationInvitations.tsx`; `?area=musicas`, `OrganizationSongs.tsx`, exemplo com busca). Ao criar ou revisar uma tela de listagem, copie a estrutura dela.

## Camadas

| Camada | Onde usar |
|---|---|
| `web/src/design-tokens.css` | Cor, tipografia (`--text-*`), espaçamento (`--space-1` a `--space-6`, escala de 4px), raios, alturas de controle. Use a variável, nunca o valor solto. |
| `web/src/components/ui.css` | Estilos dos componentes `ui-*` abaixo. |
| `web/src/index.css` | Controles nativos, foco, telas de autenticação. |
| `web/src/workspace.css` | Layout do painel e estilos legados das outras áreas. |

## Anatomia de uma página do painel

1. **Menu lateral** (`WorkspaceNavigation`) com o ícone da área.
2. **Cabeçalho** (`PageHeader`): trilha, título de 20px, ícone lilás igual ao do menu e uma frase curta.
3. **Superfície** (`workspace-surface`) com:
   - **Barra** (`ui-toolbar`): resumo à esquerda ("12 pessoas cadastradas"), ação principal à direita (`ui-primary`, com ícone).
   - **Formulário em painel** (`ui-form-panel` + `ui-form-grid`) aberto pela ação principal, acima da lista. A edição abre o mesmo formulário **no lugar da linha**, para o usuário não perder o contexto (importante no celular).
   - **Listagem compacta** (`RecordList` / `RecordRow`): uma linha por registro, com `leading` (ex.: `Avatar`), título, dados secundários (`ui-meta`) e ações em `IconButton`.
   - **Paginação** (`Pagination`).

## Componentes (`web/src/components`)

| Componente | Uso |
|---|---|
| `PageHeader` | Cabeçalho de toda página do painel. |
| `RecordList`, `RecordRow` | Listagem compacta. `leading` recebe avatar ou ícone. |
| `IconButton` | Ação repetida em cada linha. `label` é obrigatório (vira `aria-label` e dica); `tone="danger"` para excluir. |
| `ActionIcon` | Ícones de 16px para botões e dados (`edit`, `delete`, `add`, `mail`, `phone`…). `NavIcon` fica para o menu e cabeçalho. |
| `Avatar` | Iniciais da pessoa, sempre ao lado do nome completo. |
| `TextField` | Rótulo, campo, dica e erro da API ligados por `aria-describedby`. Funciona com `register()` do React Hook Form. |
| `SelectField` | Igual ao `TextField`, para `<select>`. |
| `ConfirmButton` | Ação destrutiva ou que quebra algo (excluir, desativar link, recalcular): vira "mensagem + Confirmar + Cancelar" no lugar. Aceita texto ou só ícone (`icon` + `label`). |
| `SearchField` | Busca na barra da listagem, com lupa; o resumo ("2 músicas para “x”") fica logo abaixo em `ui-list-summary`. |
| `SectionHeader` | Título `<h2>` de um bloco secundário da superfície, com contador (ex.: "Convites pendentes 2"). |
| `EmptyState` | Lista vazia: ícone, o que falta e a próxima ação. |
| `Pagination` | Anterior / Próxima; some quando há uma página só. |

Classes sem componente: `ui-toolbar-actions` (vários botões na barra), `ui-section` (bloco secundário separado por linha), `ui-inline-select` (select compacto na linha, ex.: papel), `ui-compact`, `ui-muted`, `ui-count`, `ui-primary` e `ui-danger` (botões), `ui-toolbar`, `ui-form-panel`, `ui-form-grid`, `ui-form-actions`, `ui-notice` (com `role="status"` ou `role="alert"`), `ui-confirm`, `ui-meta`, `ui-skeleton`, `ui-visually-hidden`.

## Regras de comportamento

- **Estados sempre visíveis:** carregando (linhas `ui-skeleton` + texto para leitor de tela), erro com "Tentar novamente", vazio com `EmptyState`, sucesso com `role="status"`.
- **Mais de uma ação principal** (ex.: Membros: "Convidar por e-mail" e "Vincular usuário"): uma é `ui-primary`, as outras são secundárias; só um formulário aberto por vez.
- **Mudança com efeito imediato** (ex.: papel do membro) é escolhida na linha e só grava em "Salvar", com opção de desfazer.
- **Excluir** pede confirmação na própria linha ("Excluir esta pessoa?" → `Excluir` / `Cancelar`), com o foco em Cancelar. Use `ConfirmButton`; não use `window.confirm`.
- **Formulários:** campo opcional diz "(opcional)" no rótulo; dica curta explica para que serve o dado; Escape cancela; o botão principal mostra "Salvando…" durante o envio.
- **Densidade:** controles de 38px com mouse e 44px em telas de toque (`--control-height`, `--icon-button`).
- **Celular (≤ 480px):** ação principal ocupa a largura toda, dados secundários empilham, ações da linha continuam à direita.
- Chamadas HTTP ficam no `api.ts` da feature; regras puras em um arquivo `.ts` com teste `node --test`.

## Revisão de uma página

Rode `npx tsc --noEmit`, `npm run lint`, `npm test` e `npm run build`. Verifique navegação por teclado, estados de erro e larguras de 320, 375, 480, 768, 1024, 1366 e 1920 px.

## Estado da adoção (auditoria de 09/12/2026)

Já seguem o padrão: Pessoas, Membros (com Convites), Músicas, lista de Programas (paginação e estado vazio), Modelos (seções, estado vazio, exclusão) e todas as confirmações (não há mais `window.confirm`). Os controles do painel usam `--control-height` e as cores de `workspace.css` usam tokens.

Pendente, por ordem de impacto:
1. **Detalhe do programa e formulários de item** (`ProgramPage`, `ProgramForm`): ainda usam classes `program-*` próprias (`program-icon-button` duplica `IconButton`) e campos sem `TextField`.
2. **Configurações e Painel global** (`OrganizationEditForm`, `AdminPage`, `AdminUserEditor`): migrar para `TextField`/`SelectField`, `RecordRow` com `Avatar` e `ConfirmButton`.
3. **Escala tipográfica:** ainda há tamanhos soltos (11, 14, 16, 17, 22, 26px) em `workspace.css`; trocar por `--text-*`.
4. **`workspace.css` (≈830 linhas)** tem regras sobrescritas várias vezes (ex.: `.program-toolbar`, `.program-empty`); separar por feature, como `ui.css` e `page-header.css`.
5. **`App.css`** é sobra do template do Vite e não é importado: pode ser apagado.
6. Telas públicas (`PublicProgramPage`, `PresentationMode`, login) têm identidade própria; revisar só tokens e foco.
