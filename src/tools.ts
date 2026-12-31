// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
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
const idsIntegracao = z
  .array(idIntegracao)
  .max(200)
  .optional()
  .describe("IDs de integração dos imóveis (listar_imoveis_scaza).");
const idsTipoConta = z
  .array(z.number().int().positive())
  .max(50)
  .optional()
  .describe("IDs de tipo de conta (listar_cadastros_scaza).");
const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/u)
  .optional();

/** Registro devolvido (campos já projetados pelo conector). */
const registro = z.record(z.string(), z.unknown());
const registros = (campos: string) => z.array(registro).optional().describe(campos);
const CAMPOS_DEBITO = "Débitos: imovelIdIntegracao, idConta, valor, vencimento (dd/MM/aaaa), parcelaUnica, observacao.";
const CAMPOS_INCONSISTENCIA =
  "Contas ilegíveis: idConta, imovelIdIntegracao, imovel, idTipo, tipo, inconsistencia, observacao.";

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
        "Lista os imóveis da Scaza (id, idIntegracao, descrição), na ordem da API, para achar o idIntegracao das outras ferramentas.\n\nA cada chamada, o conector baixa o catálogo inteiro e só então aplica busca, limite e deslocamento. O total conta os imóveis que passaram na busca, antes da página. A busca não diferencia maiúsculas, mas os acentos precisam bater.\n\nCom o idIntegracao, use consultar_situacao_imovel_scaza; para tipos de conta e grupos, listar_cadastros_scaza.",
      outputShape: {
        total: z.number().optional().describe("Imóveis que passaram na busca, antes da página."),
        imoveis: registros("Imóveis: id, idIntegracao (chave das outras ferramentas), descricao."),
      },
      inputShape: {
        busca: z.string().min(1).max(100).optional().describe("Trecho da descrição, sem diferenciar maiúsculas."),
        limite: z.number().int().min(1).max(500).optional().describe("Itens por página. Padrão: 50."),
        deslocamento: z
          .number()
          .int()
          .min(0)
          .max(100_000)
          .optional()
          .describe("Itens a pular. Para a próxima página, some o limite ao deslocamento atual."),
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
      name: "consultar_situacao_imovel_scaza",
      title: "Situação de um imóvel na Scaza",
      description:
        "Mostra um imóvel pelo idIntegracao (de listar_imoveis_scaza, não o campo id; desconhecido dá erro): contas monitoradas, débitos em aberto com quantidade e total e contas que a Scaza não consegue ler. São três consultas paralelas, e se uma falhar a chamada dá erro. somenteInadimplentes=true deixa só os débitos vencidos e recalcula o total. Para vários imóveis ou um período, use consultar_debitos_scaza; para a carteira, listar_inconsistencias_scaza.",
      outputShape: {
        imovel: z
          .looseObject({})
          .optional()
          .describe(
            "id, idIntegracao, descricao, grupo, criado, pausado e contas (idConta, idTipo, tipo, criacao, inconsistente, observacao).",
          ),
        debitos: z
          .looseObject({
            quantidade: z.number().optional(),
            valorTotal: z.number().optional(),
            itens: registros(CAMPOS_DEBITO),
          })
          .optional()
          .describe("Débitos em aberto do imóvel, sem cópias repetidas."),
        inconsistencias: registros(CAMPOS_INCONSISTENCIA),
      },
      inputShape: {
        idIntegracao: idIntegracao.describe("ID de integração do imóvel (listar_imoveis_scaza)."),
        somenteInadimplentes: z
          .boolean()
          .optional()
          .describe("true: só débitos vencidos. Contas e inconsistências não mudam."),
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
        "Lista os débitos das contas (valor, vencimento, idConta), na ordem em que a Scaza devolve e sem cópias repetidas, com quantidade e valor total de tudo o que veio; limite corta só a lista e marca truncado; não há próxima página, então aumente limite (até 1000) ou filtre mais. Os filtros, inclusive o período de vencimento, são enviados à Scaza. Sem idsIntegracao, a consulta percorre a carteira toda e demora. Para um imóvel só, use consultar_situacao_imovel_scaza.",
      outputShape: {
        quantidade: z.number().optional().describe("Débitos encontrados, antes do limite."),
        valorTotal: z.number().optional().describe("Soma dos valores encontrados, antes do limite."),
        truncado: z.boolean().optional().describe("true quando havia mais débitos que o limite."),
        debitos: registros(CAMPOS_DEBITO),
      },
      inputShape: {
        idsIntegracao,
        idsTipoConta,
        somenteInadimplentes: z.boolean().optional().describe("true: só débitos vencidos."),
        vencimentoInicio: data.describe("Vencimento mínimo, AAAA-MM-DD."),
        vencimentoFim: data.describe("Vencimento máximo, AAAA-MM-DD."),
        limite: z.number().int().min(1).max(1000).optional().describe("Débitos na lista. Padrão: 100."),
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
        "Lista as contas que a Scaza não consegue ler (login do portal errado, dado ausente), para corrigir cadastros. O conector só lê e não altera cadastros.\n\nCada linha é uma conta, com o imóvel, o tipo e o motivo. O imóvel pode repetir, e os logins nunca são devolvidos. As linhas vêm na ordem em que a Scaza devolve. O total conta tudo o que veio; limite corta só a lista, e não há próxima página, então aumente limite (até 1000) ou filtre mais.\n\nOs filtros idsIntegracao (de listar_imoveis_scaza) e idsTipoConta (de listar_cadastros_scaza com cadastro=tipos_conta) juntos se restringem; sem eles, vem tudo.\n\nPara um imóvel só, use consultar_situacao_imovel_scaza.",
      outputShape: {
        total: z.number().optional().describe("Contas ilegíveis encontradas, antes do limite."),
        inconsistencias: registros(CAMPOS_INCONSISTENCIA),
      },
      inputShape: {
        idsIntegracao,
        idsTipoConta,
        limite: z.number().int().min(1).max(1000).optional().describe("Contas na lista. Padrão: 100."),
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
        "Lista um cadastro de apoio, sem paginação: tipos de conta (cadastro=tipos_conta), como concessionárias, prefeituras e condomínios, ou grupos de imóveis (cadastro=grupos). Cada item traz id e descrição, mais a situação nos tipos de conta e o campo ativo nos grupos.\n\nUse para achar os ids de idsTipoConta de consultar_debitos_scaza e listar_inconsistencias_scaza. Os grupos são os que aparecem em consultar_situacao_imovel_scaza. A busca é um trecho da descrição, filtrado pela própria Scaza (ex.: energia).\n\nPara listar imóveis, use listar_imoveis_scaza.",
      outputShape: {
        itens: registros("Tipos de conta: id, descricao, situacao, emiteBoleto. Grupos: id, descricao, ativo."),
      },
      inputShape: {
        cadastro: z.enum(["tipos_conta", "grupos"]).describe("tipos_conta ou grupos."),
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
