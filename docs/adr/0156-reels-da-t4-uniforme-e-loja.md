# ADR-0156: Reels da T4 sobre Uniforme e Loja

- **Situação:** aceita (07/12/2026).

## Contexto

O Montador (ADR-0153) e a Loja da T4 (ADRs 0154 e 0155) precisam de divulgação, como na T3. A
série sobre os onze em campo (ADR-0148) ainda não existe; estes Reels saem sozinhos.

## Decisão

- **Três Reels Programados**, gravados e postados sozinhos (ADR-0051):
  - **Uniforme** (Rita), domingo 13/12 às 14h, no dia da abertura da T4 (Supercopa às 18h).
  - **Loja nova** (Zé), no mesmo dia às 16h. O do Uniforme chama este.
  - **Segunda fase da Loja** (Zé), segunda 21/12 às 10h, o dia previsto da Rodada 4 da Liga
    da T4. É a 3ª da série (1/3, 2/3, 3/3 na tela), mas a Loja não chama "Hoje" para ela, que sai
    em outro dia; no fim, sem estreia: "A Loja já abriu".
- A chamada final dos Reels da T4 diz que a Temporada abre com a Supercopa, às 18h, e depois
  vêm a Copa e a Liga.
- Se o calendário da T4 mudar, as datas de `REELS_PROGRAMADOS` e o cron do workflow
  `programados` mudam junto (a Loja 2 deve sair no dia da Rodada 4).
