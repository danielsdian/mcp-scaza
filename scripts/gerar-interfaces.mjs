// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-imobiliarias
/**
 * Gera docs/INTERFACES.md, a referência das interfaces externas: ferramentas MCP (lidas do
 * tools/list real, com toda a escrita ligada), rotas HTTP e variáveis de ambiente (de .env.example).
 * Precisa do build (npm run build).
 *
 *   node scripts/gerar-interfaces.mjs            # regrava o arquivo
 *   node scripts/gerar-interfaces.mjs --conferir # falha se o arquivo estiver desatualizado
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SAIDA = join(RAIZ, "docs/INTERFACES.md");

async function listar(server) {
  const client = new Client({ name: "interfaces", version: "0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const { tools } = await client.listTools();
  await client.close();
  return tools.map((t) => {
    const props = t.inputSchema?.properties ?? {};
    const obrigatorios = new Set(t.inputSchema?.required ?? []);
    return {
      nome: t.name,
      escrita: t.annotations?.readOnlyHint === false,
      params: Object.keys(props).map((p) => (obrigatorios.has(p) ? p : `${p}?`)),
    };
  });
}

async function ferramentas() {
  const base = { MCP_TIMEOUT_MS: "1000" };
  const config = await import(pathToFileURL(join(RAIZ, "dist/config.js")).href);
  const server = await import(pathToFileURL(join(RAIZ, "dist/server.js")).href);
  return listar(server.createScazaServer(config.loadScazaConfig({ ...base, SCAZA_USUARIO: "x", SCAZA_SENHA: "x" })));
}

function variaveis() {
  const linhas = [];
  let grupo = "";
  for (const l of readFileSync(join(RAIZ, ".env.example"), "utf8").split("\n")) {
    const g = /^# --- ([^:(.]+)/.exec(l);
    if (g) grupo = g[1].trim();
    const v = /^#? ?([A-Z][A-Z0-9_]+)=(.*)$/.exec(l);
    if (v)
      linhas.push(`| \`${v[1]}\` | ${grupo} | ${l.startsWith("#") ? "não" : "sim"} | ${v[2] ? `\`${v[2]}\`` : "-"} |`);
  }
  return linhas;
}

const tabela = (tools) => [
  "| Ferramenta | Modo | Parâmetros (`?` = opcional) |",
  "| :---- | :---- | :---- |",
  ...tools.map(
    (t) =>
      `| \`${t.nome}\` | ${t.escrita ? "escrita" : "leitura"} | ${t.params.map((p) => `\`${p}\``).join(", ") || "-"} |`,
  ),
];

const conectores = { scaza: await ferramentas() };
const md = [
  "# Interfaces externas",
  "",
  "<!-- Gerado por scripts/gerar-interfaces.mjs (npm run interfaces). Não edite à mão. -->",
  "",
  "Referência das interfaces do conector: ferramentas MCP, rotas HTTP e variáveis de ambiente.",
  "",
  "- **Saída:** toda resposta é JSON compacto, passa pela máscara LGPD (CPF/CNPJ, RG, dados bancários, segredos) e é cortada em registros inteiros acima de `MCP_MAX_RESPONSE_CHARS`; erros voltam com `isError`.",
  "- **Somente leitura:** nenhuma ferramenta altera dados na Scaza.",
  "",
  "## Ferramentas MCP",
  "",
  ...Object.entries(conectores).flatMap(([nome, tools]) => [`### ${nome} (${tools.length})`, "", ...tabela(tools), ""]),
  "## Rotas HTTP",
  "",
  "| Rota | Método | Quando | Uso |",
  "| :---- | :---- | :---- | :---- |",
  "| `/mcp` | `POST` | `MCP_TRANSPORTE=http` | MCP Streamable HTTP sem estado; com OAuth exige `Authorization: Bearer <JWT>` |",
  "| `/healthz` | `GET` | `MCP_TRANSPORTE=http` | Saúde do container, sem autenticação |",
  "| `/.well-known/oauth-protected-resource` | `GET` | Com OAuth | Metadados do recurso protegido (RFC 9728) |",
  "",
  "## Variáveis de ambiente",
  "",
  "Comentários e exemplos em [`.env.example`](../.env.example); detalhes no [README](../README.md) e em [DOCKER.md](../DOCKER.md).",
  "",
  "| Variável | Grupo | Obrigatória | Exemplo ou padrão |",
  "| :---- | :---- | :---- | :---- |",
  ...variaveis(),
  "",
].join("\n");

if (process.argv.includes("--conferir")) {
  if (readFileSync(SAIDA, "utf8") !== md) {
    console.error("docs/INTERFACES.md desatualizado: rode npm run interfaces.");
    process.exit(1);
  }
} else {
  writeFileSync(SAIDA, md);
  console.error(`docs/INTERFACES.md: ${Object.values(conectores).flat().length} ferramentas`);
}
