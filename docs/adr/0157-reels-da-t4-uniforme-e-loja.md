# ADR-0157: Reels da T4 sobre Uniforme, Loja e Treino

- **Situação:** aceita (07/12/2026).

## Contexto

O Montador (ADR-0153) e a Loja da T4 (ADRs 0154 e 0155) precisam de divulgação, como na T3. A
série sobre os onze em campo (ADR-0148) ainda não existe; estes Reels saem sozinhos.

## Decisão

- **Quatro Reels Programados**, gravados e postados sozinhos (ADR-0051), todos no domingo 13/12,
  dia da abertura da T4 (Supercopa às 18h), numerados 1/4 a 4/4 na tela, um chamando o outro:
  - **Uniforme** (Rita), às 12h.
  - **Loja nova** (Zé), às 14h.
  - **Segunda fase da Loja** (Zé), às 16h. A Loja continua em duas fases: esta parte só abre na
    Rodada 4 (segunda 21/12), e o Reels avisa "Chega na Rodada 4" em vez de "já abriu".
  - **Treino jogável** (Turbo), às 17h, uma hora antes da Supercopa. Só pode ir ao ar com o
    Treino já no master (o Treino entra junto com o Onze, ADR-0148).
- A chamada final dos Reels da T4 diz que a Temporada abre com a Supercopa, às 18h, e depois
  vêm a Copa e a Liga.
- Se o calendário da T4 mudar, as datas de `REELS_PROGRAMADOS`, o cron do workflow `programados`
  e a data da Rodada 4 dita no 3/3 mudam junto.
