# Janela aberta entre uma Temporada e outra

Status: decidido em 01/01/2027. Muda os ADRs 0118 e 0211. O eliminado do Mundial sai da trava no ADR-0238.

A Janela só abria no fim da Supercopa. Com o Mundial, isso deixou todos os Times fechados por dias e
sobrou pouco mais de um dia de Janela antes da Copa da T5.

## Decisões

- A Janela abre quando a Temporada nova nasce e vai até o Corte do primeiro jogo da Copa, como antes.
- Só os Times do Mundial e da Supercopa ficam travados: ninguém entra nem sai deles até a Supercopa
  acabar (o fim do Ao Vivo dela). Vale para Transferência, Pedido, Convite, Troca casada e Fila.
- Os Times do Mundial saem do ranking, não dos jogos: quem folga na 1ª fase também fica travado, e
  quem foi eliminado continua travado até a Supercopa acabar.
- Continua uma troca por Jogador na Janela, sem gastar a do turno. O aceite do Técnico, o Limite por
  Posição e o teto do Elenco não mudam.
- Troca de Técnico e volta do Técnico a jogar continuam só depois da Supercopa.

## Alternativas

- Abrir para os 20 Times: um Jogador poderia entrar num Time do Mundial no meio da disputa.
- Manter fechado para todos: a Janela ficava curta demais.

## Consequências

- `liga.json` troca `trocasFechadasAteASupercopa` por `travaDaSupercopa` (Times e hora do jogo).
- Não é mudança de simulação: VERSAO_SIM não muda.
