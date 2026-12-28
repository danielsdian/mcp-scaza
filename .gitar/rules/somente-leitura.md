---
title: "A Scaza é só leitura"
description: "Confere que o conector não ganha escrita nem rota nova sem decisão do mantenedor."
when: "PRs que mudam src/ ou criam ou alteram ferramentas"
actions: "Comentar na linha que descumpre; não alterar código, rótulos, revisores, aprovação nem merge"
type: check
---

## O que conferir

- Leitura por `getJson()` (GET); `POST` só nas rotas de leitura fixas de `ROTAS_POST` (ADR 0005), sem redirecionamento.
- Nenhuma escrita nem rota nova sem decisão do mantenedor.
- Nenhuma ferramenta recebe URL, caminho ou método do modelo, e IDs usados em caminhos são validados.

Fonte: `AGENTS.md` (regras 1 e 2 e Exceções de leitura).
