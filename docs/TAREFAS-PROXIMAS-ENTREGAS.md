# Roteiro — Próximas entregas

Base: [PLANO.md](PLANO.md). AUTH-01 a AUTH-06 e INST-01 a INST-05 estão concluídas. O detalhe institucional e o seletor já funcionam. A próxima tarefa é INST-06. Execute uma tarefa por vez e registre o resultado dos critérios de aceite antes de avançar.

Em cada rota institucional, testar autenticação, papel na instituição da URL e tentativa de acesso a registros de outra instituição. No React, usar o slug na URL e nas chaves de consulta, exibir erros 422 nos campos e encaminhar sessões expiradas ao login.

## Fase 1 — Núcleo

| Tarefa | Depende de | Entregável e aceite |
|---|---|---|
| **INST-06 · Listar, criar e editar instituições** | INST-05 | Entregar listagem autenticada das instituições vinculadas, criação por super admin e edição pelo admin local ou super admin. Reutilizar o endpoint de detalhe, a Policy e o middleware. Testar slug único, tipos previstos e bloqueio de criação ou edição por perfis sem permissão. |
| **INST-07 · Gerenciar membros e papéis** | INST-06 | Entregar API para listar, adicionar usuário existente, alterar papel e remover vínculo. Admin local e super admin gerenciam membros. Validar unicidade, papéis e escopo; impedir remoção ou rebaixamento do último admin mesmo com operações concorrentes. |
| **INST-08 · Interfaces de instituições e membros** | INST-07 | Entregar formulários de edição institucional e gestão de membros no React. Reutilizar o seletor existente. Confirmar que a edição e a gestão de vínculos respeitam o papel da instituição e tratam erros do servidor. |
| **ADM-01 · Painel global** | INST-08 | Entregar API e telas para listar/criar instituições, suspender/reativar e listar usuários. Apenas super admin acessa. Confirmar que a suspensão bloqueia membros e que a reativação restaura o acesso conforme os vínculos existentes. |
| **PES-01 · Cadastro de pessoas** | INST-07 | Entregar migrations, model, factory, API e telas para listar, cadastrar, editar e excluir pessoas com nome e telefone opcional. Admin e editor gerenciam; viewer tem acesso de leitura. Pessoas de outra instituição ficam fora da listagem e das operações. |
| **PROG-01 · Cadastro de programas** | INST-07 | Entregar migrations, model, factory e API de programas com título, data, início, local e status. Implementar filtros por data e status. Testar leitura por viewer, escrita por admin/editor e exclusão somente por admin ou super admin. |
| **PROG-02 · Blocos, itens e responsáveis** | PROG-01, PES-01 | Entregar API de blocos, itens, subitens e atribuição de responsáveis, com detalhe completo e ordenado. Validar um nível de subitens, pai na mesma seção e pessoas da instituição do programa. Testar exclusão em cascata e dados opcionais do item. |
| **PROG-03 · Reordenação na API** | PROG-02 | Aceitar a lista final de IDs de blocos, itens ou subitens do mesmo pai. Gravar posições sequenciais em transação e tratar conflito de atualização. Testar IDs duplicados, faltantes e externos ao conjunto. |
| **PROG-04 · Editor de programas no React** | PROG-03 | Entregar listagem, filtros e edição de programas, blocos, itens e responsáveis. Implementar arrastar e soltar com persistência após recarregar. Confirmar que viewer lê o programa e que as ações de edição ficam disponíveis apenas aos papéis autorizados. |
| **QA-01 · Aceite do MVP** | ADM-01, PROG-04 | Preparar o programa de referência de 21/11 como seeder de demonstração. Validar cadastro, criação pelo super admin, inclusão de editor, edição, ordenação, sessão expirada, erros 422 e isolamento. Registrar PHPUnit, Pint, PHPStan, ESLint, build e resultados no navegador. |

O plano reserva convite por e-mail para a Fase 2. Para o aceite da Fase 1, o editor é incluído como usuário existente. A matriz de permissões reserva a criação de instituições ao super admin.

## Fase 2 — Uso diário

| Tarefa | Depende de | Entregável e aceite |
|---|---|---|
| **USO-01 · Duplicar programas** | QA-01 | Duplicar programa, blocos, itens e subitens, com opção de copiar responsáveis. Validar ordem, novos IDs e permissões; preservar o original. |
| **USO-02 · Modelos de programa** | USO-01 | Criar, listar e aplicar modelos institucionais e modelos sugeridos por tipo de instituição. Gerar programas independentes a partir do modelo e testar isolamento e permissão de gestão. |
| **USO-03 · Exportar para WhatsApp e PDF** | QA-01 | Exportar o programa na ordem persistida, com formatação para WhatsApp e PDF. Validar blocos, subitens, responsáveis e caracteres acentuados. |
| **USO-04 · Link público** | QA-01 | Gerar e regenerar token e entregar página pública somente leitura. Somente programas publicados são acessíveis; tokens inválidos, substituídos e de rascunhos não retornam dados. |
| **USO-05 · Convites por e-mail** | INST-07 | Enviar convite com instituição e papel. Validar aceite, expiração, uso único e preservação das regras de associação e de permissão existentes. |
| **USO-06 · Recalcular horários** | PROG-04 | Recalcular horários com base nas durações quando solicitado. Testar itens sem duração informada e preservar ajustes manuais ao apenas reordenar. |

## Fase 3 — Extras

| Tarefa | Depende de | Entregável e aceite |
|---|---|---|
| **EXT-01 · Biblioteca de músicas** | PROG-04 | Cadastrar músicas por instituição e oferecer autocompletar no editor. Resultados respeitam o escopo institucional. |
| **EXT-02 · Eventos recorrentes** | USO-01 | Configurar recorrência e gerar ocorrências. Reexecução da mesma geração não cria eventos duplicados. |
| **EXT-03 · Modo de apresentação** | PROG-04 | Exibir o programa em ordem e oferecer contagem regressiva. Validar transições e itens que não têm horário ou duração. |
| **EXT-04 · Notificações aos responsáveis** | PROG-04 | Notificar responsáveis escalados. Definir canal e momento do envio na especificação da tarefa e testar destinatários, reprocessamento e ausência de duplicidade. |

## Como iniciar

> Continue exclusivamente a INST-06 de `docs/TAREFAS-PROXIMAS-ENTREGAS.md`. Consulte `docs/PLANO.md`, reutilize a Policy e o middleware institucional e execute os critérios de aceite antes de encerrar.
