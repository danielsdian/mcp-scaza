// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
import { formatResult } from "@mcp-imobiliarias/core/server.js";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ROTAS_POST, ScazaClient } from "../src/client.js";
import { loadScazaConfig, SCAZA_URL_PADRAO } from "../src/config.js";
import { lista, scazaTools, semRepetidos } from "../src/tools.js";

const BASE = "https://scaza.exemplo.com.br/integracao";
const CFG = { baseUrl: BASE, usuario: "integracao", senha: "s3nh4-falsa", timeoutMs: 1_000 };
const ok = (resultado: unknown) => new Response(JSON.stringify({ sucesso: true, resultado }));

const IMOVEL = {
  id: 120354,
  idIntegracao: 2320,
  descricao: "Imóvel A3",
  grupo: "Centro",
  emailCobrancaInquilino: "inquilino@exemplo.com.br",
  nomeCobrancaInquilino: "Fulano de Tal",
  criado: "27/09/2023 09:41:31",
  contas: [{ id: 246081, tipoId: 6, criacao: "27/09/2023", login1: "89907675", login2: "", estaInconsistente: true }],
};
const DEBITOS = [
  { imovelIdIntegracao: 2320, contaId: 246081, valor: 51.5, vencimento: "20/11/2023 12:00:00", ehParcelaUnica: false },
  { imovelIdIntegracao: 2320, contaId: 246081, valor: 86.45, vencimento: "23/10/2023 12:00:00", ehParcelaUnica: false },
];
const INCONSISTENCIAS = [
  {
    sequencial: 4,
    contaId: 246081,
    imovelIdIntegracao: 2320,
    imovelDescricao: "Imóvel A3",
    tipoId: 1,
    tipoDescricao: "Energia",
    tipoLink: "https://portal.exemplo.com.br",
    inconsistencia: "Os dados de acesso da conta estão inconsistentes. Verifique!",
    login1: "89907675",
  },
];

/** Scaza simulada: login, cadastros por GET e débitos/inconsistências por POST. */
function scaza() {
  return vi.fn(async (url: string, _init?: RequestInit) => {
    const rota = new URL(url).pathname.replace("/integracao", "");
    if (rota === "/logar") return ok({ token1: "jwt-falso", acabouPeriodoDeTeste: false });
    if (rota === "/listar-imoveis")
      return ok([
        { id: 1, descricao: "Apto Centro", idIntegracao: 10 },
        { id: 2, descricao: "Casa Jardim", idIntegracao: 20 },
        { id: 3, descricao: "Sala Centro" },
      ]);
    if (rota === "/obter-imovel-por-id-integracao") return ok(IMOVEL);
    if (rota === "/consultar-debitos") return ok(DEBITOS);
    if (rota === "/obter-inconsistencias") return ok(INCONSISTENCIAS);
    if (rota === "/obter-parcial-grupos") return ok([{ id: 3118, descricao: "grupo 1", ativo: true }]);
    if (rota === "/obter-tipos-de-contas")
      return ok([
        { id: 6, descricao: "Água", login1Descricao: "Matrícula", permiteEmissaoDeBoleto: true, situacao: "Ativo" },
      ]);
    return new Response("nada", { status: 404 });
  });
}

function preparar(fetchImpl = scaza()) {
  const lista = scazaTools(new ScazaClient(CFG, fetchImpl));
  return { fetchImpl, lista, porNome: Object.fromEntries(lista.map((t) => [t.name, t])) };
}

const chamadas = (f: ReturnType<typeof scaza>) => f.mock.calls.map(([u, i]) => ({ url: u, init: i ?? {} }));

describe("configuração da Scaza", () => {
  it("exige usuário e senha e usa a URL de produção por padrão", () => {
    expect(() => loadScazaConfig({})).toThrow(/SCAZA_USUARIO, SCAZA_SENHA/u);
    const cfg = loadScazaConfig({ SCAZA_USUARIO: "u", SCAZA_SENHA: "s" });
    expect(cfg.baseUrl).toBe(SCAZA_URL_PADRAO);
    expect(cfg.maskSensitive).toBe(true);
  });

  it("aceita homologação e recusa URL sem HTTPS", () => {
    const env = { SCAZA_USUARIO: "u", SCAZA_SENHA: "s" };
    expect(loadScazaConfig({ ...env, SCAZA_URL: "https://apihomologacao.scaza.com.br/integracao/" }).baseUrl).toBe(
      "https://apihomologacao.scaza.com.br/integracao",
    );
    expect(() => loadScazaConfig({ ...env, SCAZA_URL: "http://api.scaza.com.br/integracao" })).toThrow(/HTTPS/u);
  });
});

