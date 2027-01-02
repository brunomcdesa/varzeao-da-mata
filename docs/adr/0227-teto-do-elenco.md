# 0227 — Teto do Elenco: a média da Liga mais 4

- Status: aceito (pedido do dono)
- Data: 2026-12-28

## Contexto

A ADR-0171 tirou o equilíbrio de Elencos e deixou só o Limite por Posição, que aceita até 30 Jogadores num Time. Em 14 dias a Onça chegou a 24 e o Tucano a 22, enquanto o Tatu tinha 7 e o Gato 8. Times pequenos jogam com Jogador da Base ou gente fora de posição.

## Decisão

1. Da T5 em diante, cada Time tem um teto: a média de Jogadores por Time, arredondada, mais 4. Com 281 Jogadores em 20 Times, dá 18. O teto sobe sozinho quando a Liga cresce.
2. **Inscrição:** pedido para um Time no teto, ou com a Posição cheia, vai para outro Time na mesma Posição, em qualquer Série. Recebe primeiro quem **não tem ninguém na Posição e tem o menor Elenco**; sem nenhum assim, o de menor Elenco. O novato recebe a resposta explicando.
3. **Transferência** (também Pedido e Convite aceitos): para um Time no teto não acontece, não gasta a troca e a resposta cita até 4 Times que mais precisam daquela Posição, na mesma ordem.
   O Convite de um Time no teto nem nasce, e a resposta de Pedido ou Convite que cai diz que o Elenco está completo (2027-01-02).
4. **Exceção:** Time no teto ainda recebe na Posição em que não tem ninguém.
5. **Fila de espera** de um Time no teto espera, com o lugar guardado.
6. Não muda: Troca casada, mudança de Posição no próprio Time e mudança feita à mão pelo dono. Ninguém sai do Time por causa do teto.

Substitui a ADR-0171 da T5 em diante.

## Alternativas

- **Diferença para o menor Time (ADR-0164):** descartada. Um único Time vazio trava todos, e a folga de 11 era grande demais.
- **Impedir a saída de Time com 11 ou menos:** não entrou. Protege os Times pequenos, mas prende quem quer sair.
