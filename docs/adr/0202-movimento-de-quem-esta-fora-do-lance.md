# 0202 — Movimento de quem está fora do lance

- Status: aceito (prévia em vídeo aprovada pelo Bruno em 21/12/2026)
- Data: 2026-12-21

## Contexto

Na tabela, no drible e no lançamento, quem não estava na jogada só balançava, subia ou recuava com o bloco e fechava um pouco na bola. Ninguém pressionava o portador, ninguém se oferecia para o passe e a cobertura era só do zagueiro.

## Decisão

- **Só visual e só na T5 com onze em campo.** O resultado do jogo não muda e `VERSAO_SIM_T5` não sobe. A T4, as Temporadas antigas e o motor de 7 ficam como estão.
- Nos estilos de jogada TABELA, INDIVIDUAL, CHUTE_DE_LONGE e LANCAMENTO, entre quem ficou de fora da coreografia (sem trajetória própria, fora o goleiro), os dois mais perto de quem conduz:
  - **Defesa:** o mais perto pressiona o portador (no drible, com mais força) e o segundo faz a cobertura, entre a bola e o gol.
  - **Ataque:** os dois se oferecem para o passe, à frente e ao lado do portador, longe dele. Na bola longa (lançamento e chute de longe), vão à área.
- Vale igual no Ao Vivo, no Replay e no Reels, que usam a mesma coreografia (`Timeline`).
- **Como a T5 é separada da T4:** a T4 e a T5 sobem de versão juntas, a T4 em número par e a T5 em ímpar (28/29, 30/31, 32/33, 34/35). `temMovimentoDaT5` usa `versaoSim >= 29`, ímpar, com 11 em campo. Se essa paridade mudar, a regra precisa ser revista.

## Consequências

- O chute de longe não aparece no motor de onze (em 7 jogos de prévia só saíram tabela, drible e lançamento); o movimento já está pronto para ele.
- Duas entregas seguem este ADR: o duelo no passe da tabela (regra, com calibração) e a Pressão (escolha nova do Técnico), cada uma com ADR próprio.
- Prévia: `packages/renderer/scripts/previa-movimento.ts` (quadros) e `previa-movimento-video.ts` (vídeo antes e depois).