describe("cliente da Scaza", () => {
  it("faz login uma vez, guarda o token e o envia em token-auth", async () => {
    const { fetchImpl, porNome } = preparar();
    await porNome.listar_imoveis_scaza.run({});
    await porNome.listar_cadastros_scaza.run({ cadastro: "grupos", busca: "grupo" });
    const c = chamadas(fetchImpl);
    expect(c.map((x) => x.url)).toEqual([
      `${BASE}/logar`,
      `${BASE}/listar-imoveis`,
      `${BASE}/obter-parcial-grupos?TermoDePesquisa=grupo`,
    ]);
    expect(c[0].init.method).toBe("POST");
    expect(JSON.parse(String(c[0].init.body))).toEqual({ usuario: "integracao", senha: "s3nh4-falsa" });
    for (const x of c.slice(1)) {
      expect(x.init.method).toBe("GET");
      expect((x.init.headers as Record<string, string>)["token-auth"]).toBe("jwt-falso");
    }
    for (const x of c) expect(x.init.redirect).toBe("error");
  });

  it("renova o token uma vez quando a Scaza responde 401", async () => {
    const fetchImpl = scaza();
    const client = new ScazaClient(CFG, fetchImpl);
    await client.listarImoveis();
    let primeira = true;
    fetchImpl.mockImplementation(async (url: string) => {
      if (url.endsWith("/logar")) return ok({ token1: "jwt-novo" });
      if (primeira) {
        primeira = false;
        return new Response("expirado", { status: 401 });
      }
      return ok([]);
    });
    await expect(client.listarImoveis()).resolves.toEqual([]);
    const ultima = fetchImpl.mock.calls.at(-1)?.[1] as RequestInit;
    expect((ultima.headers as Record<string, string>)["token-auth"]).toBe("jwt-novo");
  });

  it("não tenta de novo em 401 logo após o login", async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.endsWith("/logar") ? ok({ token1: "t" }) : new Response("negado", { status: 401 }),
    );
    await expect(new ScazaClient(CFG, fetchImpl).listarImoveis()).rejects.toThrow(/HTTP 401/u);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("login recusado não expõe a senha nem o corpo da resposta", async () => {
    const fetchImpl = vi.fn(async () => new Response("usuario integracao senha s3nh4-falsa invalida", { status: 401 }));
    const erro = await new ScazaClient(CFG, fetchImpl).listarImoveis().catch((e: Error) => e);
    expect(String(erro)).toMatch(/recusou o login/u);
    expect(String(erro)).not.toContain("s3nh4-falsa");
  });

  it("login sem token1 ou com sucesso=false é erro", async () => {
    const semToken = vi.fn(async () => new Response(JSON.stringify({ sucesso: true, resultado: {} })));
    await expect(new ScazaClient(CFG, semToken).listarImoveis()).rejects.toThrow(/recusou o login/u);
    const falha = vi.fn(async (url: string) =>
      url.endsWith("/logar") ? ok({ token1: "t" }) : new Response(JSON.stringify({ sucesso: false })),
    );
    await expect(new ScazaClient(CFG, falha).listarImoveis()).rejects.toThrow(/sucesso=false/u);
  });

  it("monta o corpo dos POST de leitura com listas vazias e datas nulas por padrão", async () => {
    const fetchImpl = scaza();
    const client = new ScazaClient(CFG, fetchImpl);
    await client.consultarDebitos({});
    await client.obterInconsistencias({ tiposDeContaId: [2] });
    const [, debitos, inconsistencias] = chamadas(fetchImpl);
    expect(debitos.url).toBe(`${BASE}/consultar-debitos`);
    expect(debitos.init.method).toBe("POST");
    expect(JSON.parse(String(debitos.init.body))).toEqual({
      imoveisIdIntegracao: [],
      imoveisId: [],
      tiposDeContaId: [],
      somenteInadimplentes: false,
      vencimentoInicio: null,
      vencimentoFim: null,
    });
    expect(inconsistencias.url).toBe(`${BASE}/obter-inconsistencias`);
    expect(JSON.parse(String(inconsistencias.init.body))).toEqual({ imoveisIdIntegracao: [], tiposDeContaId: [2] });
  });

  it("só conhece três rotas POST", () => {
    expect([...ROTAS_POST]).toEqual(["/logar", "/consultar-debitos", "/obter-inconsistencias"]);
  });
});

