// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
import { type CommonConfig, type Env, httpsUrl, loadCommonConfig, required } from "@mcp-imobiliarias/core/config.js";

/** API de integração da Scaza em produção. Homologação: https://apihomologacao.scaza.com.br/integracao. */
export const SCAZA_URL_PADRAO = "https://api.scaza.com.br/integracao";

export interface ScazaConfig {
  /** Base da API (SCAZA_URL), sempre HTTPS e sem barra no fim. */
  baseUrl: string;
  usuario: string;
  senha: string;
  /** Nome do conector no cliente (MCP_NOME). */
  nomeExibicao?: string;
}

export type ScazaServerConfig = CommonConfig & ScazaConfig;

export function loadScazaConfig(env: Env = process.env): ScazaServerConfig {
  const [usuario, senha] = required(env, "Scaza", ["SCAZA_USUARIO", "SCAZA_SENHA"]);
  return {
    ...loadCommonConfig(env),
    baseUrl: httpsUrl("SCAZA_URL", env.SCAZA_URL, SCAZA_URL_PADRAO),
    usuario,
    senha,
    nomeExibicao: env.MCP_NOME?.trim() || undefined,
  };
}
