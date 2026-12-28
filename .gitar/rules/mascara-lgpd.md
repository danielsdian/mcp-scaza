---
title: "Máscara LGPD antes de logs e respostas"
description: "Confere que nenhum dado sensível chega ao modelo ou aos logs sem máscara."
when: "PRs que mudam src/, em especial respostas de ferramentas, logs, auditoria ou máscara"
actions: "Comentar na linha que descumpre; não alterar código, rótulos, revisores, aprovação nem merge"
type: check
---

## O que conferir

- Toda resposta passa por `formatResult()`, que aplica `maskSensitive()`; aponte o que a contorne ou mude o padrão.
- Campo sensível novo é proposto no núcleo, com teste, e a versão do núcleo é atualizada aqui.
- Logs vão para stderr sem conteúdo de respostas; nada de cache, banco ou gravação dos dados das fontes.
- Logins dos portais (`login1` a `login4`) e nome e e-mail de cobrança do inquilino nunca são copiados.

Fonte: `AGENTS.md` (regras 3 e 5).
