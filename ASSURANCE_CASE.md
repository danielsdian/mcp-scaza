# Caso de Segurança

Este documento explica por que o conector do Scaza é seguro para o uso a que se destina: dar ao Claude acesso de **leitura** às contas, débitos e inconsistências dos imóveis monitorados pela Scaza, sem expor credenciais nem dados pessoais além do necessário.

As garantias de HTTP, máscara, escrita e OAuth vêm do núcleo `@danielsdian/mcp-core`, cujo caso de segurança está no [monorepo](https://github.com/danielsdian/mcp-superlogica-imobiliarias/blob/main/ASSURANCE_CASE.md), assim como o das releases anteriores à cisão ([ADR 0006](docs/adr/0006-cisao-do-monorepo.md)).

## Modelo de ameaças

| Ativo | Ameaça | Exemplo |
| :---- | :---- | :---- |
| Dados da Scaza | Alteração indevida | Um prompt malicioso numa descrição de conta induz o modelo a tentar mudar um cadastro |
| Dados pessoais (CPF, CNPJ, conta bancária) | Exposição desnecessária ao modelo | Uma lista de débitos traz o documento de todos os proprietários |
| Usuário e senha da Scaza e token da sessão | Vazamento | Um erro da API ecoa os headers ou o corpo do login numa mensagem de erro |
| Logins dos portais das concessionárias (`login1` a `login4`) | Exposição ao modelo | Uma consulta de cadastro devolve as credenciais guardadas na Scaza |
| Servidor | Uso como proxy para outros hosts | Um argumento com `../` ou uma URL redireciona a chamada |
| Servidor remoto | Acesso por terceiros | Alguém descobre a URL do conector ou forja um token e consulta os débitos |

## Fronteiras de confiança

```mermaid
flowchart LR
  C["Cliente/LLM Claude"]
  O["Provedor OAuth/JWKS"]
  M["Conector MCP"]
  S["API da Scaza"]
  C -->|"1 argumentos Zod; stdio ou HTTPS"| M
  C -. "2 autenticação Bearer/OIDC" .-> O
  M -->|"GET e três POST de leitura em rotas fixas"| S
  M -->|"Mascaramento LGPD"| C
```

| Ator ou peça | Confiança | O que pode fazer |
| :---- | :---- | :---- |
| Claude (cliente MCP) | Externo | Chama as ferramentas; descrições e observações das contas são texto livre de terceiros e tratadas como dado |
| Conector MCP | Confiável | Só lê, por rotas fixas; guarda o token da Scaza só em memória e mascara antes de responder |
| API da Scaza | Externo | Responde com as contas, débitos e inconsistências do usuário de integração |
| Provedor OAuth e proxy | Infraestrutura de quem implanta | TLS, OAuth 2.1 e limite de chamadas no servidor remoto |

Tudo o que vem do modelo e das respostas da API é tratado como dado, nunca como instrução ou rota.

## Superfície de ataque

| Entrada | Origem | Controle |
| :---- | :---- | :---- |
| Argumentos das ferramentas MCP | Modelo (stdio ou `POST /mcp`) | Esquemas zod com tipos e limites; identificadores validados por expressão regular antes de entrar no caminho |
| Respostas da API da Scaza | Scaza (texto livre de terceiros) | Tratadas como dado; mascaradas antes de sair (inclusive `login1` a `login4`); truncadas por `MCP_MAX_RESPONSE_CHARS` |
| `POST /mcp`, `GET /healthz` e metadados OAuth (RFC 9728) | Rede, no servidor remoto | Rotas fixas do núcleo (o resto é `404`); com OAuth, JWT assimétrico conferido (emissor, audiência, validade, lista de usuários); sem OAuth, segredo no caminho aplicado pelo proxy; limite por usuário (`MCP_LIMITE_POR_MINUTO`, `429`) |
| Variáveis de ambiente (`SCAZA_USUARIO`, `SCAZA_SENHA`, `SCAZA_URL`) | Quem implanta | Credenciais só por ambiente; `SCAZA_URL` exige HTTPS; `.env` fora do Git |

## Contramedidas

| Ameaça | Contramedida | Onde se verifica |
| :---- | :---- | :---- |
| Alteração indevida | Sem módulo de escrita; `POST` só nas três rotas fixas de leitura e login ([ADR 0005](docs/adr/0005-scaza-post-de-leitura-em-rotas-fixas.md)); sem PUT, PATCH nem DELETE | `scaza.test.ts`, `test/repositorio.test.ts` |
| Exposição de dados pessoais e dos logins dos portais | `maskSensitive()` do núcleo; projeções só com campos fixos, sem `login1` a `login4` | `mask.test.ts` (núcleo), `propriedades.test.ts` |
| Vazamento de credenciais e do token | Erros só com status e trecho do corpo, nunca headers; token só em memória, renovado uma vez em 401/403 | `client.test.ts` (núcleo), `scaza.test.ts` |
| Uso como proxy | Rotas fixas; identificadores validados; sem redirecionamento; sem ferramenta que receba URL | `scaza.test.ts`, `test/repositorio.test.ts` |
| Acesso por terceiros ao servidor remoto | OAuth 2.1 com JWT assimétrico (ou segredo no caminho via proxy), TLS no proxy, limite por usuário | Testes de OAuth e HTTP do núcleo; [DOCKER.md](DOCKER.md) |

## Argumentos de segurança

1. **Não há como escrever.** O conector não tem módulo de escrita. Leituras por `GET` passam pelo `getJson()` do núcleo; pela [ADR 0005](docs/adr/0005-scaza-post-de-leitura-em-rotas-fixas.md), login, débitos e inconsistências só existem por `POST`, e o cliente aceita só essas três rotas fixas, sem redirecionamento, sem PUT, PATCH nem DELETE; `scaza.test.ts` e `test/repositorio.test.ts` verificam isso.
2. **Não há como escolher a rota.** As rotas são fixas no código; identificadores que entram no caminho são validados por expressão regular e o resto vai na query string ou no corpo, codificado.
3. **Dados sensíveis são mascarados antes de sair.** `maskSensitive()` age por nome de campo (CPF, CNPJ, RG, agência, conta, PIX, linha digitável, senha, token) e por conteúdo (CPF/CNPJ em texto livre, com dígito verificador para não esconder telefones). Teste: `mask.test.ts`.
4. **Tokens não vazam.** Mensagens de erro incluem só o status e um trecho do corpo da resposta, nunca os headers enviados. Teste: `client.test.ts` confere que o token não aparece no erro.
5. **Nada é armazenado.** Não há banco, cache em disco nem log de respostas. O único estado em memória é o token do login da Scaza, refeito uma vez em 401/403. Os logins dos portais (`login1` a `login4`) nunca são copiados e a máscara os esconde.
6. **Entradas limitadas.** Todos os argumentos têm esquema zod com tipos e limites (tamanho de texto, número máximo de itens, formatos de data), e respostas grandes são truncadas (o texto e, nas ferramentas com `outputSchema`, o `structuredContent`, cortado nos mesmos registros).
7. **Menor privilégio nas credenciais.** A documentação orienta um usuário da Scaza dedicado à integração.
8. **Isolamento entre sistemas.** O conector roda em processo (ou container) próprio e recebe só as próprias credenciais; desde a cisão, também vive em repositório próprio, sem código de outros conectores.
9. **Cadeia de suprimentos.** Poucas dependências de produção (`@danielsdian/mcp-core`, `@modelcontextprotocol/server` e `zod`), lockfile versionado, GitHub Actions fixadas por SHA, Dependabot semanal e imagem Docker com usuário sem privilégios.

## Conformidade SLSA Build Level 3

Quem compila não assina, e build e assinatura acontecem em workflows reutilizáveis do próprio repositório ([release.yml](.github/workflows/release.yml), [release-mcpb.yml](.github/workflows/release-mcpb.yml) e [docker.yml](.github/workflows/docker.yml)). A identidade do workflow reutilizável fica no certificado Sigstore:

| Artefato | Workflow que compila e atesta | Proveniência |
| :---- | :---- | :---- |
| `.mcpb`, SBOMs, `openvex.json`, `SHA256SUMS.txt` | `release-mcpb.yml` | `<tag>.intoto.jsonl` na release |
| Imagens Docker | `docker.yml` | No registro, ligada ao digest |

Os jobs de build rodam em runners GitHub efêmeros, com checkout sem persistência de credenciais e só `contents: read` (mais `packages: write` e `security-events: write` no build das imagens): sem `id-token: write` nem `attestations: write`, não conseguem emitir nem alterar proveniência. Os pacotes da release e as imagens publicadas saem de build sem cache. Outro job do mesmo workflow reutilizável, que não executa código do projeto, assina a proveniência SLSA v1 com `actions/attest-build-provenance` (Sigstore, chave efêmera). Antes de anexar à release, o job `anexar-*` confere os hashes e a proveniência com `gh attestation verify --signer-workflow`. O build confere que a tag da release aponta para o commit do evento, que é o que a proveniência descreve. Todas as Actions são fixadas por SHA completo.

As releases e imagens anteriores a essa forma de assinar têm proveniência do [slsa-github-generator](https://github.com/slsa-framework/slsa-github-generator), projeto que deixou de receber manutenção em 2026; elas continuam verificáveis com o [slsa-verifier](https://github.com/slsa-framework/slsa-verifier).

Os artefatos publicados podem ser conferidos com:

```bash
gh attestation verify scaza-<versão>.mcpb \
  --repo danielsdian/mcp-scaza \
  --signer-workflow danielsdian/mcp-scaza/.github/workflows/release-mcpb.yml
```

As propriedades do nível 3 (build isolado e proveniência não adulterável pelo build) dependem ainda da integridade do GitHub Actions e do Sigstore, das regras de branch e da revisão humana da publicação. `test/repositorio.test.ts` confere que nenhum job de build recebe permissão de assinatura.

## Cadeia de suprimentos

O conector usa como dependências de produção o núcleo `@danielsdian/mcp-core` (versão exata, publicada com proveniência do npm pelo [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias)), `@modelcontextprotocol/server` e `zod`. Lockfiles são versionados e conferidos pelo CI; GitHub Actions são fixadas por SHA; o Dependabot atualiza npm, Actions e Docker. A política [socket.yml](socket.yml) ignora apenas `dist`, `dist-mcpb`, `.venv` e `coverage`, concentrando a análise no código de dependência real.

## Riscos conhecidos

- **Nomes, endereços, telefones, e-mails e valores continuam visíveis**, porque são necessários para o trabalho. Quem implanta decide se isso é adequado ao seu caso.
- **O modelo vê o que as ferramentas devolvem.** Respostas podem conter texto escrito por terceiros (observações e descrições das contas). O servidor não executa nada com base nisso, mas o cliente (Claude) deve continuar pedindo confirmação ao usuário para ações em outras ferramentas.
- **No servidor remoto**, a segurança depende da camada na frente (TLS, autenticação). O OAuth 2.1 do núcleo (`MCP_OAUTH_EMISSOR`) exige JWT de chave assimétrica do provedor, com emissor, audiência e validade conferidos, e usuário na lista `MCP_OAUTH_USUARIOS` (o e-mail só vale com `email_verified: true`); os testes do núcleo cobrem token ausente, vencido, de outro emissor, para outra URL, adulterado, HS256 e usuário fora da lista. Cada usuário tem um limite de chamadas por minuto (`MCP_LIMITE_POR_MINUTO`). Sem OAuth, o segredo no caminho da URL é uma proteção mínima (veja [DOCKER.md](DOCKER.md)).

## Revisões

Registro da revisão humana de segurança: cada linha abaixo é revisada e aprovada pelo mantenedor ([@danielsdian](https://github.com/danielsdian)) no PR que a acrescenta; o PR aprovado é o registro. As revisões anteriores estão no caso de segurança do monorepo.

| Data | Escopo | Resultado |
| :---- | :---- | :---- |
| 2026-12-22 | Cisão: repositório próprio a partir da versão 1.0.3 do monorepo ([ADR 0006](docs/adr/0006-cisao-do-monorepo.md)) | Código e garantias inalterados; núcleo passa a vir do npm em versão exata; histórico convertido para SHA-1 sem as assinaturas antigas (as originais seguem verificáveis no monorepo); workflows, regras de arquitetura e documentação trazidos para o repositório |
| 2026-12-23 | SBOM das releases: o `npm sbom --omit dev` deixava de fora `zod`, `jose` e `@modelcontextprotocol/core` | `scripts/gerar-sbom.mjs` gera o SBOM completo, filtra pela árvore de produção do `npm ls` e falha se faltar pacote; coberto por `scripts/test/sbom.test.mjs`. Releases já publicadas não mudam |
| 2026-12-24 | Validações automáticas: zizmor no CI e Trivy semanal nas imagens publicadas | zizmor roda no job de estilo (obrigatório); `trivy.yml` varre `:latest` e `:nightly`, amd64 e arm64, pelo digest. Pendente: restringir o token da App do release-please |
| 2026-12-27 | SLSA Build Level 3 com atestados do GitHub em workflows reutilizáveis, no lugar do `slsa-github-generator` (sem manutenção) | Seção [SLSA](#conformidade-slsa-build-level-3): build e atestado em `release-mcpb.yml` e `docker.yml`; todas as Actions por SHA; publicação sem cache de build. A conferir na primeira release após o merge |
| 2026-12-27 | Núcleo 0.13.0: e-mail não verificado na lista OAuth e máscara enfraquecida por campo filho de um segredo (achados do CodeRabbit Deep Scan) | E-mail só identifica com `email_verified: true` e entrada com `@` não casa pelo `sub`; campo dentro de segredo é sempre oculto. Testes de regressão no núcleo |
| 2026-12-30 | Regras de lint do Biome e markdownlint passam do CI para o Codacy | Formatação e zizmor continuam no job de estilo; o check `Codacy Static Code Analysis` passa a ser obrigatório. Risco aceito: o Codacy não permite fixar a versão das ferramentas |
