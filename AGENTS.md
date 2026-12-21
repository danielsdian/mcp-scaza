# Regras do conector `scaza`

Valem para todos os arquivos desta pasta. As regras gerais estão no [`AGENTS.md`](../../AGENTS.md) da raiz.

## API

- Documentação no Postman (coleção "Scaza", indicada pela própria Scaza). Base `https://api.scaza.com.br/integracao`; homologação `https://apihomologacao.scaza.com.br/integracao`. Envelope `{ sucesso, resultado }`; datas da resposta em texto `dd/MM/aaaa HH:mm:ss`.
- Login `POST /logar` com `{ usuario, senha }` devolve `resultado.token1`, enviado no header `token-auth`. Validade não documentada: o cliente refaz o login uma vez em 401/403.
- Leitura por `GET` (`getJson()`): `listar-imoveis`, `obter-imovel-por-id-integracao`, `obter-tipos-de-contas`, `obter-parcial-grupos`.
- Leitura por `POST` só em `ROTAS_POST` (`/logar`, `/consultar-debitos`, `/obter-inconsistencias`), conforme a [ADR 0005](../../docs/adr/0005-scaza-post-de-leitura-em-rotas-fixas.md) e o teste de arquitetura. Não acrescente rota sem mudar os três.
- **Sem escrita.** Cadastro e edição de imóveis e contas, pausa, boleto, malote (pode gerar cobrança) e webhooks precisam de módulo `escrita/` e decisão do mantenedor. Remoção de imóvel ou conta é irreversível.

## Armadilhas conhecidas

- **Logins dos portais:** imóveis e inconsistências trazem `login1` a `login4` (logins de prefeitura, concessionária, condomínio). As ferramentas nunca os copiam e a máscara do núcleo os esconde.
- **`contaId`:** a máscara trata o token `conta` como dado bancário. As ferramentas devolvem `idConta`.
- **Dados do inquilino:** o imóvel traz `nomeCobrancaInquilino` e `emailCobrancaInquilino`; não são copiados.
- **Teste real (20/12/2026):** `consultar-debitos` aceita vencimento em `AAAA-MM-DD`; `listar-imoveis` devolve a lista dentro de um objeto, não como lista direta, e a função `lista()` procura a primeira lista de objetos; `consultar-debitos` pode repetir o mesmo débito, e `semRepetidos()` tira cópias idênticas. Ainda sem confirmação: validade do token e se `listar-imoveis` pagina.

## Validação

```bash
npm run typecheck && npm run test:scaza && npm run build
```
