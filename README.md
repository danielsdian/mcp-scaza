# 🧾 Conector MCP: Scaza

<img src="docs/assets/icon.svg" alt="" width="96" align="right">

[![CI](https://github.com/danielsdian/mcp-scaza/actions/workflows/ci.yml/badge.svg)](https://github.com/danielsdian/mcp-scaza/actions/workflows/ci.yml)
[![CodeQL](https://github.com/danielsdian/mcp-scaza/actions/workflows/codeql.yml/badge.svg)](https://github.com/danielsdian/mcp-scaza/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/danielsdian/mcp-scaza/badge)](https://scorecard.dev/viewer/?uri=github.com/danielsdian/mcp-scaza)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/18577/badge)](https://www.bestpractices.dev/projects/18577)
[![OpenSSF Baseline](https://www.bestpractices.dev/projects/18577/baseline)](https://www.bestpractices.dev/projects/18577/baseline-3)
[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=danielsdian_mcp-scaza&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=danielsdian_mcp-scaza)
[![CodeFactor](https://www.codefactor.io/repository/github/danielsdian/mcp-scaza/badge)](https://www.codefactor.io/repository/github/danielsdian/mcp-scaza)
[![Codacy](https://app.codacy.com/project/badge/Grade/fdee9c3fdbd84f03ba67eaf1ce712723)](https://app.codacy.com/gh/danielsdian/mcp-scaza/dashboard)
[![CodeRabbit](https://img.shields.io/coderabbit/prs/github/danielsdian/mcp-scaza?label=CodeRabbit+Reviews)](https://coderabbit.ai)
[![Glama](https://glama.ai/mcp/servers/danielsdian/mcp-scaza/badges/score.svg)](https://glama.ai/mcp/servers/danielsdian/mcp-scaza)
[![SLSA 3](https://slsa.dev/images/gh-badge-level3.svg)](https://slsa.dev)
[![Release](https://img.shields.io/github/v/release/danielsdian/mcp-scaza?label=release&color=blue)](https://github.com/danielsdian/mcp-scaza/releases)
[![Licença: AGPL-3.0](https://img.shields.io/badge/licen%C3%A7a-AGPL--3.0-blue)](LICENSE)

> Até a versão 1.0.3, este conector fazia parte do [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias). Veja a [ADR 0006](docs/adr/0006-cisao-do-monorepo.md).

Servidor MCP **somente leitura** para a API de integração da [Scaza](https://www.scaza.com.br), que monitora as contas dos imóveis (água, energia, IPTU, condomínio). O Claude consulta débitos em aberto e as contas que a Scaza não consegue ler.

> **Família de conectores:** [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias) (ERP Superlógica e núcleo `@danielsdian/mcp-core`) · [mcp-whatsapp](https://github.com/danielsdian/mcp-whatsapp) · [mcp-google-contatos](https://github.com/danielsdian/mcp-google-contatos) · [mcp-scaza](https://github.com/danielsdian/mcp-scaza). Com vários ligados, o próprio Claude cruza os dados entre eles.

## 🌎 Overview (English)

**mcp-scaza** is a security-first, **read-only** [Model Context Protocol](https://modelcontextprotocol.io) server for the [Scaza](https://www.scaza.com.br) integration API, which monitors the utility bills of rental properties (water, power, property tax, condo fees). Claude checks open debts and the bills Scaza cannot read. Portal logins and the tenant's name and e-mail never appear in responses, the session token stays in memory only, responses are masked for LGPD before reaching the model, and releases ship [SLSA Level 3](ASSURANCE_CASE.md#conformidade-slsa-build-level-3) provenance, SBOMs and reproducible `.mcpb` builds.

**Quick start:** download `scaza-<version>.mcpb` from [Releases](https://github.com/danielsdian/mcp-scaza/releases) and open it in Claude Desktop ([details](#-claude-desktop)), or build from source (Node.js 22+):

```bash
git clone https://github.com/danielsdian/mcp-scaza.git && cd mcp-scaza
npm ci && npm run check
```

**Get help and contribute:** report bugs or ideas in [Issues](https://github.com/danielsdian/mcp-scaza/issues), send changes via pull request ([CONTRIBUTING.md](CONTRIBUTING.md)), and report vulnerabilities privately ([SECURITY.md](SECURITY.md)). Issues and pull requests are welcome in **Portuguese or English**. Full interface reference: [docs/INTERFACES.md](docs/INTERFACES.md).

**Links rápidos:** [Instalação passo a passo](docs/INSTALACAO.md) · [Ferramentas](#-ferramentas) · [Configuração](#️-configuração) · [Claude Desktop](#-claude-desktop) · [Servidor remoto](#-servidor-remoto) · [Segurança](#-segurança-e-lgpd) · [Caso de segurança](ASSURANCE_CASE.md) · [Desenvolvimento](#-desenvolvimento) · [Contribuir](#-comunidade-segurança-e-contribuição)

---

## 🧰 Ferramentas

| Ferramenta | O que devolve |
| :---- | :---- |
| `listar_imoveis_scaza` | Imóveis com id, `idIntegracao` e descrição, com busca por trecho e paginação |
| `consultar_situacao_imovel_scaza` | Um imóvel: contas, débitos com total e inconsistências |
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

Use um usuário dedicado à integração. A senha fica só na variável de ambiente (ou no campo sensível da extensão `.mcpb`), nunca em chat ou arquivo versionado. As variáveis comuns (`MCP_TIMEOUT_MS`, `MCP_MAX_RESPONSE_CHARS`, `MCP_TRANSPORTE`, `MCP_NOME`) estão no [`.env.example`](.env.example).

## 🔐 Autenticação

`POST /logar` devolve um token, enviado no header `token-auth`. O token fica só em memória e, se a Scaza responder 401 ou 403, o conector faz login de novo uma vez.

## 💻 Claude Desktop

Mais simples: instale a extensão `scaza-<versão>.mcpb` das [releases](https://github.com/danielsdian/mcp-scaza/releases) (dois cliques) e preencha o usuário e a senha de integração. A senha fica no cofre do sistema operacional. Ou configure à mão, depois de `npm ci && npm run build`:

```json
{
  "mcpServers": {
    "scaza": {
      "command": "node",
      "args": ["C:\\Users\\voce\\mcp-scaza\\dist\\index.js"],
      "env": {
        "SCAZA_USUARIO": "...",
        "SCAZA_SENHA": "..."
      }
    }
  }
}
```

## 🌐 Servidor remoto

Imagem pronta, para amd64 e arm64: `ghcr.io/danielsdian/mcp-scaza` (`:nightly` a cada merge; `:latest` e versões fixas, como `2.0.0`). Exemplo de `compose.yaml`, OAuth 2.1 e regras de exposição em [DOCKER.md](DOCKER.md).

**Verificar a imagem:** as imagens versionadas têm atestado de proveniência Sigstore. Confira com `gh attestation verify oci://ghcr.io/danielsdian/mcp-scaza:<versão> --repo danielsdian/mcp-scaza --signer-workflow danielsdian/mcp-scaza/.github/workflows/docker.yml` ([detalhes](DOCKER.md#verificar-releases-e-imagens)).

## 🔒 Segurança e LGPD

Somente leitura. O conector chama só rotas fixas no código: o login e as consultas por `GET`, mais as duas consultas que a Scaza só oferece por `POST` com filtros no corpo ([ADR 0005](docs/adr/0005-scaza-post-de-leitura-em-rotas-fixas.md)). O token fica só em memória, os logins dos portais e o nome e o e-mail do inquilino são removidos, e toda resposta passa pela máscara LGPD do núcleo compartilhado ([`@danielsdian/mcp-core`](https://github.com/danielsdian/mcp-superlogica-imobiliarias/tree/main/packages/core)) antes de chegar ao Claude. Veja o [caso de segurança](ASSURANCE_CASE.md) e a [política de segurança](SECURITY.md).

---

## 🩺 Solução de problemas

- **O conector não aparece no Claude Desktop:** na extensão `.mcpb`, veja **Configurações > Extensões** (campos obrigatórios e o log da extensão). Na configuração manual, confira o caminho em `args` e reinicie o app. Logs: `%APPDATA%\Claude\logs\mcp-server-<nome>.log` (Windows) ou `~/Library/Logs/Claude/mcp-server-<nome>.log` (macOS).
- **"Erro de configuração: faltam as variáveis…":** faltou `SCAZA_USUARIO` ou `SCAZA_SENHA` no bloco `env`.
- **HTTP 401 ou 403 que não passa:** o conector já refaz o login uma vez; se o erro continuar, confira o usuário e a senha de integração com a Scaza.
- **"Resposta truncada":** peça ao Claude para filtrar mais (imóvel, tipo de conta, vencimento) ou paginar; o limite é `MCP_MAX_RESPONSE_CHARS`.
- **Container `unhealthy` no `docker compose ps`:** o `HEALTHCHECK` da imagem falhou; o que ele confere está em [DOCKER.md](DOCKER.md#operação).

---

## 🔧 Desenvolvimento

```bash
npm ci
npm run check   # typecheck, Biome, testes, markdown, build e docs/INTERFACES.md
npm run mcpb    # extensão .mcpb em dist-mcpb/
```

O núcleo `@mcp-imobiliarias/core` vem do npm (`@danielsdian/mcp-core`, versão exata no `package.json`); mudanças nele são feitas no [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias). Regras para assistentes de IA ficam em [`AGENTS.md`](AGENTS.md).

---

## 🤝 Comunidade, segurança e contribuição

[![Good First Issues](https://img.shields.io/github/issues/danielsdian/mcp-scaza/good%20first%20issue?label=good%20first%20issues&color=2E7D32)](https://github.com/danielsdian/mcp-scaza/labels/good%20first%20issue)

O projeto tem um único mantenedor e procura mais gente. Para começar, escolha uma das issues marcadas [`good first issue`](https://github.com/danielsdian/mcp-scaza/labels/good%20first%20issue), leia o [guia de contribuição](CONTRIBUTING.md) (inclusive o sign-off DCO em todo commit) e abra o PR; o CI confere o resto.

- **Dúvidas e suporte:** veja [SUPPORT.md](.github/SUPPORT.md).
- **Contribuir:** leia o [guia de contribuição](CONTRIBUTING.md) e o [código de conduta](CODE_OF_CONDUCT.md).
- **Segurança:** reporte vulnerabilidades em particular, conforme a [política de segurança](SECURITY.md).
- **Governança:** [GOVERNANCE.md](GOVERNANCE.md). Planos para os próximos 12 meses em [ROADMAP.md](ROADMAP.md); mudanças em [CHANGELOG.md](CHANGELOG.md).
- **Licença:** [GNU AGPL-3.0](LICENSE) (`AGPL-3.0-only`). Você pode usar, estudar, modificar e redistribuir o código, inclusive comercialmente, desde que mantenha a mesma licença e publique o código-fonte das suas modificações, **também quando oferecer o software pela rede** (por exemplo, como serviço). Para usar sem essas obrigações, por exemplo num produto fechado, fale com o mantenedor sobre uma licença comercial.

Este projeto é independente e não tem vínculo com a Scaza ou a Anthropic. Os nomes são usados só para identificar os sistemas com que ele se integra.
<!-- release: imutavel -->
