# ADR-0141: no Rebote a bola não fica parada esperando

- **Situação:** proposta (02/12/2026), no branch `rebote-mais-natural`, esperando a prévia ser aprovada.

## Contexto

Nos jogos da Copa, o Rebote (ADR-0094) parecia estranho. O goleiro soltava a bola e ela ficava
parada na área por muito tempo. Os zagueiros estavam perto e ninguém ia nela, e o atacante que
ficava com a sobra vinha lá do meio-campo.

Medindo em 300 Partidas da T3 (365 Rebotes depois de uma defesa):

- a bola ficava parada, em média, 67 s de jogo (cerca de 3,3 s no Ao Vivo) antes de alguém tocar nela;
- quando o Rebote começava, o atacante estava a 0,3 campo da bola;
- da defesa até o primeiro toque passavam 83 s de jogo.

Havia três causas, todas no desenho (a simulação estava certa):

1. O Rebote tinha uma janela de jogada inteira (150 s de jogo). A sobra só precisa de poucos segundos.
2. No fim da defesa, os dois Times recuavam para a formação. O lance seguinte começava do zero, com
   todo mundo longe da área.
3. Na coreografia do Rebote, o atacante e o zagueiro esperavam antes de sair para a bola, que
   ficava parada até 42% da janela.

## Decisão

- A janela do Rebote passa a ter 40% de uma jogada (`PESO_DO_REBOTE`). O que sobra vira toque de
  bola antes do grupo de lances, como já acontecia.
- Quando o lance seguinte é Rebote, ninguém recua no fim da defesa. No Rebote, o bloco já começa
  adiantado.
- O atacante e o zagueiro que vão disputar a sobra saem correndo assim que o goleiro espalma
  (`F_REACAO_REBOTE`): o atacante pelo lado do campo, o zagueiro pelo lado do gol.
- A bola espalmada continua rolando até alguém chegar nela (`F_TOQUE_REBOTE`) e nunca fica parada.
  No gol, na defesa ou no chute para fora, o atacante toca primeiro, o zagueiro chega atrasado no
  carrinho e o outro zagueiro fecha o caminho do gol. Quando a zaga afasta, o zagueiro chega
  primeiro, protege a bola e dá o chutão, e o atacante chega atrasado no carrinho.
- A Trave continua igual: nela, a bola volta para o goleiro e não há sobra (a simulação não tem
  Rebote depois da Trave).

## Consequências

- Na mesma medição, a bola não fica parada nenhuma vez antes do primeiro toque, o atacante começa
  o Rebote a 0,04 campo da bola e o toque vem 34 s de jogo depois da defesa (cerca de 1,7 s no Ao Vivo).
- Só muda o desenho, não a simulação: placar, autores e notas são os mesmos e a `VERSAO_SIM` não
  muda. O Replay das Partidas da T3 já jogadas passa a mostrar o Rebote novo.
