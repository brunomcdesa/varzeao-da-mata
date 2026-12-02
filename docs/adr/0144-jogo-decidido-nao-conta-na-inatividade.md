# ADR-0144: o jogo em que o Técnico decidiu não conta na inatividade

- **Situação:** aceita (02/12/2026).

## Contexto

A regra (ADR-0111) tira o cargo de quem fica 3 jogos seguidos do Time sem decidir nada. A conta
pegava todos os jogos jogados depois da última decisão. Como a decisão vem antes do apito, o
próprio jogo decidido entrava na conta: o Técnico caía depois de só 2 jogos sem decidir. Foi o
caso do @foco7__ (Preguiça) em 02/12: fixou titulares para as Quartas, nada na Semi nem no
Amistoso, e caiu ao começar o Amistoso (visto pelo `consultar-jogador`, ADR-0143).

## Decisão

- Na inatividade do Técnico só contam jogos jogados depois da última decisão **e** sem nenhum
  campo do plano decidido pelo Técnico (`postura.do_tecnico` vazio).
- Amistoso, Copa e Liga continuam contando igual.
- O `consultar-jogador` marca "contou na inatividade" com a mesma conta.

## Consequências

- Só 3 jogos seguidos sem decisão derrubam o Técnico, como a regra diz.
- O cargo de quem já caiu não volta sozinho: o dono reconduz pelo workflow `tecnico`.
