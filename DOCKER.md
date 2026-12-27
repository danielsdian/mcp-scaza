# Rodar em Docker (servidor remoto)

Imagem para `linux/amd64` e `linux/arm64`, publicada no GHCR em `ghcr.io/danielsdian/mcp-scaza`. O servidor expõe MCP Streamable HTTP sem estado na porta 8080 (`MCP_TRANSPORTE=http`).

## Tags da imagem

Publicadas pelo workflow [`docker.yml`](.github/workflows/docker.yml):

| Tag | Quando muda | Uso |
| :---- | :---- | :---- |
| `X.Y.Z` (ex.: `2.0.0`) | Nunca: aponta sempre para a mesma release | **Recomendado no servidor:** você escolhe quando atualizar |
| `X.Y` e `X` (ex.: `2.0`, `2`) | A cada release compatível daquela linha | Recebe correções sem trocar a tag |
| `latest` | A cada release | Sempre a última release estável |
| `nightly` | A cada merge na `main` | Testar o que ainda não foi lançado |
| `sha-<commit>` | A cada merge na `main` | Fixar exatamente um commit, ou voltar atrás |

A versão e o changelog estão no [CHANGELOG](CHANGELOG.md), e as releases aparecem na página **Releases** com tags `vX.Y.Z`.

### Fixar uma versão

No `compose.yaml`, troque `latest` pela versão da release que você quer rodar (a página **Releases** mostra a última):

```yaml
services:
  scaza:
    image: ghcr.io/danielsdian/mcp-scaza:<versão>
```

Para atualizar, leia o CHANGELOG, troque a versão e rode `docker compose pull && docker compose up -d`. Para voltar atrás, ponha a versão anterior de novo.

## Exemplo com Docker Compose e Traefik

