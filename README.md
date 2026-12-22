# Conector `scaza`

[![CI](https://github.com/danielsdian/mcp-scaza/actions/workflows/ci.yml/badge.svg)](https://github.com/danielsdian/mcp-scaza/actions/workflows/ci.yml)
[![CodeQL](https://github.com/danielsdian/mcp-scaza/actions/workflows/codeql.yml/badge.svg)](https://github.com/danielsdian/mcp-scaza/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/danielsdian/mcp-scaza/badge)](https://scorecard.dev/viewer/?uri=github.com/danielsdian/mcp-scaza)
[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=danielsdian_mcp-scaza&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=danielsdian_mcp-scaza)
[![SLSA 3](https://slsa.dev/images/gh-badge-level3.svg)](https://slsa.dev)
[![Licença: AGPL-3.0](https://img.shields.io/badge/licen%C3%A7a-AGPL--3.0-blue)](LICENSE)
<!-- OpenSSF Best Practices: cadastro próprio pendente (o projeto 18159 é do mcp-superlogica-imobiliarias). -->

> Até a versão 1.0.3, este conector fazia parte do [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias). Veja a [ADR 0006](docs/adr/0006-cisao-do-monorepo.md).

Servidor MCP **somente leitura** para a API de integração da [Scaza](https://www.scaza.com.br), que monitora as contas dos imóveis (água, energia, IPTU, condomínio). O Claude consulta débitos em aberto e as contas que a Scaza não consegue ler.

> Imagem Docker `ghcr.io/danielsdian/mcp-scaza` e extensão `.mcpb` saem a cada release. Os `POST` de leitura seguem a [ADR 0005](docs/adr/0005-scaza-post-de-leitura-em-rotas-fixas.md).

## 🧰 Ferramentas

| Ferramenta | O que devolve |
| :---- | :---- |
| `listar_imoveis_scaza` | Imóveis com id, `idIntegracao` e descrição, com busca por trecho e paginação |
| `situacao_imovel_scaza` | Um imóvel: contas, débitos com total e inconsistências |
| `consultar_debitos_scaza` | Débitos por imóveis, tipos de conta, vencimento ou só vencidos, com quantidade e total |
| `listar_inconsistencias_scaza` | Contas com acesso inconsistente, com imóvel, tipo e motivo |
| `listar_cadastros_scaza` | Tipos de conta ou grupos, com os ids usados nos filtros |

Os logins dos portais (`login1` a `login4`) e o nome e o e-mail do inquilino nunca aparecem nas respostas.

## ⚙️ Configuração

| Variável | Obrigatória | Uso |
| :---- | :---- | :---- |
| `SCAZA_USUARIO` | sim | Usuário de integração da Scaza |
| `SCAZA_SENHA` | sim | Senha desse usuário |
| `SCAZA_URL` | não | Base da API. Padrão: produção. Homologação: `https://apihomologacao.scaza.com.br/integracao` |

Use um usuário dedicado à integração. A senha fica só na variável de ambiente (ou no campo sensível da extensão `.mcpb`), nunca em chat ou arquivo versionado. As variáveis comuns (`MCP_TIMEOUT_MS`, `MCP_MAX_RESPONSE_CHARS`, `MCP_TRANSPORTE`) estão no [`.env.example`](.env.example).

## 🔐 Autenticação

`POST /logar` devolve um token, enviado no header `token-auth`. O token fica só em memória e, se a Scaza responder 401 ou 403, o conector faz login de novo uma vez.

## 🧪 Desenvolvimento

```bash
npm run check
```

## Desenvolvimento

```bash
npm ci
npm run check   # typecheck, Biome, testes, markdown, build e docs/INTERFACES.md
npm run mcpb    # extensão .mcpb em dist-mcpb/
```

O núcleo `@mcp-imobiliarias/core` vem do npm (`@danielsdian/mcp-core`, versão exata no `package.json`). Contribuições: [CONTRIBUTING.md](CONTRIBUTING.md); segurança: [SECURITY.md](SECURITY.md) e [caso de segurança](ASSURANCE_CASE.md).
