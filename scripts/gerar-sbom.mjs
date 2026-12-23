#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
/**
 * SBOM CycloneDX só com as dependências de produção.
 * O `npm sbom --omit dev` deixa de fora pacotes de produção que também são usados por dependências de
 * desenvolvimento (aqui, `zod`, `jose` e `@modelcontextprotocol/core`). Por isso o SBOM é gerado
 * completo e filtrado pela árvore do `npm ls --omit=dev`; falta de algum pacote é erro.
 * Uso: node scripts/gerar-sbom.mjs
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dependenciasDeProducao, somenteProducao } from "./lib/sbom.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

/** npm-cli.js do próprio Node, para não procurar `npm` no PATH (Sonar S4036). */
function localizarNpm() {
  const bin = dirname(process.execPath);
  const candidatos = [
    process.env.npm_execpath,
    join(bin, "../lib/node_modules/npm/bin/npm-cli.js"),
    join(bin, "node_modules/npm/bin/npm-cli.js"),
  ];
  const cli = candidatos.find((c) => c?.endsWith("npm-cli.js") && existsSync(c));
  if (!cli) throw new Error("npm-cli.js não encontrado junto do Node");
  return cli;
}

const NPM = localizarNpm();
const npm = (...args) =>
  execFileSync(process.execPath, [NPM, ...args], { cwd: RAIZ, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

const producao = dependenciasDeProducao(JSON.parse(npm("ls", "--omit=dev", "--all", "--json")));
const sbom = somenteProducao(JSON.parse(npm("sbom", "--sbom-format", "cyclonedx")), producao);
process.stdout.write(`${JSON.stringify(sbom, null, 2)}\n`);
