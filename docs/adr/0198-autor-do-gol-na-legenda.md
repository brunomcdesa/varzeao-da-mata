# 0198 — Autor do gol na legenda do Reels com substituição

Data: 16/12/2026. Complementa a ADR-0061.

## Contexto

A legenda do Reels da Partida listava os autores dos gols pelo lugar em campo do finalizador. Quando um
reserva entrava e marcava, a legenda creditava o titular que tinha saído (caso do jogo das 18h de
16/12, corrigido à mão). O vídeo e o Narrador já usavam quem ocupava o lugar no lance.

## Decisão

A legenda usa `ocupanteNoLance`: quem estava no lugar no momento do gol. Com mais de uma troca no mesmo
lugar (T4), vale a última antes do lance.
