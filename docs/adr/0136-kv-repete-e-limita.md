# ADR-0136: as chamadas ao KV repetem e têm limite ao mesmo tempo

- **Situação:** aceita (01/12/2026).

## Contexto

Em 01/12 o job partida das 14h25 caiu no Corte do jogo das 15h (Partidas 159 e 160). Ao ler os
pedidos do site, `processarPedidosDoSite` abriu cerca de 70 leituras do KV ao mesmo tempo e uma
voltou `KV 401: Authentication error` (código 10000). O token estava certo: o job escalar, na
mesma hora, fez as mesmas leituras sem erro. A Escalação saiu pelo escalar, mas o jogo ficou sem
Reels e sem Narração do Ao Vivo até o job ser disparado de novo à mão.

O cliente do KV não repetia nada, ao contrário do envio ao R2, que já repetia 5xx e 429.

## Decisão

- O cliente do KV faz no máximo `KV_EM_PARALELO` (6) chamadas ao mesmo tempo. As outras esperam
  na fila.
- 5xx, 429, 401 e falha de rede tentam de novo depois de 2 s e de 8 s (as mesmas esperas do R2).
  Outros 4xx falham na hora. Um token errado de verdade falha depois da terceira tentativa.

## Consequências

- Uma rajada de leituras fica um pouco mais lenta (segundos), em vez de derrubar o job.
- Um 401 de token revogado demora uns 10 s a mais para aparecer no log.
