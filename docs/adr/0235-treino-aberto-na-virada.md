# Treino aberto na virada da Temporada

Status: decidido em 31/12/2026. Completa o ADR-0159.

O Treino pedia uma Temporada em Pré-temporada ou em andamento. A T4 encerrou em 30/12 às 18h12 e a
T5 só nasce no dia seguinte, com o Craque da Temporada: nesse intervalo ninguém conseguia treinar.

## Decisões

- O Treino segue a Temporada mais nova, mesmo encerrada. O Aviso "Hora do Treino" também.
- O dia 30/12/2026 não quebra a sequência de quem não treinou, nem a de Ouro, mas não soma um dia
  (`DIAS_SEM_TREINO`). Quem treinou nele abaixo de Ouro quebra a de Ouro normalmente.

## Consequências

- O ganho do dia 30/12 não é devolvido: só a sequência é protegida.
- Outra falha do Treino se resolve com mais uma data em `DIAS_SEM_TREINO`.
- Não é mudança de simulação: VERSAO_SIM não muda.
