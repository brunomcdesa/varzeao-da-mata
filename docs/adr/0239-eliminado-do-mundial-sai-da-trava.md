# Eliminado do Mundial sai da trava

Status: decidido em 01/01/2027. Muda o ADR-0237.

Os Times do Mundial ficavam travados até a Supercopa acabar, mesmo depois de eliminados. Sem jogo
pela frente, a trava não protegia nada.

## Decisões

- O Time eliminado do Mundial volta a trocar Jogadores no fim do Ao Vivo do jogo que o eliminou. Antes
  disso, não: a liberação entregaria o resultado.
- No fim do Ao Vivo da Final, todos os Times do Mundial são liberados, até o campeão.
- Os dois da Supercopa seguem travados até ela acabar, eliminados do Mundial ou não.

## Consequências

- Quem sai de um Time eliminado não entra num que segue no Mundial: o destino continua travado.
- `liga.json`: `travaDaSupercopa` ganha `daSupercopa`.
