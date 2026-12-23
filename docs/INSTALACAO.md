# Instalar o conector da Scaza

O conector consulta débitos e inconsistências das contas dos imóveis. É somente leitura.

| Caminho | Quando usar |
| :---- | :---- |
| [A. No seu computador](#a-no-seu-computador) | Só o Claude Desktop, sem servidor |
| [B. Em um servidor](#b-em-um-servidor-docker) | Claude na web e no celular |

Faça primeiro a parte das credenciais: ela vale para os dois caminhos.

## Credenciais

| Variável | O que é |
| :---- | :---- |
| `SCAZA_USUARIO` | Usuário de integração da API da Scaza |
| `SCAZA_SENHA` | Senha desse usuário |

Use um usuário dedicado à integração, separado do seu login do dia a dia. A senha nunca vai em chat nem em arquivo versionado.

## A. No seu computador

1. Baixe `scaza-<versão>.mcpb` da última release.
2. Dê dois cliques no arquivo e preencha o usuário e a senha de integração. Os segredos ficam no cofre do sistema.
3. Teste no Claude Desktop: "quais imóveis têm débito em aberto na Scaza?".

## B. Em um servidor (Docker)

Precisa de Docker com Compose, um Traefik já funcionando na rede `proxy` e um domínio apontando para o servidor.

### 1. Arquivos de ambiente

Use uma pasta só deste conector: o comando abaixo grava um `.env` e apagaria o que já existisse nela.

```bash
mkdir -p mcp-scaza && cd mcp-scaza
umask 077
mkdir -p env
cat > .env <<FIM
MCP_DOMINIO=mcp.exemplo.com.br
MCP_VERSAO=2.0.0
MCP_PATH_TOKEN=$(openssl rand -hex 32)
FIM
```

Troque o domínio e confira em Releases qual é a versão mais recente. Depois crie `env/scaza.env` com:

```bash
SCAZA_USUARIO=...
SCAZA_SENHA=...
```

### 2. Arquivo `compose.yaml`

```yaml
services:
  scaza:
    image: ghcr.io/danielsdian/mcp-scaza:${MCP_VERSAO:?defina no .env}
    restart: unless-stopped
    read_only: true
    tmpfs: [/tmp]
    networks: [proxy]
    env_file: env/scaza.env
    labels:
      - traefik.enable=true
      - traefik.http.routers.mcp-scaza.rule=Host(`${MCP_DOMINIO:?defina no .env}`) && PathPrefix(`/${MCP_PATH_TOKEN:?defina no .env}/scaza`)
      - traefik.http.routers.mcp-scaza.entrypoints=websecure
      - traefik.http.routers.mcp-scaza.tls.certresolver=letsencrypt
      - traefik.http.routers.mcp-scaza.middlewares=mcp-scaza-strip
      - traefik.http.middlewares.mcp-scaza-strip.stripprefix.prefixes=/${MCP_PATH_TOKEN}/scaza
      - traefik.http.services.mcp-scaza.loadbalancer.server.port=8080

networks:
  proxy:
    external: true
```

Ajuste `entrypoints` e `certresolver` aos nomes do seu Traefik.

### 3. Suba e confira

```bash
docker compose up -d
docker compose ps
```

Depois de cerca de um minuto, o contêiner deve estar `healthy`. Teste a URL pública sem mostrar o segredo:

```bash
set -a; . ./.env; set +a
curl -s -o /dev/null -w '%{http_code}\n' -X POST "https://$MCP_DOMINIO/$MCP_PATH_TOKEN/scaza/mcp" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"teste","version":"1"}}}'
```

`200` é funcionando. `404` é rota, token ou domínio errado. Para ver a rota sem expor o segredo (`${...}` escrito por extenso é variável que não foi substituída):

```bash
docker inspect -f '{{index .Config.Labels "traefik.http.routers.mcp-scaza.rule"}}' \
  "$(docker compose ps -q scaza)" | sed -E 's/[A-Fa-f0-9]{32,}/***/g'
```

### 4. Adicione no Claude

**Configurações > Conectores > Adicionar conector personalizado**, com a URL `https://SEU_DOMINIO/SEU_TOKEN/scaza/mcp`. A URL é uma senha: não cole em chat, issue nem captura de tela.

Para login em vez de segredo na URL, veja OAuth 2.1 no [DOCKER.md](../DOCKER.md).

## Se algo der errado

| Sintoma | Causa provável |
| :---- | :---- |
| "faltam as variáveis" | `SCAZA_USUARIO` ou `SCAZA_SENHA` não foi preenchido |
| `401` ou `403` da Scaza que não passa | Usuário ou senha de integração errados |
