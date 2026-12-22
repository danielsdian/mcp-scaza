# 0004 - Servidor HTTP stateless com OAuth 2.1

## Status

Aceita.

## Contexto

O modo remoto deve aceitar clientes MCP sem compartilhar estado entre instâncias e sem hospedar credenciais OAuth no conector.

## Decisão

O servidor HTTP cria um servidor MCP por requisição, usa OAuth 2.1 com JWT assimétrico, valida emissor, audiência, validade e usuário autorizado e mantém o estado necessário em memória curta.

## Consequências

Escala horizontal não depende de banco de sessão. TLS e o provedor OAuth continuam necessários na implantação pública.
