# Treino de ouro paga Moedas e abre o Bônus de Ouro

Muda a regra de recompensa da ADR-0159 ("o Treino não dá Moedas"), a pedido do dono.

## Regras

- A Conquista "Treino de ouro" (7 dias seguidos com Ouro) paga 30 Moedas, uma vez só. Quem já tinha o selo recebe na migração 053.
- **Bônus de Ouro:** depois de 7 dias seguidos com Ouro, cada Treino que vale com Ouro ganha 1,5x.
- Um Treino que vale abaixo de Ouro, ou um dia sem treinar, encerra o bônus. Ele volta depois de outros 7 dias seguidos com Ouro (as Moedas não repetem). Prática não conta.

## Considered Options

- **Bônus por 7 dias fixos:** rejeitado pelo dono; o bônus dura enquanto a sequência de Ouro durar.

## Consequences

- O bônus sai do histórico de `treino_sessao`, sem coluna nova. Não muda a simulação (`VERSAO_SIM` não sobe).
