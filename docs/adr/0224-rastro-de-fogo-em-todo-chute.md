# 0224 — Rastro de fogo em todo chute

- Status: aceito (2026-12-28, prévia aprovada pelo Bruno)
- Data: 2026-12-28
- Muda: ADR-0155 (só no chute que vira gol)

## Contexto

O Rastro de fogo custa 200 Moedas e só aparecia no chute que vira gol. Quem comprou e não marcou nunca mostrava o Item.

## Decisão

- O fogo aparece em **todo chute a gol** (e cabeceio) de quem tem o Item: gol, defesa, trave, fora e bloqueio, com a bola rolando ou parada. Passe não tem fogo.
- No gol, o fogo é maior.
- No 3D, o fogo aparece também no chute fraco; o rastro branco continua só na bola rápida.
- O Encaixe passa de "Rastro do gol" para **"Rastro do chute"**. O código do Item não muda: quem já tem continua com ele.

## Alternativas

- **Também no passe forte:** rejeitada. O fogo perde a ligação com o chute.
- **Sempre que a bola está com o dono:** rejeitada. Polui a tela com vários donos em campo.

## Consequências

- O estado do quadro troca `golDe` por `chute` (quem chutou e se vira gol), usado pelo 2D e pelo 3D.
- Antes o fogo podia pegar também os passes fortes da jogada do gol no 2D; agora começa no chute.
- A disputa de pênaltis continua sem rastro nenhum, como antes.
- Só visual: a `VERSAO_SIM` não sobe. Replays antigos também passam a mostrar.