[Traefik](https://doc.traefik.io/traefik/) cuidando do HTTPS (Let's Encrypt) e um **segredo no caminho da URL** como controle de acesso mínimo (prefira [OAuth 2.1](#oauth-21-recomendado)). Troque `mcp.exemplo.com.br` pelo seu domínio.

```yaml
# compose.yaml
services:
  scaza:
    image: ghcr.io/danielsdian/mcp-scaza:<versão>   # versão fixa; veja "Fixar uma versão"
    restart: unless-stopped
    read_only: true
    tmpfs: [/tmp]
    networks: [proxy]
    env_file: env/scaza.env
    labels:
      - traefik.enable=true
      - traefik.http.routers.mcp-scaza.rule=Host(`mcp.exemplo.com.br`) && PathPrefix(`/${MCP_PATH_TOKEN}/scaza`)
      - traefik.http.routers.mcp-scaza.entrypoints=websecure
      - traefik.http.routers.mcp-scaza.tls.certresolver=letsencrypt
      - traefik.http.routers.mcp-scaza.middlewares=mcp-scaza-strip
      - traefik.http.middlewares.mcp-scaza-strip.stripprefix.prefixes=/${MCP_PATH_TOKEN}/scaza
      - traefik.http.services.mcp-scaza.loadbalancer.server.port=8080

networks:
  proxy:
    external: true
```

Gere o segredo com `openssl rand -hex 32` e coloque `MCP_PATH_TOKEN=...` no `.env` da pasta do `compose.yaml` (o Compose usa esse arquivo para substituir `${MCP_PATH_TOKEN}` nos labels; ele **não** vai para dentro do container). As variáveis do conector vão em `env/scaza.env` (veja o [`.env.example`](.env.example)).

```bash
docker compose pull
docker compose up -d
docker compose logs -f    # mostra "pronto (http, porta 8080)" e se há OAuth
```

URL do conector no Claude (**Configurações > Conectores > Adicionar conector personalizado**): `https://mcp.exemplo.com.br/<MCP_PATH_TOKEN>/scaza/mcp`.

Para o Claude mostrar outro nome ao adicionar o conector (útil com duas instâncias da mesma imagem), defina `MCP_NOME`. O padrão é `Scaza`.

## OAuth 2.1 (recomendado)

Com OAuth, o Claude pede login na primeira vez que você adiciona o conector, e só entra quem está na lista. O conector é só *resource server*: confere o token (JWT) emitido por um provedor OAuth externo e não guarda nada. O provedor faz login e consentimento, e precisa ter:

- **Registro dinâmico de cliente** (DCR) ou CIMD, para o Claude se registrar sozinho; ou um cliente criado à mão, com o *Client ID* informado em **Configurações avançadas** ao adicionar o conector.
- Redirect `https://claude.ai/api/mcp/auth_callback` (e `http://localhost/callback` em qualquer porta, para o Claude Code).
- PKCE S256 e access token em **JWT assinado** (RS256, ES256 ou EdDSA) com `aud` igual à URL do conector. Auth0 (com uma *API* cujo identificador é a URL do conector), Keycloak e Authentik servem.

No `env/scaza.env`:

```bash
MCP_URL_PUBLICA=https://mcp.exemplo.com.br/scaza/mcp     # exatamente a URL que vai no Claude
MCP_OAUTH_EMISSOR=https://login.exemplo.com.br/        # issuer, igual ao claim iss (com ou sem barra, como o provedor emite)
MCP_OAUTH_USUARIOS=voce@exemplo.com.br                 # e-mail ou sub permitidos, separados por vírgula
# MCP_OAUTH_AUDIENCIA=                                 # se o provedor usar outro aud (padrão: MCP_URL_PUBLICA)
# MCP_OAUTH_JWKS_URL=                                  # padrão: descoberto em <emissor>/.well-known/openid-configuration
# MCP_OAUTH_ESCOPOS=                                   # escopos exigidos em todo token
```

Quem entra na lista por **e-mail** precisa de um access token com `email` e `email_verified: true` (booleano). Sem o `email_verified`, o conector responde `403`; nesse caso, liste o `sub` do usuário em `MCP_OAUTH_USUARIOS`. Uma entrada com `@` é tratada como e-mail e nunca casa pelo `sub`.

**Authelia:** o access token só é JWT quando o client define `access_token_signed_response_alg`, e só leva `email` e `email_verified` se a claims policy do client listar os dois (eles entram quando o escopo `email` é concedido). Se você usa e-mail na lista, confira isso no `configuration.yml` **antes** de atualizar:

```yaml
identity_providers:
  oidc:
    claims_policies:
      mcp:
        access_token:
          - email
          - email_verified
    clients:
      - client_id: claude                        # o seu client, com as demais opções que já tem
        claims_policy: mcp
        access_token_signed_response_alg: RS256
```

Referências: [claims policies](https://www.authelia.com/configuration/identity-providers/openid-connect/provider) e [clients](https://www.authelia.com/configuration/identity-providers/openid-connect/clients/).

Sem token, o conector responde `401` apontando para `/.well-known/oauth-protected-resource/scaza/mcp`, que diz ao Claude qual provedor usar. Com OAuth não há segredo no caminho; o Traefik encaminha a rota do conector e a dos metadados:

```yaml
    labels:
      - traefik.enable=true
      - traefik.http.routers.mcp-scaza.rule=Host(`mcp.exemplo.com.br`) && (PathPrefix(`/scaza`) || PathPrefix(`/.well-known/oauth-protected-resource/scaza`))
      - traefik.http.routers.mcp-scaza.entrypoints=websecure
      - traefik.http.routers.mcp-scaza.tls.certresolver=letsencrypt
      - traefik.http.routers.mcp-scaza.middlewares=mcp-scaza-strip
      - traefik.http.middlewares.mcp-scaza-strip.stripprefix.prefixes=/scaza
      - traefik.http.services.mcp-scaza.loadbalancer.server.port=8080
```

Um usuário fora de `MCP_OAUTH_USUARIOS` recebe `403`; token vencido, de outro emissor ou para outra URL recebe `401`; quem passa de `MCP_LIMITE_POR_MINUTO` recebe `429` com `Retry-After`. O log mostra só método, rota, status e duração.

## Operação

- **Atualizar:** troque a versão no `compose.yaml` (ou use `latest`, que acompanha a última release) e rode `docker compose pull && docker compose up -d`.
- **Voltar uma versão:** troque a tag por uma versão anterior ou `sha-<commit>` e rode `docker compose up -d`.
- **Compilar localmente em vez de baixar:** troque `image:` por `build: { context: <pasta-do-repositório>, dockerfile: docker/node.Dockerfile }`.
- **Patches do sistema na imagem:** a imagem base (`node:26-alpine`) fica fixada por digest `@sha256`. Quando sair correção do Alpine sem digest novo, bumpe `ALPINE_UPGRADE_REV` no `docker/node.Dockerfile` para invalidar o cache do BuildKit.
- **Verificação de saúde:** a imagem traz `HEALTHCHECK` (`GET /healthz`, fora do segredo e do OAuth), e `docker compose ps` mostra `healthy` ou `unhealthy`.
- **Trocar tokens:** edite o `env/<servidor>.env` e rode `docker compose up -d <servidor>` (recria só aquele container).
- **Trocar o segredo da URL:** novo `MCP_PATH_TOKEN`, `docker compose up -d` e atualize os conectores no Claude.
- **Passar a usar OAuth:** configure o provedor, preencha as variáveis de [OAuth](#oauth-21-recomendado), troque os labels do Traefik e adicione o conector de novo no Claude com a URL sem o segredo.
- **Migrar da imagem do monorepo:** troque `ghcr.io/danielsdian/mcp-superlogica-imobiliarias/scaza` (ou `ghcr.io/danielsdian/mcp-imobiliarias/scaza`) por `ghcr.io/danielsdian/mcp-scaza`, com a mesma versão ou mais nova. O `env/scaza.env` e os labels do Traefik não mudam.

## Verificar releases e imagens

Cada release traz `SHA256SUMS.txt`, SBOM CycloneDX, VEX, proveniência [SLSA Build Level 3](ASSURANCE_CASE.md#conformidade-slsa-build-level-3) e atestado Sigstore do GitHub; a imagem Docker tem SBOM e proveniência do BuildKit.

```bash
sha256sum -c SHA256SUMS.txt --ignore-missing
gh attestation verify scaza-<versão>.mcpb --repo danielsdian/mcp-scaza \
  --signer-workflow danielsdian/mcp-scaza/.github/workflows/release-mcpb.yml
```

`--signer-workflow` garante que o arquivo foi gerado pelo workflow de build deste repositório, e não por outro workflow qualquer do mesmo repo. A proveniência (SLSA Build Level 3) também vai na release, como `<tag>.intoto.jsonl`, para conferir sem consultar a API de atestados do GitHub (`--bundle v<versão>.intoto.jsonl`).

As releases que trazem `<tag>.sigstore.json` são anteriores a essa forma de assinar: use `release.yml` como `--signer-workflow` e o `.sigstore.json` como `--bundle`; o `.intoto.jsonl` delas é do [slsa-github-generator](https://github.com/slsa-framework/slsa-github-generator) e se confere com o [slsa-verifier](https://github.com/slsa-framework/slsa-verifier) (`--source-uri github.com/danielsdian/mcp-scaza --source-branch main`).

As releases nascem como rascunho e só são publicadas depois que a imagem e todos os arquivos foram anexados, tornando-se imutáveis após a publicação.

As imagens Docker do GHCR também têm atestado Sigstore de proveniência, gravado no registro e ligado ao digest da imagem. O `gh` resolve a tag para o digest da imagem e confere o atestado desse digest:

```bash
gh attestation verify oci://ghcr.io/danielsdian/mcp-scaza:<versão> --repo danielsdian/mcp-scaza \
  --signer-workflow danielsdian/mcp-scaza/.github/workflows/docker.yml
```

A proveniência (SLSA Build Level 3) é assinada no workflow reutilizável `docker.yml`, em job separado do que compila, e fica no registro ao lado da imagem. Imagens publicadas antes dessa forma de assinar também têm a proveniência do `generator_container_slsa3`, conferida com `slsa-verifier verify-image ghcr.io/danielsdian/mcp-scaza@sha256:<digest> --source-uri github.com/danielsdian/mcp-scaza --source-branch main`.

A proveniência e o SBOM do BuildKit continuam disponíveis com `docker buildx imagetools inspect <imagem> --format '{{json .Provenance}}'`.
