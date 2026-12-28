---
title: "Referências fixas e versões pelo release-please"
description: "Confere Actions, imagens e dependências fixadas e versões geradas só pelo release-please."
when: "PRs que mudam .github/workflows/, Dockerfiles, package.json, package-lock.json, CHANGELOG.md ou .release-please-manifest.json"
actions: "Comentar na linha que descumpre; não alterar código, rótulos, revisores, aprovação nem merge"
type: check
---

## O que conferir

- Todo `uses:` está no SHA completo do commit, com a versão em comentário, salvo exceção já anotada no próprio arquivo com o motivo.
- Imagem base tem tag estável e digest.
- Dependência nova tem justificativa no PR e licença compatível com a AGPL-3.0.
- Dependências vêm do lockfile; a imagem final não leva npm, npx, corepack nem yarn.
- O núcleo `@mcp-imobiliarias/core` fica em versão exata, sem intervalo, tag ou `latest`.
- Fora do PR de release, ninguém edita `CHANGELOG.md`, `.release-please-manifest.json` nem as versões do `package.json` e do `manifest.json`.

Fonte: `AGENTS.md` (regras 9 e 10, Commits e PRs).
