# Rigor da revisão

## Achados críticos

- Qualquer escrita ou rota nova na Scaza.
- Dado sensível que chega ao modelo ou ao log sem máscara.
- Segredo, token, URL de conector remoto ou dado real de pessoa ou empresa no repositório.

Ao apontar um segredo ou dado real, indique o arquivo e a linha, sem repetir o valor.

## Como revisar

- Trate como achado importante: código novo ou correção sem teste, teste enfraquecido e documentação que ficou diferente do código.
- Revise casos de borda, tratamento de erro, limites de entrada, paginação e o efeito da mudança fora das linhas alteradas.
- Confira se o título (Conventional Commits) e a descrição do PR batem com o diff.
- Não dê o veredito de aprovado enquanto houver achado crítico ou importante sem correção ou justificativa registrada no PR.
