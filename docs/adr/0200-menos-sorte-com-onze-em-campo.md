# 0200 — Menos sorte nos Duelos com onze em campo

## Contexto
Nas 25 primeiras Partidas de onze com Chance de vitória (13/12 a 17/12/2026), o favorito venceu 12,
empatou 6 e perdeu 7, com 5 zebras. O motor batia com a porcentagem (não havia erro na Chance), mas a
sorte ainda pesava mais do que a Liga quer. A ADR-0033 já tinha reduzido a sorte uma vez.

## Decisão
O motor de onze passa a ter o seu próprio peso da Habilidade no Duelo: `PARAMETROS_ONZE.forcaHabilidade`
= 0,45 (era 0,35, o do motor de 7, que não muda). VERSAO_SIM_T4 32 → 34 e VERSAO_SIM_T5 33 → 35: vale
a partir da próxima Partida escalada.

## Medição (6000 Partidas, 4-4-2 contra 4-4-2, OVR do Time forte x 55)
| Diferença de OVR | Vitória do forte | Zebra | Goleada (4+) |
|---|---|---|---|
| +2 | 43% → 46% | 29% → 27% | 5% → 5% |
| +5 | 57% → 62% | 19% → 16% | 8% → 9% |
| +10 | 75% → 83% | 8% → 4% | 17% → 24% |
| +15 | 89% → 94% | 3% → 1% | 35% → 49% |

Entre Times iguais nada muda (35/29/36 → 36/28/36) e a média de gols fica em 3,3.

## Consequência
Jogo muito desigual goleia mais. Pesos maiores (0,55 e 0,65) foram descartados por isso: com +10 de OVR,
32% e 41% de goleadas.
