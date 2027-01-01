#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
/**
 * Gera a extensão do Claude Desktop (.mcpb) em dist-mcpb/: manifest.json, LICENSE e
 * server/index.js (um arquivo, com o núcleo @mcp-imobiliarias/core embutido, sem node_modules).
 * Uso: npm run mcpb
 * Depois de empacotar, sobe o servidor como o Desktop subiria (comando e env do manifesto,
 * campos opcionais sem substituir) e confere tools/list.
 * O .mcpb é um zip comum; para conferir com a CLI oficial: npx @anthropic-ai/mcpb validate <manifest>.
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { build } from "esbuild";
import { zipar } from "./zip.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** Campos preenchidos no teste de fumaça (valores falsos; nenhuma chamada externa no tools/list). */
const CAMPOS = { usuario: "teste", senha: "teste" };

async function servidorNode(pasta, saida) {
  await build({
    stdin: {
      contents:
        'import { limparEnvDaExtensao } from "@mcp-imobiliarias/core/extensao.js";\n' +
        "limparEnvDaExtensao();\n" +
        'await import("./src/index.ts");\n',
      resolveDir: pasta,
      loader: "ts",
      sourcefile: "extensao.ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node22",
    outfile: join(saida, "server/index.js"),
    // Dependências CommonJS que chamam require() dentro do pacote ESM.
    banner: { js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);' },
    legalComments: "eof",
    // Fixa as opções de TypeScript em vez de deixar o esbuild ler os tsconfig.json: a leitura concorrente
    // dos arquivos fazia o `"use strict"` aparecer em módulos diferentes a cada compilação, e o .mcpb
    // mudava de SHA-256 sem mudar o código. Mesmos valores de tsconfig.base.json.
    tsconfigRaw: { compilerOptions: { target: "ES2022", strict: true, alwaysStrict: true, esModuleInterop: true } },
    logLevel: "warning",
  });
  return ["server/index.js"];
}

async function testarFumaca(manifesto, saida) {
  const { command, args, env } = manifesto.server.mcp_config;
  const campos = CAMPOS;
  const ambiente = { PATH: process.env.PATH ?? "" };
  for (const v of ["HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "SystemRoot", "UV_CACHE_DIR"]) {
    if (process.env[v]) ambiente[v] = process.env[v];
  }
  for (const [variavel, valor] of Object.entries(env)) {
    ambiente[variavel] = valor.replaceAll(/\$\{user_config\.(\w+)\}/gu, (marca, chave) => campos[chave] ?? marca);
  }
  const client = new Client({ name: "teste-mcpb", version: "0" });
  await client.connect(
    new StdioClientTransport({
      command: command === "node" ? process.execPath : command,
      args: args.map((a) => a.replaceAll("${__dirname}", saida)),
      env: ambiente,
      stderr: "inherit",
    }),
  );
  const { tools } = await client.listTools();
  await client.close();
  if (tools.length === 0) throw new Error("O servidor empacotado não listou ferramentas.");
  return tools.length;
}

async function empacotar() {
  const pasta = RAIZ;
  const manifesto = JSON.parse(readFileSync(join(pasta, "manifest.json"), "utf8"));
  const version = JSON.parse(readFileSync(join(pasta, "package.json"), "utf8")).version;
  if (manifesto.version !== version)
    throw new Error(`manifest.json (${manifesto.version}) ≠ package.json (${version}).`);

  const saida = join(RAIZ, "dist-mcpb", "scaza");
  rmSync(saida, { recursive: true, force: true });
  mkdirSync(join(saida, "server"), { recursive: true });
  const arquivosServidor = await servidorNode(pasta, saida);

  const arquivo = join(RAIZ, "dist-mcpb", `scaza-${version}.mcpb`);
  const conteudo = {
    "manifest.json": readFileSync(join(pasta, "manifest.json")),
    LICENSE: readFileSync(join(RAIZ, "LICENSE")),
  };
  // Ícone da extensão (manifest.icon): só um PNG na pasta do manifesto, sem subpastas.
  if (manifesto.icon !== undefined) {
    if (!/^[\w-]+\.png$/u.test(manifesto.icon)) throw new Error(`manifest.icon inválido: ${manifesto.icon}`);
    conteudo[manifesto.icon] = readFileSync(join(pasta, manifesto.icon));
  }
  for (const f of arquivosServidor) conteudo[f] = readFileSync(join(saida, f));
  writeFileSync(arquivo, zipar(conteudo));

  const ferramentas = await testarFumaca(manifesto, saida);
  console.error(`${arquivo} (${ferramentas} ferramentas)`);
}

await empacotar();
