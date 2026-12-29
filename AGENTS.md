# Regras do repositório para agentes de IA

Regras únicas para Claude Code, Codex, Cursor, Copilot e Gemini CLI. O `CLAUDE.md` só importa este arquivo.

Conector **MCP do Scaza** para imobiliárias, em TypeScript, sobre o núcleo `@danielsdian/mcp-core` (instalado como `@mcp-imobiliarias/core`).

## Onde está

Ferramentas em `src/tools.ts`; cliente da API (login, rotas, leitura) em `src/client.ts`; variáveis em `src/config.ts`; testes em `test/`.

Antes de mexer em `src/` ou nos testes, leia [`src/AGENTS.md`](src/AGENTS.md). A Scaza é só leitura: não acrescente escrita nem rota sem decisão do mantenedor.

Não leia inteiro (busque o trecho): `CHANGELOG.md`, `ASSURANCE_CASE.md`, `.bestpractices.json`. [`docs/INTERFACES.md`](docs/INTERFACES.md) lista as ferramentas e variáveis sem abrir o código.

## Regras invioláveis

1. **Leitura e escrita separadas; escrita com salvaguardas.** Toda leitura HTTP passa por `getJson()` (do núcleo `@mcp-imobiliarias/core/http.js`, só GET); as exceções deste repositório estão em [Exceções](#exceções-de-leitura) e no `test/repositorio.test.ts`. Escrita só em módulos `escrita/`, no modelo do núcleo (`escrita.js`): variável de ambiente própria, operações e pares método/rota fixos, prévia, gravação só com `confirmar` + `idPrevia` após aprovação do usuário, anotações MCP corretas e auditoria. `DELETE` e operações com dinheiro exigem decisão do mantenedor.
2. **Rotas fixas.** Nenhuma ferramenta recebe URL, caminho ou método do modelo. IDs que entram no caminho são validados (`[A-Za-z0-9_-]`).
3. **Máscara LGPD sempre.** Toda resposta passa por `formatResult()` → `maskSensitive()`. Campo sensível novo: proponha no núcleo (`packages/core/src/mask.ts` do [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias)), com teste, e atualize a versão do núcleo aqui.
4. **Sem segredos.** Credenciais só por variáveis de ambiente (`.env.example`). Não leia `.env` nem `claude_desktop_config.json`; nunca escreva tokens reais.
5. **Sem armazenamento.** Nada de cache, banco ou log de respostas; logs em stderr sem conteúdo. A auditoria grava só IDs, códigos e hashes.
6. **Repositório público e genérico.** Nenhum domínio, empresa, telefone, conta, caminho pessoal ou ID de licença real; use `mcp.exemplo.com.br`.
7. **URL de conector remoto é credencial.** Nunca a escreva em arquivos, issues, PRs ou logs.
8. **Economia de tokens.** Cada ferramenta e cada resposta custa tokens em toda conversa:
   - descrição da ferramenta detalhada (não cortar informação por concisão), sem teto de frases, em que cada frase traz informação útil (o que devolve, quando usar ou não, comportamento), sem repetir o esquema; `describe()` de parâmetro em poucas palavras, sem repetir o que as instruções do servidor já dizem (máscara, formato de data);
   - prefira um parâmetro (`papel`, `tipo`, `detalhado`) a ferramentas quase iguais;
   - respostas enxutas por padrão: colunas principais, `completo: true` para o resto, paginação com padrão pequeno;
   - ferramentas desligadas não são registradas;
9. **Dependências e imagens endurecidas** (checado em `test/repositorio.test.ts`):
   - lockfile sincronizado (`package-lock.json`) e na última versão estável;
   - imagem base com tag estável (nada de `alpha`, `beta`, `rc`, `a2`) e digest; Alpine: `apk upgrade --no-cache` (com `ARG ALPINE_UPGRADE_REV`, sem misturar `edge`);
   - imagem final enxuta: sem npm/npx/corepack/yarn (o build confere);
   - mínimos das varreduras (14/12/2026 e 18/12/2026): `tar>=8.0.2`, `glob>=14.0.6`, `minimatch>=11.0.8` (se voltarem ao lockfile, use `overrides`), no Alpine 3.25 (`x86_64`), `busybox`/`ssl_client>=1.38.0-r12`;
10. **Núcleo em versão exata.** `@mcp-imobiliarias/core` vem do npm por alias (`npm:@danielsdian/mcp-core@X.Y.Z`), nunca intervalo, tag ou `latest`. Mudança no núcleo é feita no [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias), sai numa release dele e chega aqui pela atualização da versão.

## Exceções de leitura

Pela [ADR 0005](docs/adr/0005-scaza-post-de-leitura-em-rotas-fixas.md), o cliente (`src/client.ts`) faz `POST` só nas três rotas de leitura fixas da Scaza (`ROTAS_POST`), sem redirecionamento. A outra exceção é a chave pública (JWKS) do provedor OAuth do servidor remoto, no núcleo.

## Validação

```bash
npm run check
```

## Commits e PRs

- Conventional Commits no título do PR (`feat:`, `fix:`, `docs:`, `ci:`, `deps:`). Merge por squash: o título vira o commit que o release-please lê.
- Um assunto por PR, com o modelo de PR. Agentes nunca fazem merge. PR que não é rascunho na conta do mantenedor ganha auto-merge (`auto-merge.yml`): abra como rascunho o que precisar da decisão dele antes de entrar.
- Todo commit precisa de assinatura verificada no GitHub (o ruleset da `main` exige).
<!-- REUSE-IgnoreStart -->
- Sign-off DCO em todo commit. **Autorização permanente (Daniel, mantenedor, 14/12/2026; ele pode revogá-la a qualquer momento):** agentes de IA assinam o DCO em nome dele, e todo commit de agente termina com `Signed-off-by: Daniel Sterzeck Dian <danielsdian@users.noreply.github.com>`, junto de `Co-Authored-By` e `Claude-Session` no mesmo parágrafo (`git commit -s` só serve se `user.email` for o dele; senão escreva a linha). Só vale para commits de agente em PR de branch deste repositório e para quem estiver em `.github/dco-autorizados.txt`; sem autorização ali, agente não assina. Assinatura em nome da própria IA é recusada. O CI confere o PR e o commit de squash na main (`scripts/conferir-dco.sh`); ao mergear, mantenha a linha na mensagem do squash. Arquivo novo `.ts`, `.sh` ou `.mjs` começa com `SPDX-License-Identifier: AGPL-3.0-only`.
<!-- REUSE-IgnoreEnd -->
- Versão e changelog são do release-please: não edite `CHANGELOG.md`, `.release-please-manifest.json` nem as versões do `package.json` e do `manifest.json`.
- Arquivos gerados (não edite à mão): `package-lock.json` e `docs/INTERFACES.md`.
