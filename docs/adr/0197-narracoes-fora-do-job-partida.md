# 0197 — Narrações que faltaram saem do job partida

Data: 16/12/2026. Muda a ADR-0097 e a ADR-0183.

## Contexto

O job `partida` regravava, no fim, as narrações do Ao Vivo que tinham faltado nas últimas 48 h. Com
a voz reserva, cada uma leva de 14 a 17 min, e o job segura a fila `partida`: o jogo seguinte começa
tarde. Na madrugada de 16/12 uma execução durou 59 min só regravando.

## Decisão

- `pnpm job narracoes` (workflow `narracoes.yml`), com fila própria; o job `partida` só faz o jogo da vez.
- Roda às 19h40 e às 3h40 de Brasília: depois do último jogo e antes de a cota de voz zerar (5h), para
  usar só a sobra do dia.

## Consequência

A narração que faltou demora mais a aparecer no Replay (até a próxima rodada do job), sem disputar
tempo nem cota com os jogos do dia.
