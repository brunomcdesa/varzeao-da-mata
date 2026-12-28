# 0226 — A comemoração do gol em destaque

- Status: aceito (prévia em vídeo aprovada pelo Bruno em 28/12/2026)
- Data: 2026-12-28

## Contexto

As comemorações da Loja passavam rápido: 1 s no 2D, com o boneco pequeno, e 2 s no 3D. O Bruno pediu destaque nas duas visões, sem atrapalhar o jogo, mesmo que a bola demore um pouco mais para voltar a rolar.

## Decisão

- **O jogo espera.** Quem marcou para onde está e comemora por 3,1 s; a saída de bola só sai 4,5 s depois do gol (eram 3 s). O lance seguinte e o apito final também esperam, se couber.
- **A Partida não fica mais longa.** O tempo sai do toque de bola. Resultado, lances e `VERSAO_SIM` não mudam.
- **No 2D, a câmera chega perto** (zoom 2,6) e põe quem marcou na metade da tela que o letreiro deixa livre. Depois volta para a bola. Quem pede menos movimento fica sem o zoom, e quem está seguindo outro Jogador continua com ele.
- **Holofote.** No 2D e no 3D, o resto da tela escurece um pouco, só o nome de quem marcou aparece e, no 2D, ele é desenhado por cima de todos.
- **No 3D**, a câmera vai chegando enquanto ele comemora.
- **Vale para todo gol, com ou sem Item**, no Ao Vivo, no Replay e no Reels, e só nas Partidas da T5 em diante: as antigas já têm narração gravada no tempo delas.
- Quem acabou de marcar não rouba a bola na saída: vai o meia mais à mão.

## Consequências

- No Reels, a comemoração ocupa mais do tempo que o gol já tinha; o vídeo não fica mais longo.
- Comemoração nova precisa ficar boa em cerca de 3 s.
