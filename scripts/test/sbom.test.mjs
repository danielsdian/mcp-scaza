// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { somenteProducao } from "../lib/sbom.mjs";

const raiz = new URL("../../", import.meta.url);

describe("SBOM da release", () => {
  it("lista todas as dependências de produção e nenhuma de desenvolvimento", () => {
    const sbom = JSON.parse(
      execFileSync(process.execPath, ["scripts/gerar-sbom.mjs"], { cwd: raiz, encoding: "utf8" }),
    );
    const nomes = sbom.components.map((c) => c.name);
    const pkg = JSON.parse(readFileSync(new URL("package.json", raiz), "utf8"));
    expect(nomes).toEqual(expect.arrayContaining([...Object.keys(pkg.dependencies), "jose"]));
    expect(nomes).not.toContain("typescript");
    expect(nomes).not.toContain("vitest");
  }, 60_000);

  it("falha se uma dependência de produção não estiver no SBOM", () => {
    const sbom = { metadata: { component: { "bom-ref": "raiz@1" } }, components: [], dependencies: [] };
    expect(() => somenteProducao(sbom, new Set(["zod@4.0.0"]))).toThrow("zod@4.0.0");
  });
});
