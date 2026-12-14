# ADR-0167: Avisos pessoais valem por um dia e coleta mais rápida

**Status:** proposto (14/12/2026)

## Contexto

Avisos de Pedido não chegavam e os de jogo atrasavam. A coleta relia cerca de 600 comentários um a
um, passava de 10 minutos e era cancelada antes de marcar que havia Aviso pessoal. Na borda, um
Aviso de jogo no mesmo minuto descartava os pessoais, e todos venciam em 10 minutos.

## Decisão

- Comentários que dariam REPETIDO são pulados com uma consulta só, e o site sobe 8 arquivos por vez.
- A marca de Aviso pessoal é gravada logo que ele entra na fila.
- O Aviso pessoal vale por 24 horas; o de jogo continua valendo 10 minutos.
- A borda manda até 200 Avisos por minuto, 6 por vez (plano Workers Paid).
