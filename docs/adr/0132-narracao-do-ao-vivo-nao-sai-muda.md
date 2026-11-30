# 0132 — Narração do Ao Vivo não sai muda

- Status: aceito (aprovado pelo dono em 30/11/2026)
- Data: 2026-11-30

## Contexto

Em 30/11/2026, o jogo das 18h (Partida 98) saiu sem narração. A cota diária do Gemini TTS
(100 pedidos no modelo principal e 100 no lite, Tier 1) acabou durante a gravação. Sem Azure
nem espeak-ng no workflow, a voz reserva era a muda: o áudio em silêncio foi gravado como
narração e a Partida ficou com `narracao_url`. Por isso a narração refeita do ADR-0097 nunca a
pegaria, e o jogo ficaria mudo para sempre no Replay.

No mesmo dia, os cortes de lote que falharam ("pausas insuficientes") somaram 73 pedidos
desperdiçados nos 7 jogos anteriores, de 2 no primeiro a 18 no das 15h.

## Decisão

1. A narração do Ao Vivo exige voz: sem cota nos dois modelos e sem voz reserva com som, o
   Locutor falha (`SemVoz`) em vez de devolver silêncio. A Partida fica sem `narracao_url` e o
   job partida refaz a narração na próxima rodada (ADR-0097), já com a cota renovada.
2. A Partida 98 perde a narração muda (migração 042) e ganha a narração de novo na primeira
   rodada do job partida de 01/12.
3. O Reels segue como antes (sai com a voz reserva), porque já está agendado no horário.

## Consequences

- `Locutor.falarTodas` ganha `opcoes.exigirVoz`; `gravarNarracaoAoVivo` usa.
- O gasto de cota com cortes que falham continua em aberto (próxima decisão).
