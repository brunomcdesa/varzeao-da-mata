# 0183 — Cota da voz sem desperdício

- Status: proposto (branch corte-sem-desperdicio)
- Data: 2026-12-15

## Contexto

Em 15/12/2026 a cota diária dos três modelos do Gemini TTS acabou à tarde. As Partidas 209 (15h) e
210 (16h) ficaram sem narração no Ao Vivo, e a 211 (17h) ficou muda também no Reels. No dia, 138
lotes falharam no corte (ADR-0049), e cada falha é um pedido perdido.

O envelope dos 138 áudios e a duração das 917 falas gravadas no dia mostraram que:

- O primeiro pedido do Reels (24 a 32 falas novas) falhou em todas as Partidas em que deu para
  reconstruir as divisões.
- O que derruba o corte são as falas com várias frases (abertura, fim de jogo, trocas). A pausa
  entre as frases delas (0,5 a 0,9 s) é igual à pausa entre as falas. Dos lotes com 18 falas ou
  mais, deram certo 12 de 19 sem nenhuma fala acima de 6 s e 0 de 18 com pelo menos uma.
- Quando a cota acabava no meio de um lote dividido, as partes já prontas eram descartadas.
- Os áudios que falharam eram guardados dentro da pasta do cache do Actions: 738 arquivos, 8,5 GB.

## Decisão

1. **Fala longa vai sozinha.** Fala com três frases ou mais, ou com 90 letras ou mais, é um pedido
   só dela, sem corte. As curtas vão juntas, até 20 por pedido, no Reels e no Ao Vivo.
2. **Cada parte pronta vai para o cache na hora**, mesmo que o resto do lote falhe.
3. **A mesma fala repetida no roteiro** é pedida uma vez só.
4. **Sem cota, o job não refaz narrações antigas** (ADR-0097): elas esperam a cota voltar, dentro
   das mesmas 48 h.
5. **Os áudios que falharam saem do cache** (pasta `.cache/locutor-falhas`, que não é guardada), e a
   sobra antiga é apagada na primeira execução.

A conferência do corte (`FOLGA_DO_CORTE`) não muda: o risco de áudio trocado continua o mesmo.

## Considered Options

- **Afrouxar a `FOLGA_DO_CORTE`:** rejeitada; as pausas internas e as separações têm o mesmo
  tamanho, e o áudio trocado do ADR-0049 voltaria.
- **Lotes menores para todas as falas:** rejeitada; na simulação com os dados do dia, lotes de 5 a 10
  curtas gastam mais pedidos que lotes de 20.
- **Escolher o corte pela duração esperada de cada fala:** adiada; precisa de uma conferência que
  garanta que nenhuma fala ficou com o áudio de outra.

## Consequences

- Simulação com as falas de 15/12: de 328 para cerca de 200 pedidos (estimativa; a conferir no log).
- `locutor.ts`: `falaLonga`, `montarLotes`, `FALAS_POR_PEDIDO`. `jobs.ts`: `gravarNarracao` devolve
  `OK`, `FALHOU` ou `SEM_COTA`.
- A chave do cache não muda: as falas já gravadas continuam valendo.
