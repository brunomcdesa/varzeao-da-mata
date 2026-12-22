# 0210 — Intervalo e Prorrogação

- Status: aceito (prévia aprovada pelo Bruno em 22/12/2026)
- Data: 2026-12-22

## Contexto

Até a T5 o jogo não para: aos 45' o Locutor avisa e as trocas acontecem com a bola rolando. O empate num jogo eliminatório vai direto para os pênaltis. O Bruno pediu Intervalo e Prorrogação.

## Decisão

- **Quando:** a partir da T6 (`PRIMEIRA_TEMPORADA_COM_INTERVALO`). As Partidas até a T5 não mudam. O Mundial de dezembro de 2026 abre a T5 e joga sem; o seguinte abre a T9 e já entra.
- **Intervalo:** em todo jogo, pausa de 30 s no Ao Vivo com uma cartela: placar, números do 1º tempo, gols, trocas e a Postura que muda. No Reels, a mesma cartela por 3 s.
- **Prorrogação:** todo jogo eliminatório (fase `MATA_MATA`: Copa, Supercopa e Mundial da Mata) empatado nos 90 minutos tem mais 2 × 15 minutos, no ritmo normal do Ao Vivo. Os pênaltis só vêm se ela também terminar empatada. Amistoso e Fase de Liga não têm.
- **Mundial da Mata:** segue a mesma regra e as mesmas telas, pela Temporada da Partida. Sem código próprio: basta a Partida usar a fase `MATA_MATA`.
- **Lados:** os Times trocam de lado no 2º tempo e em cada tempo da Prorrogação. A Timeline calcula tudo com o mandante atacando para cima e gira o campo na saída.
- **Postura pelo placar:** em cada parada, a partir da Postura do Corte, quem está perdendo sobe um degrau (Defensiva → Equilibrada → Ofensiva) e quem ganha por 2 ou mais desce um. É automático, para todos os Times. O Bônus tático continua pelas Posturas do Corte.
- **Pressão final:** na Prorrogação, só depois do minuto 110.
- **Sem** troca extra e sem cansaço na Prorrogação (o Bruno não quis).
- **Placar:** os gols da Prorrogação entram no placar final (Palpite, Moedas, artilharia). A Chance de vitória continua sendo a dos 90 minutos.
- **Duração do Ao Vivo:** 8 min 30 s na Liga e 13 min nos jogos eliminatórios. É fixa, para não entregar que o jogo empatou.
- **Versão:** `VERSAO_SIM_T6` = 41. É ímpar, como a T5, para manter o movimento de quem está fora do lance (ADR-0202).

## Medição (4.000 jogos entre Times iguais, 4-4-2, Posturas Equilibradas)

| | T5 | T6 |
|---|---|---|
| Gols nos 90 minutos | 4,11 | 4,34 |
| Jogos com 8 gols ou mais | 4,8% | 7,2% |
| Empates nos 90 minutos | 23,7% | 23,3% |
| Jogos eliminatórios que vão aos pênaltis | 23,7% | 10,0% |

A Postura pelo placar é a única mudança nos 90 minutos. A Prorrogação tem 1,3 gol em média.

## Consequências

- As listas de jogos, a chave e o Resumo mostram só o placar final, sem a marca "na prorrogação". Ela aparece na página da Partida e no Reels.
