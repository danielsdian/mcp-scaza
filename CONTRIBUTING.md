# Como contribuir

Obrigado pelo interesse em contribuir com o **mcp-scaza**! Correções, melhorias nas ferramentas e na documentação são bem-vindas.

## Antes de começar

- Leia o [README](README.md) e as regras em [`AGENTS.md`](AGENTS.md). Elas valem para pessoas e para assistentes de IA.
- Mudanças grandes (uma ferramenta nova, escrita, um transporte novo) começam por uma issue, para combinar a abordagem antes do trabalho.
- Mudanças no núcleo (máscara, HTTP, escrita, OAuth) são feitas no [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias), em `packages/core`, e chegam aqui pela atualização da versão do `@danielsdian/mcp-core`.
- **Nunca** use dados reais de clientes, inquilinos ou proprietários em issues, testes ou PRs. Use dados fictícios e CPFs/CNPJs de teste.

## Licença e autoria das contribuições

O projeto é distribuído sob a [GNU AGPL-3.0](LICENSE) e o mantenedor pode oferecer, em paralelo, licenças comerciais (licenciamento duplo). Por isso:

- **Sign-off (DCO) obrigatório:** cada commit precisa da linha `Signed-off-by: Seu Nome <email>` (use `git commit -s`; no editor web do GitHub ela é adicionada automaticamente). Com ela você declara, nos termos do [Developer Certificate of Origin](https://developercertificate.org/), que tem o direito de enviar o código sob a licença do projeto.
- **Assinatura de commit obrigatória:** além do sign-off, o ruleset da `main` só aceita commits com assinatura verificada (GPG, SSH ou S/MIME; veja a [documentação do GitHub](https://docs.github.com/pt/authentication/managing-commit-signature-verification/about-commit-signature-verification)). Sem ela o PR não entra, mesmo com o CI verde.
- **Como o CI confere o DCO:** o job `DCO` (`scripts/conferir-dco.sh`) exige, em todo commit do PR, um `Signed-off-by` com o e-mail do autor ou de quem commitou, e é um check obrigatório do ruleset da `main`. O merge é por squash com a mensagem montada dos commits (`COMMIT_MESSAGES`), o que preserva os sign-offs. O job `DCO (commit na main)` confere, depois de cada merge, que o commit de squash ainda tem um `Signed-off-by` de pessoa; mantenha a linha na mensagem do squash.
- **Isenções (as duas únicas):** (1) PR cujo **autor** é o `dependabot[bot]`: nenhuma pessoa assina esses commits (minor e patch entram por auto-merge quando as verificações passam; os demais o mantenedor mescla à mão); a isenção vale pelo autor do PR, nunca pelo e-mail do commit, que qualquer um pode forjar. (2) PR de release do release-please, **só** se a branch `release-please--*` for deste repositório (PR de fork não herda a isenção): o conteúdo é só versão e changelog gerados. Os commits de merge também são ignorados.
- **Assistentes de IA:** um `Signed-off-by` em nome de uma IA é recusado. O mantenedor (Daniel) autorizou, em 14/12/2026, que agentes de IA assinem em nome dele os commits que fazem neste repositório, e pode revogar a autorização quando quiser. A lista de quem autorizou está em `.github/dco-autorizados.txt` (lida da base do PR, nunca do próprio PR) e a autorização só vale em PR de branch deste repositório: um PR de fork nunca herda a assinatura. Contribuidores externos assinam com a própria identidade, sempre.
- **CLA para contribuições relevantes:** como o sign-off não autoriza relicenciar o código, contribuições além de correções pequenas podem exigir a assinatura de um acordo de licença de contribuidor (CLA), que permite ao mantenedor incluir o código também nas versões com licença comercial. O mantenedor avisa no PR quando for o caso.
<!-- REUSE-IgnoreStart -->
- Arquivos de código (`.ts`, `.sh`, `.mjs`) começam com o cabeçalho `SPDX-License-Identifier: AGPL-3.0-only`. Mantenha esse cabeçalho em arquivos novos.
<!-- REUSE-IgnoreEnd -->

## Ambiente de desenvolvimento

Requisitos: Node.js 22 ou superior.

```bash
git clone <url-do-seu-fork>
cd mcp-scaza
npm ci
npm run check
```

Os testes usam `fetch` simulado e não acessam nenhuma API. Para testar contra a API real, copie `.env.example` para `.env` (ignorado pelo Git), preencha com um usuário de integração da Scaza, de preferência em homologação e use o [MCP Inspector](https://github.com/modelcontextprotocol/inspector):

```bash
npm run build && npx @modelcontextprotocol/inspector node --env-file=.env dist/index.js
```

## Fluxo de contribuição

1. Faça um fork e crie um branch a partir de `main`.
2. Valide localmente com `npm run check` e, se mexeu no empacotamento, `npm run mcpb`.
3. Atualize a documentação no mesmo PR (README, `.env.example`, `DOCKER.md` e, se mudar uma ferramenta, `docs/INTERFACES.md` com `npm run interfaces`). O CHANGELOG não é editado à mão.
4. Faça commits assinados e com sign-off (`git commit -S -s`, veja [DCO](#licença-e-autoria-das-contribuições)).
5. Abra o PR para `main` com título no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/) e preencha o modelo.

## Avaliação TDQS das definições

O [`scripts/exportar-tools.mjs`](scripts/exportar-tools.mjs) exporta as definições das ferramentas. Depois de `npm run build`, ele é local e offline sem `--tdqs`; com `--tdqs`, roda o `tdqs lint` (local) e a nota completa no [tdqs.dev](https://tdqs.dev) com o [`mcp-tdqs`](https://github.com/glama-ai/tdqs) fixado no `package.json`. A chave vem só da variável `TDQS_API_KEY`. A conta tem 30 avaliações por dia, divididas com os outros repositórios da família.

```bash
export TDQS_API_KEY=...   # chave do tdqs.dev (nunca passe na linha de comando)
node scripts/exportar-tools.mjs scaza --tdqs                 # as 5 ferramentas
node scripts/exportar-tools.mjs scaza --tdqs --com-escrita
node scripts/exportar-tools.mjs scaza --tdqs --tdqs-comparar=.tdqs/scaza-read-only-<data>.json
```

A Scaza não tem escrita: `--com-escrita` exporta as mesmas ferramentas. Os resultados ficam em `.tdqs/` (fora do git): o JSON com o recorte nos metadados (modo `read-only` ou `com-escrita`, total de ferramentas, data e versão do `mcp-tdqs`), as definições avaliadas e um resumo em Markdown. A comparação só aceita um arquivo do mesmo recorte.

No GitHub, o workflow [`tdqs.yml`](.github/workflows/tdqs.yml) usa o secret `TDQS_API_KEY`: roda no push na `main` quando as definições mudam, ou sob demanda, e publica o resumo na execução e os arquivos como artifact. Sem o secret, a avaliação é pulada com um aviso.

```bash
gh workflow run tdqs.yml
gh run watch
```

## Versões e releases

A versão segue o [SemVer](https://semver.org/lang/pt-BR/) e é calculada pelo [release-please](https://github.com/googleapis/release-please) a partir dos títulos dos PRs (merge por squash): `feat` sobe a versão menor; `fix` e `deps` sobem a de correção; `docs`, `ci`, `chore`, `test` e `refactor` não geram release. O merge do PR de release cria a tag `vX.Y.Z`, a release no GitHub (extensão `.mcpb`, SBOM, VEX e proveniência SLSA) e a imagem com as tags `X.Y.Z`, `X.Y`, `X` e `latest`.

As versões anteriores à cisão estão no [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias), com as tags `scaza-vX.Y.Z`, os atestados e o histórico assinado originais ([ADR 0006](docs/adr/0006-cisao-do-monorepo.md)).

## Política de testes (obrigatória)

- **Toda funcionalidade nova** vem com testes no mesmo PR; toda ferramenta confere a URL chamada, os parâmetros, o header de autenticação e o formato da resposta.
- **Toda correção de bug** vem com um teste que falha sem a correção.
- O CI roda typecheck, testes, cobertura (mínimo de 90% das instruções e 80% dos ramos), a formatação do Biome, build, REUSE, DCO, o empacotamento `.mcpb` e o build repetível, e bloqueia o merge se algo falhar. As regras de lint do Biome e o markdownlint são conferidos pelo Codacy, também obrigatório.

## Revisão

O mantenedor é o dono de todo o código (veja [`CODEOWNERS`](.github/CODEOWNERS) e [GOVERNANCE.md](GOVERNANCE.md)), e o ruleset da `main` não exige aprovação. Como o PR entra depende de quem o abriu:

- **Contribuidores externos:** o mantenedor revisa e faz o merge.
- **Conta do mantenedor (inclusive PRs abertos nela por agentes):** o [`auto-merge.yml`](.github/workflows/auto-merge.yml) liga o auto-merge (squash), e o PR entra quando as verificações obrigatórias passam. Rascunhos ficam de fora até serem marcados como prontos.
- **Dependabot:** o [`dependabot-auto-merge.yml`](.github/workflows/dependabot-auto-merge.yml) liga o auto-merge só em atualizações minor e patch; major, e atualizações sem versão (só o digest de uma imagem), o mantenedor revisa e mescla.
- **PRs de release:** o mantenedor faz o merge à mão.

O [CodeRabbit](https://coderabbit.ai), configurado em [`.coderabbit.yaml`](.coderabbit.yaml), também revisa os PRs. Ela é estrita: o CodeRabbit pede mudanças enquanto houver achado ou verificação de pré-merge reprovada e aprova quando tudo está resolvido; a aprovação não faz merge nem substitui o CI, e as conversas que ele abre precisam ser resolvidas como as demais. Ele não revisa sozinho repositórios com menos de 10 estrelas: nesse caso, peça com um comentário `@coderabbitai review`.

O ruleset também exige o branch em dia com a `main` e as conversas do PR resolvidas. Um PR está pronto quando o CI está verde, a mudança é segura (leitura só por GET, escrita só com rotas fixas, prévia, confirmação e auditoria, máscara intacta, sem segredos; veja o [caso de segurança](ASSURANCE_CASE.md)), traz testes e documentação e trata de um assunto só.

## Dependências

- Prefira o que o núcleo e o SDK MCP já oferecem. Toda dependência nova precisa de justificativa no PR e licença compatível com a AGPL-3.0.
- O Dependabot propõe atualizações semanais de npm (inclusive do núcleo), GitHub Actions e da imagem Docker; o `dependency-review.yml` bloqueia dependência nova com vulnerabilidade moderada ou maior.

## Governança e mantenedores

O projeto tem um **mantenedor único**, [@danielsdian](https://github.com/danielsdian), que decide a direção, revisa as contribuições de fora, faz o merge delas e dos PRs de release, trata os relatos de segurança e é, no dia a dia, o único com acesso a recursos sensíveis (administração do repositório, secrets, relatos privados e publicação no GHCR). Uma pessoa de confiança tem um arranjo de continuidade para o caso de o mantenedor ficar indisponível; ela não revisa PRs. Contribuidores enviam issues e PRs; assistentes de IA trabalham sob direção humana e nunca fazem merge. Papéis, decisões e continuidade: [GOVERNANCE.md](GOVERNANCE.md).

## Reportar bugs e sugerir melhorias

- **Bugs:** abra uma issue com o modelo [Relatar bug](https://github.com/danielsdian/mcp-scaza/issues/new?template=bug_report.yml). Inclua a versão, a ferramenta e a mensagem de erro, **sem tokens nem dados pessoais**.
- **Ideias e novas ferramentas:** use o modelo [Sugerir melhoria](https://github.com/danielsdian/mcp-scaza/issues/new?template=feature_request.yml).
- **Falhas de segurança:** não abra issue pública; siga a [Política de Segurança](SECURITY.md).

## Código de conduta

Este projeto segue o [Código de Conduta](CODE_OF_CONDUCT.md). Ao participar, você concorda em mantê-lo.
