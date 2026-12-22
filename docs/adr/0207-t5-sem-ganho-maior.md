# 0207 — T5 sem o Ganho maior da T2

## Contexto
O Ganho maior (ADR-0056) faz os ganhos de Habilidade valerem 1,5 vez e só encolherem a partir de 70.
A conta da época previa um OVR máximo perto de 80 depois de duas Temporadas, mas contava com a queda
nos jogos ruins. Desde a T3 nada desce (ADR-0120), e em 21/12/2026 a Liga já tinha 12 Jogadores com
80 ou mais (o maior, 86). O goleiro já foi freado (ADR-0205).

## Decisão
- **Da T5 em diante, os ganhos valem 1 vez** (sem o `multiplicadorGanho` 1,5). A Resenha continua
  somando do jeito de sempre.
- **O freio acima de 70 continua** (`referenciaGanho` 70): até 70, cada ação rende o valor cheio;
  acima disso, encolhe até 99.
- Vale para **toda Partida da T5**: Liga, Copa, Mata-mata e Amistoso. Na Liga continua também a metade
  do ganho dos pontos corridos (ADR-0187).
- Entrada do motor de onze `semGanhoMaior`, ligada pelo worker quando a Temporada tem pontos corridos.
  Toda Partida com ela sai na VERSAO_SIM_T5 (37), inclusive a Copa da T5, que antes saía na da T4.
  Placar e lances não mudam; só a evolução. A T4 não muda.

## Medição (1200 Partidas de onze, Formações variadas, OVR por jogo)
| Times de | T4 | T5 Copa | T5 Liga |
|---|---|---|---|
| 65 | 0,49 | 0,32 | 0,11 |
| 75 | 0,31 | 0,19 | 0,06 |

Sem o Ganho maior, a Habilidade ganha cerca de 3/4 do que ganhava (não 2/3, porque o limite por
Partida já cortava parte do ganho).

## Alternativas
- **Voltar também o freio para 62:** freava mais quem está entre 62 e 70; o dono preferiu manter 70.
- **Manter o Ganho maior:** a Liga continuaria subindo cerca de 0,3 de OVR por jogo.

## Consequência
Na Liga da T5 (metade do ganho e sem o Ganho maior), quem tem 75 sobe pouco mais de 1 ponto de OVR a
cada 20 jogos, sem contar Treino e Copa. Se ficar lento demais, o ajuste é o `GANHO_NA_LIGA_DE_PONTOS_CORRIDOS`.
