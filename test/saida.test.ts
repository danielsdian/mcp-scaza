// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
/**
 * outputSchema das ferramentas: o cliente MCP valida o structuredContent contra o esquema
 * anunciado, e o núcleo troca a resposta por um aviso quando ela sai do formato.
 */

import { AVISO_FORA_DO_FORMATO } from "@mcp-imobiliarias/core/server.js";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { describe, expect, it, vi } from "vitest";
import { createScazaServer } from "../src/server.js";

const ok = (resultado: unknown) => new Response(JSON.stringify({ sucesso: true, resultado }));
const DEBITO = { imovelIdIntegracao: 10, contaId: 7, valor: 51.5, vencimento: "20/11/2023 12:00:00" };
const INCONSISTENCIA = { contaId: 7, imovelIdIntegracao: 10, tipoId: 1, inconsistencia: "Login inválido", login1: "x" };

const scaza = vi.fn(async (url: string) => {
  const rota = new URL(url).pathname.replace("/integracao", "");
  if (rota === "/logar") return ok({ token1: "jwt-falso" });
  if (rota === "/listar-imoveis") return ok({ imoveis: [{ id: 1, idIntegracao: 10, descricao: "Apto Centro" }] });
  if (rota === "/obter-imovel-por-id-integracao")
    return ok({ id: 1, idIntegracao: 10, descricao: "Apto Centro", contas: [{ id: 7, tipoId: 6 }] });
  if (rota === "/consultar-debitos") return ok([DEBITO, DEBITO]);
  if (rota === "/obter-inconsistencias") return ok([INCONSISTENCIA]);
  if (rota === "/obter-tipos-de-contas") return ok([{ id: 6, descricao: "Água", situacao: "Ativo" }]);
  if (rota === "/obter-parcial-grupos") return ok([{ id: 3, descricao: "Centro", ativo: true }]);
  return new Response("nada", { status: 404 });
});

async function conectar() {
  const server = createScazaServer(
    {
      baseUrl: "https://scaza.exemplo.com.br/integracao",
      usuario: "u",
      senha: "s",
      timeoutMs: 1000,
      maxResponseChars: 60_000,
      maskSensitive: true,
    },
    scaza as never,
  );
  const client = new Client({ name: "saida", version: "0.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a as never), client.connect(b)]);
  return client;
}

const CHAMADAS: [string, Record<string, unknown>, string][] = [
  ["listar_imoveis_scaza", {}, "imoveis"],
  ["consultar_situacao_imovel_scaza", { idIntegracao: 10 }, "debitos"],
  ["consultar_debitos_scaza", { limite: 1 }, "debitos"],
  ["listar_inconsistencias_scaza", {}, "inconsistencias"],
  ["listar_cadastros_scaza", { cadastro: "tipos_conta" }, "itens"],
  ["listar_cadastros_scaza", { cadastro: "grupos" }, "itens"],
];

describe("outputSchema das ferramentas da Scaza", () => {
  it("todas as ferramentas anunciam outputSchema", async () => {
    const tools = (await (await conectar()).listTools()).tools;
    for (const t of tools) expect(t.outputSchema, t.name).toBeDefined();
  });

  it.each(CHAMADAS)("%s devolve structuredContent dentro do esquema", async (nome, args, chave) => {
    const r = await (await conectar()).callTool({ name: nome, arguments: args });
    expect(r.isError, JSON.stringify(r.content)).toBeFalsy();
    const conteudo = r.structuredContent as Record<string, unknown>;
    expect(conteudo.aviso).not.toBe(AVISO_FORA_DO_FORMATO);
    expect(conteudo[chave]).toBeDefined();
  });

  it("consultar_debitos_scaza tira cópias idênticas antes de contar", async () => {
    const r = await (await conectar()).callTool({
      name: "consultar_debitos_scaza",
      arguments: { limite: 1 },
    });
    const conteudo = r.structuredContent as { quantidade: number; truncado?: boolean };
    // Cópias idênticas saem: os dois débitos iguais da simulação contam como um.
    expect(conteudo.quantidade).toBe(1);
    expect(conteudo.truncado).toBeUndefined();
  });
});
