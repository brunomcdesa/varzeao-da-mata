# 0158 — Números do jogo (Estatísticas da Partida) na T4

- Status: aceito (dono, 08/12/2026). Vale a partir da T4; nada muda na T3. Prévia aprovada antes de ir ao master. A barra da Chance e a fala do favorito saíram no ADR-0209.
- Data: 2026-12-08

## Contexto

Na Rodada 4 da T3, Jacaré × Preguiça (Partida 125) terminou 0×0 com o Jacaré tendo 57% de Chance de vitória (empate 24%, Preguiça 19%). Um seguidor achou "bizarro". Não era bug: o Jacaré chutou 8 vezes contra 2 e o goleiro da Preguiça fez 5 defesas (nota 8). Com essas Escalações, o motor dá 0×0 em cerca de 3% dos jogos. O Reels e o site mostram os melhores momentos e o placar, mas nada mostra o domínio de um lado.

## Decisão

1. **Conta pelos lances** (`estatisticasDaPartida` em `@liga/shared`): chutes (gol, defesa, para fora ou bloqueado; o drible desarmado não conta), chutes no gol (gol ou defesa) e defesas do goleiro de cada Time, no tempo normal. A simulação não muda (sem nova `VERSAO_SIM`).
2. **Reels:** cartela **Números do jogo** (trecho `NUMEROS` do Roteiro, 3 s, estica se a fala precisar) logo antes do "Fim de jogo": placar, as três linhas com barras nas cores dos Times e, quando o favorito não venceu, a barra da Chance de vitória.
3. **Narrador:** quando o favorito (o lado com mais Chance de vitória; chances iguais não têm favorito) empata ou perde, explica na cartela com o que ela mostra: muitos chutes e o goleiro rival com 3 defesas ou mais ("Mas o goleiro da Preguiça fez 5 defesas e fechou o gol!"), pouca pontaria, ou o rival que criou mais. Quando o favorito vence, a cartela passa sem fala.
4. **Site:** bloco "Números do jogo" no Replay, embaixo da Linha do tempo, só com a Partida encerrada.
5. **Só a partir da T4** (`temEstatisticasDaPartida`): o worker marca `estatisticas` no vídeo e na Partida pública.

## Considered Options

- Só estatísticas, sem fala: rejeitada; o Reels não explicaria o resultado.
- Selo de Paredão para o goleiro com 4 defesas ou mais: fora por enquanto.
- Na T3 já: rejeitada pelo dono; entra com as novidades da T4.

## Consequences

- O Reels da T4 fica cerca de 3 s mais longo; o teto do Reels já conta a cartela.
- O Ao Vivo do site não tem a cartela; o bloco fica no Replay.
