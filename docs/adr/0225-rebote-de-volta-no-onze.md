# 0225 — Rebote de volta no onze

- Status: aceito (2026-12-28, com o OK do Bruno)
- Data: 2026-12-28

## Contexto

O Rebote nasceu na T3 (ADR-0094), no motor de 7. O motor do onze, da T4 em diante, não tinha a regra: em 1.000 jogos simulados não saía nenhum. Nenhuma ADR tirou o Rebote; ficou esquecido na troca de motor.

## Decisão

- Com as regras da T5 em diante, a defesa do goleiro com a bola rolando solta a bola em 28% das vezes, como na T3. Pênalti, falta direta e escanteio não geram Rebote, e um Rebote não gera outro.
- Um atacante (mais vezes o centroavante, depois ponta e meia) disputa a sobra com um zagueiro: Finalização × Defesa. Se ganha, chuta de novo, sem assistência. Se perde, a zaga afasta e conta desarme.
- Quando sai Rebote, a defesa não vira escanteio.
- Para a média de gols não subir, todo chute com a bola rolando perde 0,02 de chance.
- `VERSAO_SIM_T5` sobe para 51 e a da T6 para 53. A T4 joga igual.

## Medição

25 mil jogos (`packages/sim/scripts/calibrar-rebote.ts`), sem e com o Rebote:

| | Sem | Com |
|---|---|---|
| Gols por jogo | 5,06 | 5,06 |
| Rebotes por jogo | 0 | 1,38 |
| Gols de rebote por jogo | 0 | 0,17 |
| Jogos com Rebote | 0% | 75% |
| Defesas por jogo | 6,27 | 6,70 |
| Escanteios por jogo | 1,91 | 1,72 |

A Nota média do goleiro sobe 0,1 (mais defesas); as outras Posições mudam até 0,04.

## Consequências

- Vale para o próximo jogo escalado; Replays antigos não mudam.
- A Narração é a da T3. O desenho é novo (pedido do Bruno na prévia): o goleiro **nunca segura** a bola do Rebote. Ele espalma, a bola voa para longe dele e cai na área, no caminho do atacante, que já vem correndo junto com o zagueiro. O chute (ou o chutão da zaga) sai na hora, e tudo se resolve em cerca de 3 s de Ao Vivo depois da defesa.
- No site, gol de rebote não aparece com passe nem conta assistência para quem chutou antes.
