## Resumo

Descreva a mudança e cite a issue relacionada (ex.: `Closes #12`).

## Tipo de mudança

- [ ] Correção de bug
- [ ] Nova ferramenta ou fonte de dados
- [ ] Melhoria na máscara de dados ou na segurança
- [ ] Documentação
- [ ] CI, dependências ou Docker

## Parte afetada

- [ ] Ferramentas de leitura
- [ ] Login e token da Scaza
- [ ] Extensão .mcpb
- [ ] Outra

## Checklist

- [ ] `npm run check` passa localmente.
- [ ] Todos os commits têm assinatura verificada e sign-off (`git commit -S -s`) e os arquivos novos têm o cabeçalho SPDX.
- [ ] Continua somente leitura: só rotas fixas no código (GET, o login e os POST de leitura da ADR 0005); nenhuma URL ou rota vinda do modelo.
- [ ] Campos sensíveis novos são mascarados e têm teste.
- [ ] Nenhum token, dado pessoal real ou dado de um ambiente específico (domínio, caminho, nome) foi incluído.
- [ ] O título do PR segue Conventional Commits (`feat: ...`, `fix(cliente): ...`): ele gera a versão e o CHANGELOG.
- [ ] README, `.env.example` e `DOCKER.md` foram atualizados, quando aplicável.
