# ADR-0134: a cartela mostra a vaga em que o Jogador jogou

- **Situação:** proposta (branch `vaga-na-cartela`, aguardando aprovação da prévia).

## Contexto

A Nota da Partida é calculada pela vaga que o Jogador ocupou (Fora de posição, ADR-0044, ou a
troca do intervalo, ADR-0061), e a Seleção da Rodada (ADR-0041) agrupa por essa vaga. Os
Candidatos a Craque e o Craque da Rodada, porém, mostravam a Posição do cadastro. Um atacante que
jogou de meia e fez 3 gols tirou Nota 10 e apareceu como "atacante" nos Candidatos, mas na
Seleção concorreu como Garçom. O Matador saiu com outro atacante de Nota menor, e pareceu um
erro.

## Decisão

- As regras não mudam. A Seleção continua pela vaga, e os Candidatos, pela maior Nota.
- As cartelas de Candidatos, do Craque da Rodada e da Seleção mostram a vaga. Quando ela difere
  da Posição do cadastro, a cartela mostra a do cadastro entre parênteses: "meia (é atacante)".
- A vaga do Candidato é a do jogo de maior Nota na Rodada, sem contar os Amistosos. Na Final, os
  Candidatos são pela média da Temporada e continuam com a Posição do cadastro.
- A Narração fala a vaga ("o meia da Onça"), que é o que está na tela.

## Consequências

- Os dados do Resumo ganham `posicaoDeOrigem` (opcional) nos Candidatos, no Craque da Rodada e
  na Seleção.
- O site continua mostrando a Posição do cadastro nos Candidatos; isso pode ser ajustado depois.
