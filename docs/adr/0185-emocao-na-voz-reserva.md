# 0185 — Emoção na voz reserva

- Status: aceito (aprovado pelo dono em 15/12/2026)
- Data: 2026-12-15

## Contexto

Os Reels regravados das Partidas 211 e 212 usaram o `gemini-2.5-flash-preview-tts`, e o dono achou que
faltou emoção. A API antiga não aceita estilo por fala, e a instrução da reserva era uma frase só.

## Decisão

1. Os modelos de reserva recebem uma **direção geral** antes do texto: cena (arquibancada lotada), jeito
   do Narrador, energia e grito de gol (`pedidoAntigo`).
2. A chave do cache da reserva ganha a versão `direcao1`: as falas gravadas sem emoção não voltam.
3. O principal e o lite não mudam.

## Considered Options

- **Marca de emoção em cada fala** ("[excited]", "[shouting]"): rejeitada pelo dono ao ouvir as amostras.
