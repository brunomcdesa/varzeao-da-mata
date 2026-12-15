# 0093 — Expansão por lotação: 10 Times por Série

- Status: aceito
- Data: 2026-11-20

## Contexto

Com o Limite por Posição (2 goleiros e 4 por posição, ADR-0080), cada Time tem 14 vagas, e os 16 Times da T3 somam 224. Se a Liga lotar, quem quiser entrar não terá Time nem Posição. A ideia é crescer só se a procura justificar.

## Decisão

- **Gatilho:** 90% das vagas ocupadas (cerca de 202 de 224 Jogadores) no fim da Fase de Liga. Conferido no fim de toda Temporada, a partir da T3; a expansão vale para a Temporada seguinte e é anunciada no Resumo da Temporada.
- **Como cresce:** entram 4 Times novos na Série B (nomes e temas a definir quando acontecer). Naquela virada ninguém cai da A e 2 sobem da B, e as duas Séries ficam com 10 Times. Depois, volta o 2 sobem e 2 descem.
- **Clássicos dos novos:** dois para cada Time, em quadrado entre eles (Novo1×Novo2 e Novo3×Novo4 como primeiros; Novo1×Novo3 e Novo2×Novo4 como segundos). Nenhum Time antigo ganha Clássico novo.
- **Elencos:** as novas Inscrições vão primeiro para os Times novos, respeitando o Limite por Posição. Veteranos podem trocar de graça para um Time novo na Janela, e quem começa num Time novo ganha o título de Fundador. Ninguém é remanejado à força.
- **Calendário:** turno único de 9 Rodadas por Série, 10 jogos por dia, um por hora das 9h às 18h.
- **Copa com 20 Times** (em 3 dias; desde o ADR-0178, em 5, uma etapa por dia):
  - dia 1, Fase do Clássico: os 10 primeiros Clássicos (os 8 segundos Clássicos do ADR-0066 e os 2 primeiros pares dos novos);
  - dia 2, Repescagem e Quartas: os 4 vencedores com pior campanha na Temporada anterior (Time novo conta como o pior) fazem 2 jogos, e os 2 vencedores se juntam aos outros 6 nas Quartas, no mesmo dia;
  - dia 3, Semifinais e Final.

## Considered Options

- **Só 2 Times novos:** rejeitada. Com ninguém caindo e 2 subindo, a A ficaria com 10 e a B com 8.
- **Os 8 Times guardados (Quati, Gambá etc.):** rejeitada. O dono prefere Times novos, definidos na hora.
- **Rebalanceamento forçado, como na T2:** rejeitada. Mexe em quem não pediu.
- **Dois Grupos de 5 por Série:** rejeitada. Cada Time jogaria pouco.
- **Copa só com 16:** rejeitada. Deixaria 4 Times de fora.

## Consequências

- A Temporada passa de cerca de 9 para cerca de 11 dias, mais os 3 da Copa.
- 10 jogos por dia aumentam o uso diário da voz do Gemini em cerca de 25%; antes de implementar, é preciso conferir se o cache de falas mantém o uso dentro da cota.
- Os 8 Times guardados continuam guardados.

## Implementação (T3)

- Os 4 Times novos são Gato, Rato, Escorpião e Aranha (nomes sugeridos por Jogadores na DM), com os Clássicos do Gato e Rato, do Veneno, da Noite e do Porão.
- O gatilho é conferido no fim da Fase de Liga (antes das Semifinais): 90% das vagas da Série A e B ocupadas (202 de 224). Fica marcado em `temporada.expansao` e vale para a Temporada seguinte.
- Na Repescagem e nas Quartas, "campanha na Temporada anterior" é a ordem da tabela da Série A seguida da tabela da Série B; Time que não jogou a anterior fica no fim.
- A chave do site mostra as vagas da Repescagem e das Quartas pela colocação ("7º do Clássico") até os jogos existirem.
- **Prioridade na Inscrição:** sai da regra de equilíbrio de Elencos que já existe. Os Times novos começam vazios, então o pedido para um Time com 5 ou mais Jogadores acima do menor Elenco vai para um deles (respeitando o Limite por Posição), com uma resposta que diz que é um Time novo.
- **Fundador:** quem entra num Time novo, pela Inscrição ou pela troca, até o Corte do primeiro jogo da Temporada de estreia dele. Quem já era Fundador de outro Time mostra o selo mais recente.
- **Troca de graça:** no mesmo período, a troca para um Time novo fica marcada como `gratis` e não gasta a troca da Janela nem a da Temporada.
- **Anúncio:** a legenda do Resumo da Temporada que marcou a Expansão diz quais Times entram e como ficam as Séries.
- **Séries de 10:** a Inscrição usa a regra das duas Séries (Limite por Posição em todos os Times); a regra da Série A de 16 vale só sem Série B (T2).
- **Disparo automático (corrigido em 15/12/2026):** o relógio da borda, os Avisos do App e os crons de reserva usam `HORAS_DE_JOGO` (9h às 18h, no shared). No primeiro dia da Copa da T4 eles ainda eram das 11h às 18h, e os jogos das 9h e das 10h não foram disparados. Um teste garante que todo horário do calendário está na lista.
