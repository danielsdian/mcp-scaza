// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
/**
 * Regras do repositório verificadas sobre os arquivos versionados (git ls-files): cabeçalhos de
 * licença, imports, escrita HTTP só em escrita/, núcleo em versão exata, imagem endurecida,
 * Actions fixadas, SLSA Build Level 3, VEX, anti-vazamento e links dos .md.
 * Trazidas do arquitetura.test.ts do monorepo na cisão (ADR 0006).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CURTO = "scaza";

const arquivos = execFileSync("git", ["ls-files", "-z"], { cwd: RAIZ, maxBuffer: 64 * 1024 * 1024 })
  .toString("utf8")
  .split("\0")
  .filter((f) => f && existsSync(join(RAIZ, f)));

const ler = (f: string) => readFileSync(join(RAIZ, f), "utf8");
const eTeste = (f: string) => /\.test\.[cm]?[jt]s$/u.test(f);
const pkg = JSON.parse(ler("package.json")) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe("cabeçalho SPDX", () => {
  const codigo = arquivos.filter((f) => /\.(ts|sh|mjs)$/u.test(f));

  it("há arquivos de código para verificar", () => {
    expect(codigo.length).toBeGreaterThan(5);
  });

  // REUSE-IgnoreStart
  it("todo .ts, .sh e .mjs tem SPDX-License-Identifier: AGPL-3.0-only na linha 1 (ou na 2, depois de um shebang)", () => {
    // REUSE-IgnoreEnd
    const sem = codigo.filter((f) => {
      const linhas = ler(f).split("\n");
      const primeira = linhas[0].startsWith("#!") ? linhas[1] : linhas[0];
      // REUSE-IgnoreStart
      return !/^(\/\/|#) SPDX-License-Identifier: AGPL-3\.0-only\s*$/u.test(primeira ?? "");
      // REUSE-IgnoreEnd
    });
    expect(sem).toEqual([]);
  });

  it("todo .ts, .sh e .mjs tem a linha de copyright logo depois do SPDX", () => {
    const sem = codigo.filter((f) => {
      const linhas = ler(f).split("\n");
      const base = linhas[0].startsWith("#!") ? 1 : 0;
      const spdx = linhas.findIndex((l, i) => i >= base && /SPDX-License-Identifier/u.test(l));
      return !/^(\/\/|#) Copyright \(C\) \d{4}\b.+/u.test(linhas[spdx + 1] ?? "");
    });
    expect(sem).toEqual([]);
  });
});

describe("imports e núcleo", () => {
  const fontes = arquivos.filter((f) => f.startsWith("src/") && f.endsWith(".ts"));
  const importsDe = (f: string) => [...ler(f).matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/gu)].map((m) => m[1]);

  it("src/ só importa caminhos relativos, módulos node: e dependências declaradas", () => {
    const deps = new Set(Object.keys(pkg.dependencies));
    const ruins = fontes.flatMap((f) =>
      importsDe(f)
        .filter((alvo) => {
          if (alvo.startsWith(".") || alvo.startsWith("node:")) return false;
          const nome = alvo.startsWith("@") ? alvo.split("/").slice(0, 2).join("/") : alvo.split("/")[0];
          return !deps.has(nome);
        })
        .map((alvo) => `${f}: ${alvo}`),
    );
    expect(ruins).toEqual([]);
  });

  it("nenhum caminho relativo sai da pasta src/", () => {
    const ruins = fontes.flatMap((f) =>
      importsDe(f)
        .filter((alvo) => alvo.startsWith("."))
        .filter((alvo) => !resolve(RAIZ, dirname(f), alvo).startsWith(join(RAIZ, "src")))
        .map((alvo) => `${f}: ${alvo}`),
    );
    expect(ruins).toEqual([]);
  });

  it("o núcleo vem do npm, por alias, em versão exata (nunca intervalo, tag ou latest)", () => {
    expect(pkg.dependencies["@mcp-imobiliarias/core"]).toMatch(/^npm:@danielsdian\/mcp-core@\d+\.\d+\.\d+$/u);
  });

  it("o lockfile instala o núcleo com integridade e do registro do npm", () => {
    const lock = JSON.parse(ler("package-lock.json")) as {
      packages: Record<string, { name?: string; resolved?: string; integrity?: string; version?: string }>;
    };
    const nucleo = lock.packages["node_modules/@mcp-imobiliarias/core"];
    expect(nucleo?.name).toBe("@danielsdian/mcp-core");
    expect(nucleo?.resolved).toMatch(
      /^https:\/\/registry\.npmjs\.org\/@danielsdian\/mcp-core\/-\/mcp-core-[\d.]+\.tgz$/u,
    );
    expect(nucleo?.integrity).toMatch(/^sha512-/u);
    expect(pkg.dependencies["@mcp-imobiliarias/core"]).toBe(`npm:@danielsdian/mcp-core@${nucleo?.version}`);
  });
});

describe("escrita HTTP só em escrita/", () => {
  const fontes = arquivos.filter((f) => /^src\/.*\.ts$/u.test(f) && !eTeste(f));
  const VERBO = /\bmethod\s*:\s*["'`](POST|PUT|PATCH|DELETE)["'`]/iu;
  const EXCECOES = ["src/client.ts"];

  it("nenhum método de escrita fora de escrita/, salvo as exceções documentadas", () => {
    const ruins = fontes.filter((f) => !f.includes("/escrita/") && !EXCECOES.includes(f) && VERBO.test(ler(f)));
    expect(ruins).toEqual([]);
  });

  /** ADR 0005: a Scaza só oferece login, débitos e inconsistências por POST, em rotas fixas. */
  it("a exceção da Scaza só faz POST nas três rotas fixas", () => {
    const texto = ler("src/client.ts");
    expect(texto).toContain('ROTAS_POST = ["/logar", "/consultar-debitos", "/obter-inconsistencias"] as const');
    expect(texto.match(/\bmethod\s*:\s*["'`]POST["'`]/gu)?.length).toBe(1);
    expect(texto).not.toMatch(/\bmethod\s*:\s*["'`](PUT|PATCH|DELETE)["'`]/iu);
    expect(texto).toContain("if (!ROTAS_POST.includes(rota))");
    expect(texto).toContain('redirect: "error"');
  });
});

describe("hardening da imagem", () => {
  const ARQ = "docker/node.Dockerfile";
  const instrucoes = () =>
    ler(ARQ)
      .replace(/\\\n/gu, " ")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"));

  it("todo FROM de imagem externa fixado por @sha256", () => {
    const estagios = new Set<string>();
    for (const l of instrucoes()) {
      const m = /^FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/iu.exec(l);
      if (!m) continue;
      if (!estagios.has(m[1])) expect(m[1], l).toMatch(/@sha256:[0-9a-f]{64}$/u);
      if (m[2]) estagios.add(m[2]);
    }
  });

  it("roda sem root, em tag estável, com HEALTHCHECK sem curl e sem credenciais em ENV/ARG", () => {
    const linhas = instrucoes();
    const users = linhas.filter((l) => /^USER\s/iu.test(l)).map((l) => l.split(/\s+/u)[1]);
    expect(users.at(-1)).toBeDefined();
    expect(users.at(-1)).not.toMatch(/^(root|0)(:|$)/u);
    for (const l of linhas.filter((x) => /^FROM\s/iu.test(x))) {
      expect(/:([^@\s]+)@/u.exec(l)?.[1] ?? "", l).not.toMatch(/(alpha|beta|rc|\d(a|b)\d)/iu);
    }
    const checks = linhas.filter((l) => /^HEALTHCHECK\s/iu.test(l));
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatch(/--interval=\S+/u);
    expect(checks[0]).toMatch(/--timeout=\S+/u);
    expect(checks[0]).not.toMatch(/\bcurl\b/u);
    expect(
      linhas.filter(
        (l) =>
          /^(ENV|ARG)\s/iu.test(l) && /(TOKEN|SECRET|PASSWORD|PASSWD|SENHA|API_?KEY|PRIVATE_?KEY|CREDENTIAL)/iu.test(l),
      ),
    ).toEqual([]);
  });

  it("a imagem final aplica as correções do Alpine e não leva o npm", () => {
    const linhas = instrucoes();
    const inicio = linhas.map((l) => /^FROM\s/iu.test(l)).lastIndexOf(true);
    const final = linhas.slice(inicio).join("\n");
    expect(final).toContain("apk upgrade --no-cache");
    expect(final).toMatch(/rm -rf \/usr\/local\/lib\/node_modules\/npm/u);
  });

  it("mínimos da varredura: tar, glob e minimatch no lockfile", () => {
    const lock = JSON.parse(ler("package-lock.json")) as { packages: Record<string, { version?: string }> };
    const minimos: Record<string, number[]> = { tar: [8, 0, 2], glob: [14, 0, 6], minimatch: [11, 0, 8] };
    const abaixo = (v: string, m: number[]) => {
      const p = v.split(".").map(Number);
      for (let i = 0; i < 3; i++) if (p[i] !== m[i]) return p[i] < m[i];
      return false;
    };
    for (const [caminho, { version }] of Object.entries(lock.packages)) {
      const nome = caminho.split("node_modules/").pop() ?? "";
      if (version && minimos[nome]) expect(abaixo(version, minimos[nome]), `${caminho}@${version}`).toBe(false);
    }
  });
});

// Trecho de um job (de "  nome:" até o próximo job) num workflow do GitHub Actions.
const job = (wf: string, nome: string) => {
  const ini = wf.indexOf(`\n  ${nome}:\n`);
  expect(ini, `job ${nome}`).toBeGreaterThan(-1);
  const resto = wf.slice(ini + 1);
  const fim = resto.slice(1).search(/\n {2}[a-z][\w-]*:\n/u);
  return fim === -1 ? resto : resto.slice(0, fim + 1);
};

describe("GitHub Actions e SLSA Build Level 3", () => {
  const release = ler(".github/workflows/release.yml");
  const docker = ler(".github/workflows/docker.yml");
  const build = ler(".github/workflows/release-mcpb.yml");

  it("Actions fixadas por SHA completo", () => {
    const ruins: string[] = [];
    for (const wf of readdirSync(join(RAIZ, ".github/workflows")).filter((f) => f.endsWith(".yml"))) {
      for (const m of ler(`.github/workflows/${wf}`).matchAll(/uses:\s*([^\s#]+)/gu)) {
        const alvo = m[1];
        if (alvo.startsWith("./")) continue;
        if (!/@[0-9a-f]{40}$/u.test(alvo)) ruins.push(`${wf}: ${alvo}`);
      }
    }
    expect(ruins).toEqual([]);
  });

  it("release: o build só lê; o atestado fica em outro job do workflow reutilizável", () => {
    expect(job(release, `mcpb-${CURTO}`)).toContain("uses: ./.github/workflows/release-mcpb.yml");
    expect(job(build, "build")).toMatch(/permissions:\n {6}contents: read\n {4}steps:/u);
    expect(job(build, "build")).not.toMatch(/id-token|attestations|attest-build-provenance/u);
    expect(job(build, "atestado")).toContain("actions/attest-build-provenance@");
    expect(job(build, "atestado")).not.toMatch(/actions\/checkout|npm /u);
    const anexar = job(release, `anexar-${CURTO}`);
    expect(anexar).toContain('--signer-workflow "$GITHUB_REPOSITORY/.github/workflows/release-mcpb.yml"');
    expect(anexar).not.toMatch(/id-token|attestations/u);
  });

  it("release: publica VEX e proveniência e só publica o rascunho no fim", () => {
    expect(release).toContain("dist-mcpb/openvex.json");
    expect(job(build, "atestado")).toContain('cp "$PACOTE" "$TAG.intoto.jsonl"');
    expect(release).toContain("dist-mcpb/*.intoto.jsonl");
    expect(release).toMatch(
      new RegExp(
        `publicar-${CURTO}:\\n(?:.*\\n)*?    needs: \\[release-please, imagens-${CURTO}, anexar-${CURTO}\\]`,
        "u",
      ),
    );
    expect(release).not.toMatch(/gh release create/u);
    const cfg = JSON.parse(ler("release-please-config.json"));
    expect(cfg.draft).toBe(true);
    expect(cfg["force-tag-creation"]).toBe(true);
  });

  it("release: quem chama o docker.yml concede as permissões de todos os jobs dele", () => {
    const chamador = job(release, `imagens-${CURTO}`);
    for (const p of ["packages: write", "id-token: write", "attestations: write", "security-events: write"]) {
      expect(chamador).toContain(p);
    }
  });

  it("docker: publica só como workflow reutilizável e o job image não assina", () => {
    expect(docker).not.toMatch(/\n {2}push:\n/u);
    expect(ler(".github/workflows/docker-main.yml")).toContain("uses: ./.github/workflows/docker.yml");
    expect(job(docker, "image")).not.toMatch(/id-token|attestations|attest-build-provenance/u);
    expect(job(docker, "atestado")).toContain("actions/attest-build-provenance@");
  });
});

describe("VEX (OpenVEX)", () => {
  const vex = JSON.parse(ler(".openvex.json")) as {
    "@context": string;
    author: string;
    version: number;
    statements: {
      vulnerability: { name: string };
      products: unknown[];
      status: string;
      justification?: string;
      impact_statement?: string;
    }[];
  };
  const justificativas = [
    "component_not_present",
    "vulnerable_code_not_present",
    "vulnerable_code_not_in_execute_path",
    "vulnerable_code_cannot_be_controlled_by_adversary",
    "inline_mitigations_already_exist",
  ];

  it("é um documento OpenVEX válido, com justificativa e evidência em todo not_affected", () => {
    expect(vex["@context"]).toMatch(/^https:\/\/openvex\.dev\/ns\/v0\./u);
    expect(vex.author).toBeTruthy();
    expect(vex.version).toBeGreaterThanOrEqual(1);
    for (const d of vex.statements) {
      expect(d.vulnerability.name).toBeTruthy();
      expect(d.products.length).toBeGreaterThan(0);
      expect(["not_affected", "affected", "fixed", "under_investigation"]).toContain(d.status);
      if (d.status === "not_affected") {
        expect(justificativas).toContain(d.justification);
        expect(d.impact_statement?.length ?? 0).toBeGreaterThan(20);
      }
    }
  });
});

describe("anti-vazamento e documentação", () => {
  const BINARIOS = /\.(png|jpe?g|gif|ico|pdf|woff2?|zip|gz)$/iu;
  const analisaveis = arquivos.filter((f) => !eTeste(f) && !BINARIOS.test(f) && f !== "package-lock.json");

  it("não versiona .env (exceto .env.example) nem bancos de dados", () => {
    const ruins = arquivos.filter((f) => /(^|\/)\.env(\..+)?$/u.test(f) && !f.endsWith(".env.example"));
    const bancos = arquivos.filter((f) => /\.(db|sqlite3?)(-wal|-shm)?$/iu.test(f));
    expect([...ruins, ...bancos]).toEqual([]);
  });

  it.each([
    ["chave privada", /-----BEGIN [A-Z ]*PRIVATE KEY/u],
    ["chave do Google", /AIza[0-9A-Za-z_-]{20,}/u],
    ["token OAuth do Google", /ya29\.[0-9A-Za-z_-]{20,}/u],
    ["token do GitHub", /gh[pousr]_[0-9A-Za-z]{20,}/u],
  ] as const)("não há %s", (_nome, re) => {
    expect(analisaveis.filter((f) => re.test(ler(f)))).toEqual([]);
  });

  it("não há IPs reais: só loopback, 0.0.0.0 e os blocos de documentação RFC 5737", () => {
    const permitido = /^(127\.0\.0\.1|0\.0\.0\.0|192\.0\.2\.\d+|198\.51\.100\.\d+|203\.0\.113\.\d+)$/u;
    const achados: string[] = [];
    for (const f of analisaveis) {
      for (const m of ler(f).matchAll(/(?<![\d.])(\d{1,3}(?:\.\d{1,3}){3})(?![\d.]|\.\d)/gu)) {
        if (m[1].split(".").some((p) => Number(p) > 255)) continue;
        if (!permitido.test(m[1])) achados.push(`${f}: ${m[1]}`);
      }
    }
    expect(achados).toEqual([]);
  });

  it("todo link local dos .md aponta para um arquivo ou pasta que existe", () => {
    const quebrados: string[] = [];
    // O CHANGELOG é gerado pelo release-please e guarda links da época do monorepo.
    for (const f of arquivos.filter((x) => x.endsWith(".md") && x !== "CHANGELOG.md")) {
      const semCodigo = ler(f)
        .replace(/```[\s\S]*?```/gu, "")
        .replace(/`[^`\n]*`/gu, "");
      for (const m of semCodigo.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/gu)) {
        const alvo = m[1];
        if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/iu.test(alvo)) continue;
        const caminho = decodeURI(alvo.split("#")[0].split("?")[0]);
        if (!caminho || caminho.startsWith("/")) continue;
        if (!existsSync(resolve(RAIZ, dirname(f), caminho))) quebrados.push(`${f} -> ${alvo}`);
      }
    }
    expect(quebrados).toEqual([]);
  });
});
