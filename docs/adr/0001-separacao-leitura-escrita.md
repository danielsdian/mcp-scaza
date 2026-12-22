# 0001 - Separação de leitura e escrita

## Status

Aceita.

## Contexto

Conectores acessam sistemas externos e podem ser induzidos por conteúdo não confiável a tentar operações indevidas.

## Decisão

Leitura passa por `getJson()` e usa somente GET em rotas fixas. Escrita fica em módulos `escrita/`, com configuração própria, ferramentas ligadas por variável e sem DELETE genérico.

## Consequências

O estado padrão é somente leitura. O núcleo e os conectores podem ser testados separadamente; nenhuma ferramenta recebe URL ou método livre.
