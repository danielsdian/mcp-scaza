# 0005. POST de leitura em rotas fixas na Scaza

- **Status:** Proposta (aguarda decisão do mantenedor)
- **Data:** 2026-12-19

## Contexto

A [ADR 0001](0001-separacao-leitura-escrita.md) e a regra 1 do [AGENTS.md](../../AGENTS.md) exigem que toda leitura passe por `getJson()`, que só faz `GET`. As únicas exceções são a troca do refresh token do Google e a chave pública do provedor OAuth.

A API de integração da Scaza não segue esse formato. O login (`/logar`) e as duas consultas mais úteis, débitos (`/consultar-debitos`) e inconsistências das contas (`/obter-inconsistencias`), só existem como `POST` com os filtros no corpo JSON. Nenhuma delas altera dados.

## Decisão

O cliente `connectors/scaza/src/client.ts` faz `POST` só nessas três rotas, listadas na constante `ROTAS_POST`:

- o método `postar` recusa qualquer outra rota, e a rota vem do código, nunca do modelo;
- o `POST` não segue redirecionamento (`redirect: "error"`), como o `getJson()`;
- o erro do login não repete o corpo da resposta, e nenhum erro repete o corpo enviado, onde está a senha;
- os cadastros (imóveis, tipos de conta, grupos) continuam por `getJson()`.

O teste de arquitetura (`packages/core/test/arquitetura.test.ts`) aceita `POST` nesse arquivo só com essas três rotas, um único `method: "POST"` e nenhum `PUT`, `PATCH` ou `DELETE`.

## Consequências

- O conector entrega débitos e inconsistências sem módulo de escrita, prévia ou auditoria, porque essas rotas só leem.
- Uma rota nova da Scaza por `POST` exige mudar `ROTAS_POST`, o teste e esta ADR. Rotas que gravam (cadastro de imóvel e conta, boleto, malote, webhooks) seguem a ADR 0001 e ficam em `escrita/`.
- Se a decisão for recusada, a v1 fica só com os cadastros por `GET`.
