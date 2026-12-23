// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 danielsdian e colaboradores do mcp-scaza

/**
 * `nome@versão` de cada pacote da árvore de `npm ls --omit=dev --all --json`.
 * O nome é o da instalação: o núcleo, instalado por alias, aparece como `@mcp-imobiliarias/core`.
 */
export function dependenciasDeProducao(arvore) {
  const refs = new Set();
  const visitar = (deps = {}) => {
    for (const [nome, info] of Object.entries(deps)) {
      if (info.version) refs.add(`${nome}@${info.version}`);
      visitar(info.dependencies);
    }
  };
  visitar(arvore.dependencies);
  return refs;
}

/** Deixa no SBOM CycloneDX só os componentes (e as arestas) de produção. */
export function somenteProducao(sbom, producao) {
  const id = (c) => `${c.name}@${c.version}`;
  const components = sbom.components.filter((c) => producao.has(id(c)));
  const presentes = new Set(components.map(id));
  const faltando = [...producao].filter((ref) => !presentes.has(ref));
  if (faltando.length > 0) throw new Error(`Dependências de produção fora do SBOM: ${faltando.join(", ")}`);
  const mantidos = new Set([sbom.metadata.component["bom-ref"], ...components.map((c) => c["bom-ref"])]);
  const dependencies = sbom.dependencies
    .filter((d) => mantidos.has(d.ref))
    .map((d) => ({ ...d, dependsOn: (d.dependsOn ?? []).filter((ref) => mantidos.has(ref)) }));
  return { ...sbom, components, dependencies };
}
