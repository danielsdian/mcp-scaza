// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-imobiliarias
/**
 * Cliente de leitura da API de integração da Scaza.
 *
 * Autenticação: POST /logar com usuário e senha devolve um token (token1) de validade não
 * documentada, enviado no header token-auth. O token fica só em memória; com 401 ou 403 o
 * cliente faz login de novo uma vez e repete a consulta.
 *
 * As leituras de cadastro usam GET (getJson do núcleo). A Scaza só expõe débitos e
 * inconsistências por POST com filtros no corpo; essas duas rotas e o login são os únicos
 * POST, em caminhos fixos (ROTAS_POST), sem redirecionamento (ADR 0005).
 */

import {
  ApiError,
  buildQuery,
  defaultFetch,
  type FetchLike,
  getJson,
  redactSecrets,
} from "@mcp-imobiliarias/core/http.js";
import type { ScazaConfig } from "./config.js";

const SERVICE = "A Scaza";

/** Únicas rotas chamadas com POST: o login e as duas consultas que a Scaza só oferece assim. */
export const ROTAS_POST = ["/logar", "/consultar-debitos", "/obter-inconsistencias"] as const;
export type RotaPost = (typeof ROTAS_POST)[number];

export interface FiltroDebitos {
  imoveisIdIntegracao?: number[];
  imoveisId?: number[];
  tiposDeContaId?: number[];
  somenteInadimplentes?: boolean;
  /** AAAA-MM-DD. */
  vencimentoInicio?: string;
  /** AAAA-MM-DD. */
  vencimentoFim?: string;
}

export interface FiltroInconsistencias {
  imoveisIdIntegracao?: number[];
  tiposDeContaId?: number[];
}

/** Envelope das respostas da Scaza: { sucesso, resultado }. */
interface Envelope {
  sucesso?: boolean;
  resultado?: unknown;
}

export class ScazaClient {
  private token?: string;

  constructor(
    private readonly config: ScazaConfig & { timeoutMs: number },
    private readonly fetchImpl: FetchLike = defaultFetch,
  ) {}

  listarImoveis(): Promise<unknown> {
    return this.get("/listar-imoveis", {});
  }

  imovelPorIdIntegracao(idIntegracao: number): Promise<unknown> {
    return this.get("/obter-imovel-por-id-integracao", { idIntegracao });
  }

  tiposDeConta(descricao?: string): Promise<unknown> {
    return this.get("/obter-tipos-de-contas", { descricao });
  }

  grupos(termo?: string): Promise<unknown> {
    return this.get("/obter-parcial-grupos", { TermoDePesquisa: termo });
  }

  consultarDebitos(filtro: FiltroDebitos): Promise<unknown> {
    return this.consultar("/consultar-debitos", {
      imoveisIdIntegracao: filtro.imoveisIdIntegracao ?? [],
      imoveisId: filtro.imoveisId ?? [],
      tiposDeContaId: filtro.tiposDeContaId ?? [],
      somenteInadimplentes: filtro.somenteInadimplentes ?? false,
      vencimentoInicio: filtro.vencimentoInicio ?? null,
      vencimentoFim: filtro.vencimentoFim ?? null,
    });
  }

  obterInconsistencias(filtro: FiltroInconsistencias): Promise<unknown> {
    return this.consultar("/obter-inconsistencias", {
      imoveisIdIntegracao: filtro.imoveisIdIntegracao ?? [],
      tiposDeContaId: filtro.tiposDeContaId ?? [],
    });
  }

  /** GET autenticado; com 401/403, renova o token uma vez. */
  private async get(rota: string, params: Record<string, string | number | undefined>): Promise<unknown> {
    const url = `${this.config.baseUrl}${rota}${buildQuery(params)}`;
    return this.comRenovacao(async (token) =>
      getJson(
        url,
        { "token-auth": token },
        { service: SERVICE, timeoutMs: this.config.timeoutMs, fetchImpl: this.fetchImpl },
      ),
    );
  }

  /** Consulta por POST numa das rotas fixas; com 401/403, renova o token uma vez. */
  private consultar(rota: Exclude<RotaPost, "/logar">, corpo: Record<string, unknown>): Promise<unknown> {
    return this.comRenovacao((token) => this.postar(rota, corpo, { "token-auth": token }));
  }

  private async comRenovacao(chamada: (token: string) => Promise<unknown>): Promise<unknown> {
    const tinhaToken = this.token !== undefined;
    try {
      return resultado(await chamada(await this.autenticar()));
    } catch (err) {
      if (!tinhaToken || !(err instanceof ApiError) || (err.status !== 401 && err.status !== 403)) throw err;
      this.token = undefined;
      return resultado(await chamada(await this.autenticar()));
    }
  }

  private async autenticar(): Promise<string> {
    if (this.token) return this.token;
    let dados: Envelope & { resultado?: { token1?: string } };
    try {
      dados = (await this.postar(
        "/logar",
        { usuario: this.config.usuario, senha: this.config.senha },
        {},
      )) as typeof dados;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 401 || err.status === 403)) {
        throw new ApiError("A Scaza recusou o login. Confira SCAZA_USUARIO e SCAZA_SENHA.", err.status);
      }
      throw err;
    }
    const token = dados?.resultado?.token1;
    if (dados?.sucesso === false || typeof token !== "string" || token === "") {
      throw new ApiError("A Scaza recusou o login. Confira SCAZA_USUARIO e SCAZA_SENHA.");
    }
    this.token = token;
    return token;
  }

  /** POST JSON numa rota fixa da Scaza. Mensagens de erro nunca levam o corpo enviado (onde está a senha). */
  private async postar(
    rota: RotaPost,
    corpo: Record<string, unknown>,
    headers: Record<string, string>,
  ): Promise<unknown> {
    if (!ROTAS_POST.includes(rota)) throw new ApiError(`Rota POST não permitida: ${rota}`);
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.config.baseUrl}${rota}`, {
        method: "POST",
        redirect: "error",
        headers: { Accept: "application/json", "Content-Type": "application/json", ...headers },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (err) {
      const e = err as Error;
      if (e.name === "TimeoutError" || e.name === "AbortError") {
        throw new ApiError(
          `${SERVICE} não respondeu em ${this.config.timeoutMs} ms. Tente novamente ou filtre a consulta.`,
        );
      }
      throw new ApiError(`Falha de rede ao consultar ${SERVICE}: ${redactSecrets(e.message)}`);
    }
    const texto = await response.text();
    if (!response.ok) {
      const detalhe = rota === "/logar" ? "" : ` Detalhe: ${redactSecrets(texto.slice(0, 300))}`;
      throw new ApiError(`${SERVICE} respondeu HTTP ${response.status}.${detalhe}`, response.status);
    }
    if (texto.trim() === "") return {};
    try {
      return JSON.parse(texto);
    } catch {
      throw new ApiError(`${SERVICE} devolveu uma resposta que não é JSON.`, response.status);
    }
  }
}

/** Tira o envelope { sucesso, resultado }; sucesso=false vira erro. */
function resultado(dados: unknown): unknown {
  if (dados !== null && typeof dados === "object" && !Array.isArray(dados)) {
    const env = dados as Envelope;
    if (env.sucesso === false) throw new ApiError(`${SERVICE} não atendeu a consulta (sucesso=false).`);
    if ("resultado" in env) return env.resultado;
  }
  return dados;
}
