# 0133 — Voz reserva em outro modelo e Partida regravada

- Status: aceito (aprovado pelo dono em 30/11/2026)
- Data: 2026-11-30

## Contexto

Em 30/11/2026 a cota do dia acabou no modelo principal e no lite (100 pedidos cada, Tier 1), e o
jogo das 18h saiu sem voz no Reels e no Ao Vivo (ADR-0132). Os modelos `gemini-2.5-*-tts` e
`gemini-3.1-flash-tts-preview` têm cota própria, mas não aceitam o pedido da API nova
(`interactions` com WAV e estilo por trecho) nem as vozes da biblioteca pt-BR dos Narradores.
Pela API antiga (`generateContent`, áudio PCM 24 kHz), o 3.1 funciona com as vozes prontas.

## Decisão

1. **Voz reserva:** depois do principal e do lite, o Locutor tenta o `gemini-3.1-flash-tts-preview`
   pela API antiga. Cada Narrador ganha uma voz pronta do modelo (Seu Dito: Charon, Beto Bola:
   Sadachbia, Tiago Turbo: Fenrir, Zé da Várzea: Achird, Rita Rádio: Kore). O jeito de narrar vai
   como instrução no começo do texto; as falas seguem separadas por pausas longas, cortadas como
   no lote de sempre. O vídeo inteiro sai num modelo só (não mistura vozes).
2. O filtro de segurança do modelo reserva às vezes barra um lote (resposta sem áudio, SAFETY).
   O lote é dividido ao meio, como num corte que falhou; uma fala sozinha barrada vira um silêncio
   do tamanho dela, para o jogo não parar por uma frase.
3. Só sem as três cotas a voz cai na reserva muda; a narração do Ao Vivo então fica pendente
   (ADR-0132).
4. **Partida regravada:** o workflow `regravar-partida` grava de novo o Reels e a narração do Ao
   Vivo de uma Partida já jogada, sem simular de novo. O Reels novo é agendado para a hora; o item
   antigo sai da agenda, para a Partida ficar com o post novo. Apagar o post antigo no Instagram
   é com o dono.

## Consequences

- A voz reserva soa diferente da voz de cada Narrador: é melhor que um jogo mudo.
- `gemini.ts`: `MODELO_RESERVA`, `VOZ_RESERVA`, `pedidoAntigo`, `pcmPara48k`, `proximoModelo`.
- `jobs.ts`: `regravarPartida`; `pnpm job regravar-partida` com `PARTIDA`.
