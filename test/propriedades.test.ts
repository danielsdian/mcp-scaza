// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza
/**
 * Testes de propriedade (fuzzing) com fast-check: respostas da Scaza geradas aleatoriamente, com
 * campos a mais, logins de portal e dados do inquilino, contra as projeções e a leitura das listas.
 */
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lista, projetarDebito, projetarInconsistencia, semRepetidos } from "../src/tools.js";

const CAMPOS_DEBITO = ["imovelIdIntegracao", "idConta", "valor", "vencimento", "parcelaUnica", "observacao"];
const CAMPOS_INCONSISTENCIA = [
  "idConta",
  "imovelIdIntegracao",
  "imovel",
  "idTipo",
  "tipo",
  "inconsistencia",
  "observacao",
];

/** Registro da Scaza com os campos sensíveis preenchidos com um marcador que não pode vazar. */
const registroComSegredos = fc
  .tuple(fc.dictionary(fc.string(), fc.jsonValue(), { maxKeys: 6 }), fc.uuid())
  .map(([extra, marcador]) => ({
    registro: {
      ...extra,
      login1: `login-${marcador}`,
      login2: `login-${marcador}`,
      login3: `login-${marcador}`,
      login4: `login-${marcador}`,
      nomeInquilino: `nome-${marcador}`,
      emailInquilino: `email-${marcador}@exemplo.com`,
    },
    marcador,
  }));

describe("propriedades: projeções e listas da Scaza", () => {
  it("débitos e inconsistências só levam os campos escolhidos, nunca logins nem dados do inquilino", async () => {
    await fc.assert(
      fc.property(registroComSegredos, ({ registro, marcador }) => {
        const debito = projetarDebito(registro);
        const inconsistencia = projetarInconsistencia(registro);
        expect(Object.keys(debito).sort()).toEqual([...CAMPOS_DEBITO].sort());
        expect(Object.keys(inconsistencia).sort()).toEqual([...CAMPOS_INCONSISTENCIA].sort());
        expect(JSON.stringify([debito, inconsistencia])).not.toContain(marcador);
      }),
    );
  });

  it("qualquer resposta vira uma lista de objetos, sem erro", async () => {
    await fc.assert(
      fc.property(fc.jsonValue(), (resposta) => {
        const itens = lista(resposta);
        expect(Array.isArray(itens)).toBe(true);
        for (const item of itens) expect(item !== null && typeof item === "object" && !Array.isArray(item)).toBe(true);
        if (Array.isArray(resposta)) expect(itens.length).toBeLessThanOrEqual(resposta.length);
      }),
    );
  });

  it("tirar repetidos não perde nenhum registro distinto e não muda nada na segunda vez", async () => {
    const registro = fc.dictionary(
      fc.string({ maxLength: 4 }),
      fc.oneof(fc.integer({ min: 0, max: 3 }), fc.constant("x")),
      { maxKeys: 2 },
    );
    await fc.assert(
      fc.property(fc.array(registro, { maxLength: 20 }), (itens) => {
        const unicos = semRepetidos(itens);
        const chaves = unicos.map((i) => JSON.stringify(i));
        expect(new Set(chaves).size).toBe(chaves.length);
        expect(new Set(itens.map((i) => JSON.stringify(i)))).toEqual(new Set(chaves));
        expect(semRepetidos(unicos)).toEqual(unicos);
      }),
    );
  });
});
