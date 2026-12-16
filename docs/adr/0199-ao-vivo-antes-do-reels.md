# 0199 — Narração do Ao Vivo antes do Reels e medição da cota de voz

Data: 16/12/2026.

## Contexto

Com a cota dos modelos principais esgotada, a voz reserva leva cerca de 2 min 20 por pedido. O job
partida gravava o Reels e só depois a narração do Ao Vivo: no jogo das 18h de 16/12 ela ficou pronta
às 18h19, depois do fim do jogo. O Reels só publica no fim do Ao Vivo, então pode esperar.

As falhas no corte dos lotes (14 no jogo das 18h) viram pedidos repetidos e esgotam a cota mais cedo,
mas os áudios das falhas ficavam só no runner.

## Decisão

- O job partida grava primeiro a narração do Ao Vivo e depois o Reels.
- O log mostra quantos pedidos de voz cada gravação fez, por modelo.
- Os áudios das falhas de corte vão para o branch `falhas-voz` (só o último jogo), para ajustar o
  corte com amostras reais antes de mexer nele.
