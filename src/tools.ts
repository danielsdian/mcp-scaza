// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-imobiliarias
/**
 * Ferramentas da Scaza. Somente leitura.
 *
 * As respostas são projetadas em campos escolhidos: os logins dos portais (login1 a login4)
 * e o nome e o e-mail do inquilino nunca são copiados, e contaId vira idConta, para a
 * máscara de dado bancário (token "conta") não esconder o identificador.
 */

import type { ToolDefinition } from "@mcp-imobiliarias/core/tool.js";
import { z } from "zod";
import type { ScazaClient } from "./client.js";

type Registro = Record<string, unknown>;

const eRegistro = (x: unknown): x is Registro => x !== null && typeof x === "object" && !Array.isArray(x);

/**
 * Registros de uma resposta: a própria lista ou, se a Scaza embrulhar a lista num objeto
 * (como faz listar-imoveis em produção), a primeira propriedade que for uma lista de objetos.
 */
export function lista(v: unknown): Registro[] {
  if (Array.isArray(v)) return v.filter(eRegistro);
  if (eRegistro(v)) {
    for (const valor of Object.values(v)) {
      if (Array.isArray(valor) && valor.some(eRegistro)) return valor.filter(eRegistro);
    }
  }
  return [];
}

/** Tira registros repetidos idênticos (a Scaza às vezes devolve o mesmo débito duas vezes). */
export function semRepetidos(itens: Registro[]): Registro[] {
  const vistos = new Set<string>();
  return itens.filter((i) => {
    const chave = JSON.stringify(i);
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
}

const idIntegracao = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const idsIntegracao = z.array(idIntegracao).max(200).optional().describe("IDs de integração dos imóveis.");
const idsTipoConta = z.array(z.number().int().positive()).max(50).optional().describe("IDs de tipo de conta.");
const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

export function projetarDebito(d: Registro) {
  return {
    imovelIdIntegracao: d.imovelIdIntegracao,
    idConta: d.contaId,
    valor: d.valor,
    vencimento: d.vencimento,
    parcelaUnica: d.ehParcelaUnica,
    observacao: d.informacoesAdicionais,
  };
}

export function projetarInconsistencia(i: Registro) {
  return {
    idConta: i.contaId,
    imovelIdIntegracao: i.imovelIdIntegracao,
    imovel: i.imovelDescricao,
    idTipo: i.tipoId,
    tipo: i.tipoDescricao,
    inconsistencia: i.inconsistencia,
    observacao: i.informacoesAdicionais,
  };
}

function projetarConta(c: Registro, tipos: Map<unknown, unknown>) {
  return {
    idConta: c.id,
    idTipo: c.tipoId,
    tipo: tipos.get(c.tipoId),
    criacao: c.criacao,
    inconsistente: c.estaInconsistente,
    observacao: c.informacoesAdicionais,
  };
}

function resumirDebitos(debitos: Registro[]) {
  const valorTotal = debitos.reduce((s, d) => s + (typeof d.valor === "number" ? d.valor : 0), 0);
  return { quantidade: debitos.length, valorTotal: Math.round(valorTotal * 100) / 100 };
}

export function scazaTools(client: ScazaClient): ToolDefinition[] {
  return [
    {
      name: "listar_imoveis_scaza",
      title: "Listar imóveis da Scaza",
      description:
        "Lista os imóveis cadastrados na Scaza com id, idIntegracao (código usado nas outras ferramentas) e descrição, filtrando por trecho da descrição. Comece por aqui quando não souber o idIntegracao.",
      inputShape: {
        busca: z.string().min(1).max(100).optional().describe("Trecho da descrição."),
        limite: z.number().int().min(1).max(500).optional().describe("Padrão: 50."),
        deslocamento: z.number().int().min(0).max(100_000).optional().describe("Pular N itens."),
      },
      run: async (a) => {
        const busca = (a.busca as string | undefined)?.toLocaleLowerCase("pt-BR");
        const limite = (a.limite as number | undefined) ?? 50;
        const deslocamento = (a.deslocamento as number | undefined) ?? 0;
        const todos = lista(await client.listarImoveis()).filter(
          (i) =>
            !busca ||
            String(i.descricao ?? "")
              .toLocaleLowerCase("pt-BR")
              .includes(busca),
        );
        return {
          total: todos.length,
          imoveis: todos
            .slice(deslocamento, deslocamento + limite)
            .map((i) => ({ id: i.id, idIntegracao: i.idIntegracao, descricao: i.descricao })),
        };
      },
    },
    {
      name: "situacao_imovel_scaza",
      title: "Situação de um imóvel na Scaza",
      description:
        "Visão de um imóvel pelo idIntegracao: contas monitoradas, débitos em aberto (com total) e inconsistências de acesso às contas, numa chamada só.",
      inputShape: {
        idIntegracao: idIntegracao.describe("ID de integração do imóvel."),
        somenteInadimplentes: z.boolean().optional().describe("Só débitos vencidos."),
      },
      run: async (a) => {
        const id = a.idIntegracao as number;
        const [imovel, debitos, inconsistencias, tiposDeConta] = await Promise.all([
          client.imovelPorIdIntegracao(id),
          client.consultarDebitos({
            imoveisIdIntegracao: [id],
            somenteInadimplentes: (a.somenteInadimplentes as boolean | undefined) ?? false,
          }),
          client.obterInconsistencias({ imoveisIdIntegracao: [id] }),
          client.tiposDeConta().catch(() => []),
        ]);
        const i = (imovel ?? {}) as Registro;
        const listaDebitos = semRepetidos(lista(debitos));
        const tipos = new Map(lista(tiposDeConta).map((t) => [t.id, t.descricao]));
        return {
          imovel: {
            id: i.id,
            idIntegracao: i.idIntegracao ?? id,
            descricao: i.descricao,
            grupo: i.grupo,
            criado: i.criado,
            pausado: i.pausado,
            contas: lista(i.contas).map((c) => projetarConta(c, tipos)),
          },
          debitos: { ...resumirDebitos(listaDebitos), itens: listaDebitos.map(projetarDebito) },
          inconsistencias: lista(inconsistencias).map(projetarInconsistencia),
        };
      },
    },
    {
      name: "consultar_debitos_scaza",
      title: "Consultar débitos na Scaza",
      description:
        "Débitos das contas dos imóveis (valor, vencimento, conta) com quantidade e valor total, filtrando por imóveis, tipos de conta, período de vencimento ou só os vencidos. Sem filtro de imóvel, varre a carteira toda.",
      inputShape: {
        idsIntegracao,
        idsTipoConta,
        somenteInadimplentes: z.boolean().optional().describe("Só débitos vencidos."),
        vencimentoInicio: data.describe("AAAA-MM-DD."),
        vencimentoFim: data.describe("AAAA-MM-DD."),
        limite: z.number().int().min(1).max(1000).optional().describe("Itens devolvidos. Padrão: 100."),
      },
      run: async (a) => {
        const debitos = semRepetidos(
          lista(
            await client.consultarDebitos({
              imoveisIdIntegracao: a.idsIntegracao as number[] | undefined,
              tiposDeContaId: a.idsTipoConta as number[] | undefined,
              somenteInadimplentes: a.somenteInadimplentes as boolean | undefined,
              vencimentoInicio: a.vencimentoInicio as string | undefined,
              vencimentoFim: a.vencimentoFim as string | undefined,
            }),
          ),
        );
        const limite = (a.limite as number | undefined) ?? 100;
        return {
          ...resumirDebitos(debitos),
          truncado: debitos.length > limite || undefined,
          debitos: debitos.slice(0, limite).map(projetarDebito),
        };
      },
    },
    {
      name: "listar_inconsistencias_scaza",
      title: "Listar inconsistências na Scaza",
      description:
        "Contas que a Scaza não consegue ler (login do portal errado, dado ausente), com imóvel, tipo de conta e o motivo. Os logins nunca são devolvidos.",
      inputShape: {
        idsIntegracao,
        idsTipoConta,
        limite: z.number().int().min(1).max(1000).optional().describe("Padrão: 100."),
      },
      run: async (a) => {
        const itens = lista(
          await client.obterInconsistencias({
            imoveisIdIntegracao: a.idsIntegracao as number[] | undefined,
            tiposDeContaId: a.idsTipoConta as number[] | undefined,
          }),
        );
        const limite = (a.limite as number | undefined) ?? 100;
        return {
          total: itens.length,
          inconsistencias: itens.slice(0, limite).map(projetarInconsistencia),
        };
      },
    },
    {
      name: "listar_cadastros_scaza",
      title: "Listar cadastros de apoio da Scaza",
      description:
        "Tipos de conta (concessionárias, prefeituras, condomínios) ou grupos de imóveis, com os ids usados como filtro nas outras ferramentas.",
      inputShape: {
        cadastro: z.enum(["tipos_conta", "grupos"]).describe("Qual cadastro."),
        busca: z.string().min(1).max(100).optional().describe("Trecho da descrição."),
      },
      run: async (a) => {
        const busca = a.busca as string | undefined;
        if (a.cadastro === "grupos") {
          return lista(await client.grupos(busca)).map((g) => ({ id: g.id, descricao: g.descricao, ativo: g.ativo }));
        }
        return lista(await client.tiposDeConta(busca)).map((t) => ({
          id: t.id,
          descricao: t.descricao,
          situacao: t.situacao,
          emiteBoleto: t.permiteEmissaoDeBoleto,
        }));
      },
    },
  ];
}
