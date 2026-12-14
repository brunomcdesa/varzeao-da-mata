# 0170. OVR pesa as 8 Habilidades

Data: 14/12/2026

## Contexto
No ADR-0148 cada Posição pesava só algumas Habilidades no OVR, e a tela do Jogador só mostrava essas.

## Decisão
- As 8 Habilidades contam no OVR de todas as Posições, cada uma com seu peso (`PESOS_OVR_T4`).
- A tela do Jogador mostra as 8; o card pequeno e a comparação mostram as 4 que mais pesam.
- Ninguém perde OVR: a diferença entra em todas as Habilidades de quem já joga (migração 051).
- VERSAO_SIM_T4 25. Partidas já jogadas não mudam.

## Consequências
- O "+N desde a estreia" das Habilidades inclui o ajuste da migração (1 ou 2 pontos).