describe("ferramentas da Scaza", () => {
  it("toda ferramenta tem descrição curta e describe() em cada campo, e é somente leitura", () => {
    for (const t of preparar().lista) {
      expect(t.name).toMatch(/^[a-z]+(_[a-z]+)*_scaza$/u);
      expect(t.description.length, t.name).toBeGreaterThan(20);
      expect(t.annotations, t.name).toBeUndefined();
      for (const [campo, def] of Object.entries(t.inputShape)) {
        expect((def as z.ZodTypeAny).description, `${t.name}.${campo}`).toBeTruthy();
      }
    }
  });

  it("esquemas impõem limites", () => {
    const { porNome } = preparar();
    const debitos = z.object(porNome.consultar_debitos_scaza.inputShape);
    expect(debitos.safeParse({ vencimentoInicio: "01/12/2026" }).success).toBe(false);
    expect(debitos.safeParse({ vencimentoInicio: "2026-12-01", limite: 1000 }).success).toBe(true);
    expect(debitos.safeParse({ idsIntegracao: Array(201).fill(1) }).success).toBe(false);
    expect(debitos.safeParse({ idsIntegracao: [-1] }).success).toBe(false);
    const situacao = z.object(porNome.consultar_situacao_imovel_scaza.inputShape);
    expect(situacao.safeParse({}).success).toBe(false);
    expect(situacao.safeParse({ idIntegracao: "2320" }).success).toBe(false);
    const cadastros = z.object(porNome.listar_cadastros_scaza.inputShape);
    expect(cadastros.safeParse({ cadastro: "imoveis" }).success).toBe(false);
  });

  it("listar_imoveis_scaza filtra pela descrição e pagina", async () => {
    const { porNome } = preparar();
    expect(await porNome.listar_imoveis_scaza.run({ busca: "centro", limite: 1, deslocamento: 1 })).toEqual({
      total: 2,
      imoveis: [{ id: 3, descricao: "Sala Centro", idIntegracao: undefined }],
    });
  });

  it("listar_imoveis_scaza aceita a lista embrulhada num objeto, como a Scaza devolve em produção", async () => {
    const fetchImpl = scaza();
    fetchImpl.mockImplementation(async (url: string) =>
      url.endsWith("/logar")
        ? ok({ token1: "t" })
        : ok({
            quantidade: 2,
            imoveis: [
              { id: 290, descricao: "AP0345/1", idIntegracao: 345 },
              { id: 2, descricao: "Casa" },
            ],
          }),
    );
    const { porNome } = preparar(fetchImpl);
    expect(await porNome.listar_imoveis_scaza.run({ busca: "ap0345" })).toEqual({
      total: 1,
      imoveis: [{ id: 290, descricao: "AP0345/1", idIntegracao: 345 }],
    });
  });

  it("lista e semRepetidos lidam com formatos e repetições", () => {
    expect(lista(null)).toEqual([]);
    expect(lista({ total: 0 })).toEqual([]);
    expect(lista({ nomes: ["a"], itens: [{ id: 1 }, 2] })).toEqual([{ id: 1 }]);
    const d = { contaId: 1, valor: 10, vencimento: "01/12/2026" };
    expect(semRepetidos([d, { ...d }, { ...d, valor: 11 }])).toHaveLength(2);
  });

  it("consultar_situacao_imovel_scaza junta imóvel, débitos e inconsistências sem logins nem dados do inquilino", async () => {
    const { fetchImpl, porNome } = preparar();
    const r = await porNome.consultar_situacao_imovel_scaza.run({ idIntegracao: 2320, somenteInadimplentes: true });
    const urls = chamadas(fetchImpl).map((c) => c.url);
    expect(urls).toContain(`${BASE}/obter-imovel-por-id-integracao?idIntegracao=2320`);
    const debitos = chamadas(fetchImpl).find((c) => c.url.endsWith("/consultar-debitos"));
    expect(JSON.parse(String(debitos?.init.body))).toMatchObject({
      imoveisIdIntegracao: [2320],
      somenteInadimplentes: true,
    });
    expect(r).toMatchObject({
      imovel: { idIntegracao: 2320, contas: [{ idConta: 246081, idTipo: 6, tipo: "Água", inconsistente: true }] },
      debitos: { quantidade: 2, valorTotal: 137.95 },
      inconsistencias: [{ idConta: 246081, tipo: "Energia" }],
    });
    const texto = formatResult(r, { maskSensitive: true, maxResponseChars: 40_000 });
    for (const vazamento of ["89907675", "inquilino@", "Fulano", "jwt-falso", "portal.exemplo"]) {
      expect(texto).not.toContain(vazamento);
    }
    expect(texto).toContain("246081");
  });

  it("consultar_situacao_imovel_scaza responde sem os nomes dos tipos quando tiposDeConta() falha", async () => {
    const fetchImpl = scaza();
    const padrao = fetchImpl.getMockImplementation();
    fetchImpl.mockImplementation(async (url: string, init?: RequestInit) =>
      new URL(url).pathname.endsWith("/obter-tipos-de-contas")
        ? new Response("erro", { status: 500 })
        : (padrao as NonNullable<typeof padrao>)(url, init),
    );
    const { porNome } = preparar(fetchImpl);
    const r = (await porNome.consultar_situacao_imovel_scaza.run({ idIntegracao: 2320 })) as {
      imovel: { contas: Array<{ idConta: number; idTipo: number; tipo?: string }> };
      debitos: { quantidade: number };
      inconsistencias: unknown[];
    };
    expect(chamadas(fetchImpl).some((c) => c.url.endsWith("/obter-tipos-de-contas"))).toBe(true);
    expect(r.imovel.contas).toHaveLength(1);
    expect(r.imovel.contas[0]).toMatchObject({ idConta: 246081, idTipo: 6 });
    expect(r.imovel.contas[0].tipo).toBeUndefined();
    expect(r.debitos.quantidade).toBe(2);
    expect(r.inconsistencias).toHaveLength(1);
  });

  it("consultar_debitos_scaza envia os filtros, soma tudo e corta no limite", async () => {
    const { fetchImpl, porNome } = preparar();
    const r = (await porNome.consultar_debitos_scaza.run({
      idsIntegracao: [2320],
      idsTipoConta: [1],
      vencimentoInicio: "2023-10-01",
      vencimentoFim: "2023-12-31",
      limite: 1,
    })) as { quantidade: number; valorTotal: number; truncado?: boolean; debitos: unknown[] };
    const post = chamadas(fetchImpl).find((c) => c.url.endsWith("/consultar-debitos"));
    expect(JSON.parse(String(post?.init.body))).toEqual({
      imoveisIdIntegracao: [2320],
      imoveisId: [],
      tiposDeContaId: [1],
      somenteInadimplentes: false,
      vencimentoInicio: "2023-10-01",
      vencimentoFim: "2023-12-31",
    });
    expect(r.quantidade).toBe(2);
    expect(r.valorTotal).toBe(137.95);
    expect(r.truncado).toBe(true);
    expect(r.debitos).toEqual([
      {
        imovelIdIntegracao: 2320,
        idConta: 246081,
        valor: 51.5,
        vencimento: "20/11/2023 12:00:00",
        parcelaUnica: false,
        observacao: undefined,
      },
    ]);
  });

  it("listar_inconsistencias_scaza não devolve logins", async () => {
    const { porNome } = preparar();
    const r = await porNome.listar_inconsistencias_scaza.run({});
    expect(JSON.stringify(r)).not.toContain("89907675");
    expect(r).toMatchObject({ total: 1, inconsistencias: [{ idConta: 246081, imovelIdIntegracao: 2320 }] });
  });

  it("listar_cadastros_scaza devolve tipos de conta enxutos", async () => {
    const { fetchImpl, porNome } = preparar();
    expect(await porNome.listar_cadastros_scaza.run({ cadastro: "tipos_conta", busca: "Água" })).toEqual([
      { id: 6, descricao: "Água", situacao: "Ativo", emiteBoleto: true },
    ]);
    expect(chamadas(fetchImpl).at(-1)?.url).toBe(`${BASE}/obter-tipos-de-contas?descricao=%C3%81gua`);
  });
});
