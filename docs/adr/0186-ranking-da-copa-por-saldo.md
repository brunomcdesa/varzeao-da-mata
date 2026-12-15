# ADR-0186: Ranking da Copa por saldo de gols no Clássico

- Status: aceito
- Data: 2026-12-15

## Contexto
Na Copa de 20, a Fase de Liga da Temporada anterior decidia quais vencedores iam direto às Quartas
(ADR-0093, ADR-0180). O dono achou injusto: o Time ganhava em campo e ia à Repescagem pelo passado, e
Time novo ia sempre. Na Champions, a vaga direta sai da campanha na própria competição.

## Decisão
- Da T5 em diante, os 10 vencedores são ordenados pelo saldo de gols no Clássico, depois por gols
  marcados e, no fim, por sorteio. Vitória nos pênaltis conta saldo zero.
- Os 6 primeiros vão direto às Quartas; os outros 4 jogam a Repescagem (7º × 10º e 8º × 9º). Os
  confrontos das Quartas seguem a mesma ordem. A Copa continua em 5 dias (ADR-0178).
- O sorteio é uma conta feita com os placares dos 10 Clássicos: só dá para saber depois do último jogo, e
  o site e o worker chegam ao mesmo resultado.
- A Copa da T4 termina com a regra antiga.
- No site (já na T4), o Ranking sai do meio da chave e ganha uma subaba: Chave | Ranking (ADR-0103). A
  Chave abre primeiro, e a Repescagem tem o atalho "Ver o Ranking". A regra curta fica à vista e o
  critério da ordem abre num toque. No computador, sem subabas, o Ranking vem depois da chave.

## Alternativas
- Melhores perdedores: nenhum vencedor jogaria a mais, mas quem perdeu poderia ser campeão.
- Sorteio dos 4 da Repescagem: só sorte.
- Fase de grupos: mais jogos para todos, mas acaba a Fase do Clássico e a Copa vai a 6 dias.

## Consequências
- Um jogo só decide: uma goleada vale muito. Os primeiros jogos do dia quase sempre "dependem".
- O Reels de Partida já conta o placar dele para dizer o destino (ADR-0182).
