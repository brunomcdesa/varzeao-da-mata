# 0218 — Corridas em velocidade de gente

- Status: proposto (vai ao ar junto com a Visão 3D, com o OK do Bruno)
- Data: 2026-12-23

## Contexto

No desenho da Partida (ADR-0015), a disparada atravessava o campo em uns 3 s de Ao Vivo. Num lance em que o lateral recebia atrás e finalizava na frente, parecia teletransporte no 2D e deslize no 3D (ADR-0217).

## Decisão

- Nas Partidas do ritmo novo (ADR-0045), a disparada cai cerca de um terço (`FISICA_DE_GENTE`): o campo inteiro leva uns 5 s. Arrancar e frear levam mais tempo, e quem chega para no lugar em vez de passar e voltar.
- **Sai antes para chegar na hora.** A Timeline sabe quando e onde cada Jogador toca na bola ou decide o lance. Se ele for se atrasar, já corre para lá. Um toque longe demais do seguinte acontece mais perto dele.
- Quem começa a jogada muito longe do gol recebe a bola mais à frente.
- Só quando nem assim dá tempo a corrida passa da disparada, em até 15%.
- A bola parada encosta aos poucos no pé de quem a pega.

## Consequências

- É só desenho: placar, lances, minutos e Notas não mudam, e a `VERSAO_SIM` não sobe.
- Vale para 2D e 3D, Reels, Ao Vivo e Replay, inclusive os Replays antigos do ritmo novo. Os do ritmo antigo ficam como eram.
- Criar a Timeline fica um pouco mais lento (uns décimos de segundo por Partida).
