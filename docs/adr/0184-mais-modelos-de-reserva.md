# 0184 — Mais modelos de reserva para a voz

- Status: proposto (branch corte-sem-desperdicio)
- Data: 2026-12-15

## Contexto

Em 15/12/2026 as Partidas 211 (17h) e 212 (18h) saíram mudas porque a cota do principal, do lite e do
`gemini-3.1-flash-tts-preview` (ADR-0133) acabou. O dono pediu mais uma reserva.

O `gemini-2.5-flash-preview-tts` e o `gemini-2.5-pro-preview-tts` usam a mesma API antiga e as mesmas
vozes prontas da reserva atual, com cota própria. A página do Google indica desligamento em
17/11/2026 para modelos preview de voz, mas os dois responderam com áudio em 15/12/2026.

## Decisão

1. Ordem: 3.8 flash → 3.8 flash lite → 3.1 flash preview → 2.5 flash preview → 2.5 pro preview → muda.
2. Cada Narrador usa nos 2.5 a mesma voz pronta que já tem no 3.1 (`VOZ_RESERVA`).
3. Um modelo de reserva que recusa o pedido (por exemplo, desligado pelo Google) passa a vez para o
   próximo, em vez de derrubar a fila para a voz muda.

## Consequences

- Os modelos preview podem sumir sem aviso: a garantia contra isso seria outro fornecedor. O Azure
  Speech já está no código (ADR-0008) e entra antes da voz muda se houver chave e região.
- `gemini.ts`: `MODELOS_DE_RESERVA`, `ehDeReserva`, `proximoModelo`.

## Regravar sem repetir o erro

O `regravar-partida` exige voz (`LOCUTOR_EXIGIR_VOZ`): sem cota, falha em vez de publicar outro Reels mudo. Com
`so_reels=sim`, a cota fica para o Reels, e a narração do Ao Vivo que falta sai no job partida (ADR-0097).

## Áudio longo demais

Nas amostras de 15/12/2026, o 2.5 flash às vezes devolveu 60 a 170 s para três falas curtas. Uma fala
sozinha não passa pela conferência do corte, então a reserva confere a duração (8 s + 1 s a cada 10
letras): passou disso, pede de novo até duas vezes e depois passa para o próximo modelo.
A mesma conferência vale para cada fala de um lote: se uma passar do limite, o lote é dividido.
