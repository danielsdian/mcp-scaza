# Caso de Segurança

Este documento explica por que o conector do Scaza é seguro para o uso a que se destina: dar ao Claude acesso de **leitura** às contas, débitos e inconsistências dos imóveis monitorados pela Scaza, sem expor credenciais nem dados pessoais além do necessário.

As garantias de HTTP, máscara, escrita e OAuth vêm do núcleo `@danielsdian/mcp-core`, cujo caso de segurança está no [monorepo](https://github.com/danielsdian/mcp-superlogica-imobiliarias/blob/main/ASSURANCE_CASE.md), assim como o das releases anteriores à cisão ([ADR 0006](docs/adr/0006-cisao-do-monorepo.md)).

## Argumentos de segurança

1. **Não há como escrever.** O conector não tem módulo de escrita. Leituras por `GET` passam pelo `getJson()` do núcleo; pela [ADR 0005](docs/adr/0005-scaza-post-de-leitura-em-rotas-fixas.md), login, débitos e inconsistências só existem por `POST`, e o cliente aceita só essas três rotas fixas, sem redirecionamento, sem PUT, PATCH nem DELETE; `scaza.test.ts` e `test/repositorio.test.ts` verificam isso.
2. **Não há como escolher a rota.** As rotas são fixas no código; identificadores que entram no caminho são validados por expressão regular e o resto vai na query string ou no corpo, codificado.
3. **Dados sensíveis são mascarados antes de sair.** `maskSensitive()` age por nome de campo (CPF, CNPJ, RG, agência, conta, PIX, linha digitável, senha, token) e por conteúdo (CPF/CNPJ em texto livre, com dígito verificador para não esconder telefones). Teste: `mask.test.ts`.
4. **Tokens não vazam.** Mensagens de erro incluem só o status e um trecho do corpo da resposta, nunca os headers enviados. Teste: `client.test.ts` confere que o token não aparece no erro.
5. **Nada é armazenado.** Não há banco, cache em disco nem log de respostas. O único estado em memória é o token do login da Scaza, refeito uma vez em 401/403. Os logins dos portais (`login1` a `login4`) nunca são copiados e a máscara os esconde.
6. **Entradas limitadas.** Todos os argumentos têm esquema zod com tipos e limites (tamanho de texto, `perPage` máximo, formatos de data), e respostas grandes são truncadas (o texto e, nas ferramentas com `outputSchema`, o `structuredContent`, cortado nos mesmos registros).
7. **Menor privilégio nas credenciais.** A documentação orienta um usuário da Scaza dedicado à integração.
8. **Isolamento entre sistemas.** O conector roda em processo (ou container) próprio e recebe só as próprias credenciais; desde a cisão, também vive em repositório próprio, sem código de outros conectores.
9. **Cadeia de suprimentos.** Poucas dependências de produção (`@modelcontextprotocol/server`, `zod` e `jose`), lockfile versionado, GitHub Actions fixadas por SHA, Dependabot semanal e imagem Docker com usuário sem privilégios.

## Conformidade SLSA Build Level 3

Os workflows [release.yml](.github/workflows/release.yml) e [docker.yml](.github/workflows/docker.yml) separam quem compila de quem assina. Os jobs de build rodam em runners GitHub efêmeros, com checkout sem persistência de credenciais e só `contents: read` (mais `packages: write` e `security-events: write` no build das imagens): sem `id-token: write` nem `attestations: write`, não conseguem emitir nem alterar proveniência. Eles entregam apenas os arquivos e os hashes; a proveniência SLSA v1 vem dos geradores oficiais e isolados do [slsa-github-generator](https://github.com/slsa-framework/slsa-github-generator), workflows reutilizáveis cuja identidade (workflow e tag) fica no certificado Sigstore:

| Artefato | Gerador | Proveniência |
| :---- | :---- | :---- |
| `.mcpb`, SBOMs, `openvex.json`, `SHA256SUMS.txt` e binários da ponte | `generator_generic_slsa3` | `<tag>.intoto.jsonl` na release |
| Imagens Docker | `generator_container_slsa3` | No registro, ligada ao digest |

Antes de anexar à release, o job `anexar-scaza` confere que os arquivos são exatamente os que o gerador assinou (`sha256sum -c` dos sujeitos) e só então emite, também fora do build, o atestado do GitHub (`actions/attest-build-provenance`, pacote em `<tag>.sigstore.json`). O build confere que a tag da release aponta para o commit do evento, que é o que a proveniência descreve. Os geradores são referenciados por tag (`@vX.Y.Z`), não por SHA, porque eles conferem a própria ref para emitir a identidade do builder; é a exceção que o OpenSSF Scorecard (Pinned-Dependencies) aceita. As demais Actions continuam fixadas por SHA completo.

Os artefatos não são mutáveis após a publicação da release; podem ser conferidos com:

```bash
slsa-verifier verify-artifact scaza-<versão>.mcpb \
  --provenance-path v<versão>.intoto.jsonl \
  --source-uri github.com/danielsdian/mcp-scaza --source-branch main
gh attestation verify scaza-<versão>.mcpb \
  --repo danielsdian/mcp-scaza \
  --signer-workflow danielsdian/mcp-scaza/.github/workflows/release.yml
```

As propriedades do nível 3 (build isolado e proveniência não adulterável pelo build) dependem ainda da integridade do GitHub Actions e do Sigstore, das regras de branch e da revisão humana da publicação. `test/repositorio.test.ts` confere que nenhum job de build recebe permissão de assinatura.

## Cadeia de suprimentos

O conector usa como dependências de produção o núcleo `@danielsdian/mcp-core` (versão exata, publicada com proveniência do npm pelo [mcp-superlogica-imobiliarias](https://github.com/danielsdian/mcp-superlogica-imobiliarias)), `@modelcontextprotocol/server` e `zod`. Lockfiles são versionados e conferidos pelo CI; GitHub Actions são fixadas por SHA; o Dependabot atualiza npm, Actions e Docker. A política [socket.yml](socket.yml) ignora apenas `dist`, `dist-mcpb`, `.venv` e `coverage`, concentrando a análise no código de dependência real.

## Riscos conhecidos

- **Nomes, endereços, telefones, e-mails e valores continuam visíveis**, porque são necessários para o trabalho. Quem implanta decide se isso é adequado ao seu caso.
- **O modelo vê o que as ferramentas devolvem.** Respostas podem conter texto escrito por terceiros (observações, descrições de leads). O servidor não executa nada com base nisso, mas o cliente (Claude) deve continuar pedindo confirmação ao usuário para ações em outras ferramentas.
- **No servidor remoto**, a segurança depende da camada na frente (TLS, autenticação). O OAuth 2.1 do núcleo (`MCP_OAUTH_EMISSOR`) exige JWT de chave assimétrica do provedor, com emissor, audiência e validade conferidos, e usuário na lista `MCP_OAUTH_USUARIOS`; os testes do núcleo cobrem token ausente, vencido, de outro emissor, para outra URL, adulterado, HS256 e usuário fora da lista. Cada usuário tem um limite de chamadas por minuto (`MCP_LIMITE_POR_MINUTO`). Sem OAuth, o segredo no caminho da URL é uma proteção mínima (veja [DOCKER.md](DOCKER.md)).

## Revisões

Registro da revisão humana de segurança: cada linha abaixo é revisada e aprovada pelo mantenedor ([@danielsdian](https://github.com/danielsdian)) no PR que a acrescenta; o PR aprovado é o registro. As revisões anteriores estão no caso de segurança do monorepo.

| Data | Escopo | Resultado |
| :---- | :---- | :---- |
| 2026-12-22 | Cisão: repositório próprio a partir da versão 1.0.3 do monorepo ([ADR 0006](docs/adr/0006-cisao-do-monorepo.md)) | Código e garantias inalterados; núcleo passa a vir do npm em versão exata; histórico convertido para SHA-1 sem as assinaturas antigas (as originais seguem verificáveis no monorepo); workflows, regras de arquitetura e documentação trazidos para o repositório |
