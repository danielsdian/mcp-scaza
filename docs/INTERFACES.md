# Interfaces externas

<!-- Gerado por scripts/gerar-interfaces.mjs (npm run interfaces). Não edite à mão. -->

Referência das interfaces do conector: ferramentas MCP, rotas HTTP e variáveis de ambiente.

- **Saída:** toda resposta é JSON compacto, passa pela máscara LGPD (CPF/CNPJ, RG, dados bancários, segredos) e é cortada em registros inteiros acima de `MCP_MAX_RESPONSE_CHARS`; erros voltam com `isError`.
- **Somente leitura:** nenhuma ferramenta altera dados na Scaza.

## Ferramentas MCP

### scaza (5)

| Ferramenta | Modo | Parâmetros (`?` = opcional) |
| :---- | :---- | :---- |
| `listar_imoveis_scaza` | leitura | `busca?`, `limite?`, `deslocamento?` |
| `consultar_situacao_imovel_scaza` | leitura | `idIntegracao`, `somenteInadimplentes?` |
| `consultar_debitos_scaza` | leitura | `idsIntegracao?`, `idsTipoConta?`, `somenteInadimplentes?`, `vencimentoInicio?`, `vencimentoFim?`, `limite?` |
| `listar_inconsistencias_scaza` | leitura | `idsIntegracao?`, `idsTipoConta?`, `limite?` |
| `listar_cadastros_scaza` | leitura | `cadastro`, `busca?` |

## Rotas HTTP

| Rota | Método | Quando | Uso |
| :---- | :---- | :---- | :---- |
| `/mcp` | `POST` | `MCP_TRANSPORTE=http` | MCP Streamable HTTP sem estado; com OAuth exige `Authorization: Bearer <JWT>` |
| `/healthz` | `GET` | `MCP_TRANSPORTE=http` | Saúde do container, sem autenticação |
| `/.well-known/oauth-protected-resource` | `GET` | Com OAuth | Metadados do recurso protegido (RFC 9728) |

## Variáveis de ambiente

Comentários e exemplos em [`.env.example`](../.env.example); detalhes no [README](../README.md) e em [DOCKER.md](../DOCKER.md).

| Variável | Grupo | Obrigatória | Exemplo ou padrão |
| :---- | :---- | :---- | :---- |
| `SCAZA_USUARIO` | scaza | sim | - |
| `SCAZA_SENHA` | scaza | sim | - |
| `SCAZA_URL` | scaza | não | `https://api.scaza.com.br/integracao` |
| `MCP_TRANSPORTE` | Servidor remoto | não | `stdio` |
| `MCP_HTTP_PORTA` | Servidor remoto | não | `8080` |
| `MCP_LIMITE_POR_MINUTO` | Servidor remoto | não | `120` |
| `MCP_URL_PUBLICA` | Servidor remoto | não | `https://mcp.exemplo.com.br/scaza/mcp` |
| `MCP_OAUTH_EMISSOR` | Servidor remoto | não | `https://login.exemplo.com.br/` |
| `MCP_OAUTH_USUARIOS` | Servidor remoto | não | `voce@exemplo.com.br` |
| `MCP_OAUTH_AUDIENCIA` | Servidor remoto | não | - |
| `MCP_OAUTH_JWKS_URL` | Servidor remoto | não | - |
| `MCP_OAUTH_ESCOPOS` | Servidor remoto | não | - |
| `MCP_TIMEOUT_MS` | Opcionais --- | não | `20000` |
| `MCP_MAX_RESPONSE_CHARS` | Opcionais --- | não | `40000` |
| `MCP_MASK_SENSITIVE` | Opcionais --- | não | `true` |
| `MCP_NOME` | Opcionais --- | não | `Scaza` |
