# Postura, Bônus tático e Ritmo com onze em campo

Status: aceito pelo Bruno em 16/12/2026. VERSAO_SIM_T4 30 e VERSAO_SIM_T5 31. Vale a partir do próximo jogo escalado.

## Contexto
Onça 0 × 1 Capivara (Amistoso de 16/12): a Onça, na Ofensiva, pareceu só trocar passes. Ela teve 13 dos 16 lances, mas o jogo tirou Ritmo 7 (de 6 a 34) e o tempo entre os lances virou toque de bola. A análise achou:
- O Bônus tático (ADR-0158) nunca foi levado para o motor do onze (ADR-0160): nenhum Técnico recebeu na T4.
- A Ofensiva só aumentava os lances dos dois Times; não fazia o Time dela atacar mais.

## Decisão
- **Bônus tático:** +0,02 em todo duelo no motor do onze, nas três Posturas e nos dois lados. Com a Partida longa vale uns 7 pontos de chance de vitória (na T3, 3 a 4). O Bruno preferiu manter o +2 a reduzi-lo.
- **Postura mexe na posse:** Ofensiva +0,06, Defensiva −0,06. Em troca, a Ofensiva sofre mais contra-ataques (+0,15) e cada ataque do rival é mais perigoso (+0,065); a Defensiva, o contrário (−0,10 e −0,06).
- **Ritmo mínimo 14** (era 6): nenhuma Partida com menos de uns 22 lances.
- **Fixar em Amistoso gasta a vez** de "um a cada dois jogos" (ADR-0111), e a vez vale no Amistoso. Muda o ADR-0129.
- **Narrador:** com chutes iguais, diz que os dois chutaram igual, e não que o rival "criou mais".

## Calibração
`scripts/calibrar-postura-onze.ts`, 6.000 Partidas por par, 70 × 70, 4-4-2:

| Postura | Ataques | Gols | Vence / perde | Com o bônus |
|---|---|---|---|---|
| Ofensiva × Equilibrada | 21,3 × 16,9 | 2,4 × 2,4 | 37,3 / 38,5 | 44,4 / 31,0 |
| Equilibrada × Defensiva | 19,9 × 15,4 | 1,4 × 1,3 | 36,2 / 34,5 | 43,3 / 27,8 |
| Defensiva × Ofensiva | 14,1 × 22,6 | 1,8 × 1,8 | 37,5 / 36,9 | 44,3 / 30,6 |

Sem o bônus, nenhuma Postura vence mais que a outra: muda o jeito do jogo.
