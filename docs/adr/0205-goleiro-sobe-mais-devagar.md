# 0205 — Goleiro sobe mais devagar

## Contexto
Em 21/12/2026 a Liga tinha 12 Jogadores com OVR 80 ou mais (o maior, 86), e 5 eram goleiros. Pelo
`jogadores.json`, o goleiro ganhava quase o dobro de OVR por jogo: na T4, +0,54 por jogo contra +0,30
das outras Posições (na T3, +0,61 contra +0,35). A média de OVR dos goleiros era 72,5; a das outras
Posições, entre 65 e 69. O OVR do goleiro é quase só a Habilidade Goleiro, então quase todo ganho vira
OVR, e desde a T3 nada desce (ADR-0120).

## Decisão
O ganho de Habilidade do goleiro por Partida cai:
- motor de onze: `PARAMETROS_ONZE.escalaDosPontos.GOL` 0,9 → 0,55;
- motor de 7 da T4: `PARAMETROS_T4.escalaDoGanho.GOL` 1 → 0,6.

VERSAO_SIM_T4 34 → 36 e VERSAO_SIM_T5 35 → 37: vale a partir da próxima Partida escalada. Partidas
já jogadas e OVR já ganho não mudam. As outras Posições não mudam.

## Medição (1500 Partidas de onze, Formações variadas, OVR por jogo)
| Times de | Goleiro antes | Goleiro depois | Zagueiro | Atacante | Meia |
|---|---|---|---|---|---|
| 65 | 0,85 | 0,56 | 0,66 | 0,56 | 0,87 |
| 75 | 0,57 | 0,36 | 0,38 | 0,40 | 0,65 |

## Alternativas
- **Tirar o Ganho maior da T2 (`referenciaGanho` 70 → 62):** freia todas as Posições; ficou para depois.
- **Esperar a T5:** ela já corta pela metade o ganho nas Partidas da Liga (ADR-0187), mas o goleiro
  continuaria subindo mais rápido.

## Consequência
O Meia também sobe acima da média (+0,47 por jogo na T4); fica para avaliar depois.
