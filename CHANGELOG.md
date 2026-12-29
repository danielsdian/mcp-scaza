# Changelog

## [3.0.5](https://github.com/danielsdian/mcp-scaza/compare/v3.0.4...v3.0.5) (2026-12-29)


### Corrigido

* **scaza:** dizer que listar_inconsistencias_scaza não altera cadastros (TDQS) ([#52](https://github.com/danielsdian/mcp-scaza/issues/52)) ([cea2c7b](https://github.com/danielsdian/mcp-scaza/commit/cea2c7bd5627d3d5f5f56510acc95997a9d4de3e))

## [3.0.4](https://github.com/danielsdian/mcp-scaza/compare/v3.0.3...v3.0.4) (2026-12-29)


### Corrigido

* **scaza:** descrições em parágrafos, com a ordem das inconsistências e o que cada cadastro traz (TDQS) ([f96db07](https://github.com/danielsdian/mcp-scaza/commit/f96db07f98c695cf14a2dd7511c5cc040f6f873d))
* **scaza:** explicar ordem, corte e cadastros nas descrições (TDQS) ([#50](https://github.com/danielsdian/mcp-scaza/issues/50)) ([f96db07](https://github.com/danielsdian/mcp-scaza/commit/f96db07f98c695cf14a2dd7511c5cc040f6f873d))

## [3.0.3](https://github.com/danielsdian/mcp-scaza/compare/v3.0.2...v3.0.3) (2026-12-29)


### Corrigido

* **scaza:** explicar total, limite e cadastros nas descrições (TDQS) ([#47](https://github.com/danielsdian/mcp-scaza/issues/47)) ([bd277c1](https://github.com/danielsdian/mcp-scaza/commit/bd277c14d16db0898ea70313ca366e97682d487b))

## [3.0.2](https://github.com/danielsdian/mcp-scaza/compare/v3.0.1...v3.0.2) (2026-12-29)


### Corrigido

* **scaza:** detalhar parâmetros nas descrições (TDQS) ([#45](https://github.com/danielsdian/mcp-scaza/issues/45)) ([9d322e9](https://github.com/danielsdian/mcp-scaza/commit/9d322e9fa3197df11deb8c92092c73acfa36729c))

## [3.0.1](https://github.com/danielsdian/mcp-scaza/compare/v3.0.0...v3.0.1) (2026-12-28)


### Corrigido

* **scaza:** melhorar descrições das ferramentas (TDQS) ([#41](https://github.com/danielsdian/mcp-scaza/issues/41)) ([0081d0d](https://github.com/danielsdian/mcp-scaza/commit/0081d0d13b4f2e0fb8c7b4e85e85197627bbffa6))

## [3.0.0](https://github.com/danielsdian/mcp-scaza/compare/v2.1.0...v3.0.0) (2026-12-27)


### ⚠ BREAKING CHANGES

* quem está em MCP_OAUTH_USUARIOS por e-mail precisa de um access token com email_verified: true; o acesso pelo sub não muda.

### Corrigido

* atualizar o núcleo para 0.13.0 (e-mail verificado no OAuth e máscara) ([#38](https://github.com/danielsdian/mcp-scaza/issues/38)) ([885ab44](https://github.com/danielsdian/mcp-scaza/commit/885ab446bab79e3964c5c3d42819886f7922bff9))

## [2.1.0](https://github.com/danielsdian/mcp-scaza/compare/v2.0.0...v2.1.0) (2026-12-23)


### Adicionado

* anuncia um nome legível no handshake e aceita MCP_NOME ([#26](https://github.com/danielsdian/mcp-scaza/issues/26)) ([191a236](https://github.com/danielsdian/mcp-scaza/commit/191a236d5b37b7dad4687a506cefb450918daa65))

## [2.0.0](https://github.com/danielsdian/mcp-scaza/compare/v1.2.0...v2.0.0) (2026-12-22)


### ⚠ BREAKING CHANGES

* situacao_imovel_scaza agora é consultar_situacao_imovel_scaza. Prompts e automações que chamam o nome antigo precisam ser atualizados.

### Adicionado

* situacao_imovel_scaza passa a consultar_situacao_imovel_scaza ([#22](https://github.com/danielsdian/mcp-scaza/issues/22)) ([ee70ae1](https://github.com/danielsdian/mcp-scaza/commit/ee70ae195ec87795eaef4c737436e9931aa0a2f1))

## [1.2.0](https://github.com/danielsdian/mcp-scaza/compare/v1.1.0...v1.2.0) (2026-12-22)


### Adicionado

* ícone da extensão .mcpb e banner de social preview ([#17](https://github.com/danielsdian/mcp-scaza/issues/17)) ([eb59d59](https://github.com/danielsdian/mcp-scaza/commit/eb59d596a71e56dd78ce053119e3b8a2037bdf49))
* limite de 450 e parâmetros explicados nas descrições ([#16](https://github.com/danielsdian/mcp-scaza/issues/16)) ([464b21b](https://github.com/danielsdian/mcp-scaza/commit/464b21b43645af99265292a0009378117644b309))
* **tools:** limite de 450 e parâmetros explicados nas descrições da Scaza ([464b21b](https://github.com/danielsdian/mcp-scaza/commit/464b21b43645af99265292a0009378117644b309))

## [1.1.0](https://github.com/danielsdian/mcp-scaza/compare/v1.0.4...v1.1.0) (2026-12-22)


### Adicionado

* descrições e outputSchema revisados pela avaliação do Glama ([#14](https://github.com/danielsdian/mcp-scaza/issues/14)) ([9a54be9](https://github.com/danielsdian/mcp-scaza/commit/9a54be9c3aadefc778355da059df16894cfc9224))


### Corrigido

* anuncia a versão do conector no handshake MCP ([#13](https://github.com/danielsdian/mcp-scaza/issues/13)) ([b23f37a](https://github.com/danielsdian/mcp-scaza/commit/b23f37aa231978ff82c86972d3443a798912af89))

## [1.0.4](https://github.com/danielsdian/mcp-scaza/compare/v1.0.3...v1.0.4) (2026-12-22)


### Testes

* testes de propriedade das projeções e listas com fast-check ([#5](https://github.com/danielsdian/mcp-scaza/issues/5)) ([b50fa29](https://github.com/danielsdian/mcp-scaza/commit/b50fa29e32ffeeae584cd7320c0e1c45ffdf7b60))

## [1.0.3](https://github.com/danielsdian/mcp-superlogica-imobiliarias/compare/scaza-v1.0.2...scaza-v1.0.3) (2026-12-22)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @mcp-imobiliarias/core bumped from 0.8.0 to 0.9.0

## [1.0.2](https://github.com/danielsdian/mcp-imobiliarias/compare/scaza-v1.0.1...scaza-v1.0.2) (2026-12-21)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @mcp-imobiliarias/core bumped from 0.7.1 to 0.8.0

## [1.0.1](https://github.com/danielsdian/mcp-imobiliarias/compare/scaza-v1.0.0...scaza-v1.0.1) (2026-12-21)


### Corrigido

* **scaza:** lista de imóveis vazia, débitos repetidos e nome do tipo de conta ([#201](https://github.com/danielsdian/mcp-imobiliarias/issues/201)) ([bc6b6a9](https://github.com/danielsdian/mcp-imobiliarias/commit/bc6b6a9513650aa55b9ec363ff6f82a1d473df81fd45d0d20ede67c8aa63bb82))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @mcp-imobiliarias/core bumped from 0.7.0 to 0.7.1

## 1.0.0 (2026-12-20)


### Adicionado

* **scaza:** conector somente leitura para a API da Scaza ([#184](https://github.com/danielsdian/mcp-imobiliarias/issues/184)) ([570bc46](https://github.com/danielsdian/mcp-imobiliarias/commit/570bc46d45c2b2b34c870e4f8906c47496dc22b125e0d48c0fd9e8f8caa21398))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @mcp-imobiliarias/core bumped from 0.6.0 to 0.7.0
