# Design system do Roteiro

O frontend usa React, TypeScript e CSS nativo com as versões do lockfile. A identidade combina navegação azul-marinho, superfícies claras e índigo para ações principais e seleção.

| Camada | Onde usar |
|---|---|
| `web/src/design-tokens.css` | Variáveis semânticas de cor, tipografia, espaçamento, borda, foco e elevação. |
| `web/src/index.css` | Controles nativos, foco, botões, links e telas de autenticação. |
| `web/src/workspace.css` | Cabeçalho, navegação, conteúdo e padrões das páginas autenticadas. |
| `WorkspaceNavigation` | Navegação lateral em telas amplas e diálogo nativo no mobile. |

Ao criar uma página autenticada, use o layout do painel. Use `workspace-heading` para o título e a descrição quando ela for útil. Agrupe conteúdo relacionado em uma `workspace-surface`. Use campos nativos com labels e mensagens junto ao campo, e indique ações principais com `ui-primary`. Mantenha estados comunicados por texto e preserve o foco visível.

O diálogo móvel usa o comportamento nativo de foco, Escape e isolamento do conteúdo de fundo. Use links de navegação com `aria-current` e mantenha as permissões na camada existente. Preserve as chaves de consulta por instituição e os contratos da API.

Para revisar uma página, rode lint e build e verifique navegação por teclado, estados de erro e larguras de 320, 375, 480, 768, 1024, 1366 e 1920 px.
