# 0211 — Mundial da Mata

- Status: aceito (prévia das telas aprovada pelo Bruno em 22/12/2026)
- Data: 2026-12-22
- Substitui: ADR-0204 (Supercopa de 4), desfeito antes de valer

## Contexto

O seguidor rato_e.c sugeriu um torneio entre campeões. A primeira versão virou a Supercopa de 4 (ADR-0204). Depois o Bruno preferiu manter a Supercopa como no ADR-0118 (jogo único, campeão da A × campeão da Copa) e criar uma competição nova e rara: o Mundial da Mata. Nele, os Times vão conquistando vagas ao longo das Temporadas.

## Decisão

- **Quando:** a cada 4 Temporadas, nos primeiros dias da Pré-temporada seguinte, antes da Supercopa.
  - A 1ª edição junta os Títulos da T1 à T4 e abre a T5.
  - As seguintes contam T5–T8 (abrindo a T9), T9–T12, e assim por diante (`temMundial`, `cicloDoMundial`).
- **Calendário:**
  - O Mundial ocupa uma fase por dia.
  - A Temporada anda junto: a Supercopa vai para o dia seguinte à Final do Mundial, e a Copa e a Liga vão na mesma proporção. O job do Craque da Temporada soma esses dias ao início.
  - Com 6 Times e a Final da T4 em 29/12: Mundial de 31/12 a 02/01, Supercopa em 03/01 e Copa em 05/01.
- **Vagas:**
  - Entra todo Time com Título no ciclo: Liga ou Série A, Série B, Copa ou Supercopa. Cada Time entra uma vez só.
  - Com menos de 4 campeões, entram os vices desses Títulos, ranqueados do mesmo jeito, até fechar 4.
- **Ranking:**
  - Pontos por Título: Supercopa 4, Série A (ou Liga) 3, Copa 3, Série B 2.
  - Empate: mais Títulos, depois o Título mais recente (na Temporada, a Supercopa vem antes da Copa, e a Copa antes das Séries), depois sorteio com semente fixa por edição.
- **Chave:**
  - Mata-mata de 4, 8, 16 ou 32 Times.
  - Quando sobram vagas, os primeiros do ranking pulam a 1ª fase (folga).
  - Nos confrontos, o melhor enfrenta o pior, e o 1º e o 2º só podem se cruzar na Final.
  - Manda o jogo quem está mais alto no ranking.
  - Jogo único, com pênaltis no empate.
- **Horários:** a Final é às 18h. Nas outras fases, um jogo por hora, terminando às 18h.
- **No banco:**
  - Os jogos ficam no Mata-mata da Temporada que o Mundial abre, com `partida.copa_etapa = 'MUNDIAL'`.
  - Rodadas: 91 é a Final, 92 a Semifinal, 93 as Quartas e 94 as Oitavas.
  - A fase seguinte nasce quando a do dia termina (`avancarMundialPendente`, nos jobs `escalar` e `resumo`).
- **Elenco e Janela:**
  - Joga só o Elenco do fim da Temporada anterior, com o mesmo corte da Supercopa.
  - A Janela segue fechada até o fim da Supercopa, logo depois do Mundial.
- **Cartões:**
  - O vermelho tira o jogador do jogo seguinte do Mundial.
  - Amarelo não pendura, e nada passa para a Copa ou para a Liga.
- **Amistosos e Craque:** não há Amistosos nos dias do Mundial e não há Craque do dia.
- **Prêmio do campeão:**
  - Uma estrela branca brilhante, a mais rara, que fica primeiro na fila do escudo.
  - Um troféu na Carreira.
  - 60 Moedas para quem entrou em campo no Mundial pelo campeão e para o Técnico ativo.
- **Prêmios individuais (no lugar do Craque):**
  - Quatro prêmios: Chuteira de Ouro (gols), Garçom de Ouro (assistências), Muralha de Ouro (desarmes e bloqueios) e Luva de Ouro (menos gols sofridos por jogo no gol).
  - A Luva exige pelo menos 2 jogos no gol; se ninguém tiver 2, vale quem jogou mais. O desempate da Luva é por mais defesas.
  - Desempate dos quatro: menos jogos, depois a maior Nota média. Se ainda empatar, o prêmio é dividido.
  - Cada premiado ganha um troféu na Carreira, aparece na cartela "Prêmios do Mundial" do Resumo da Final e recebe 20 Moedas.
- **Telas:**
  - O Resumo de cada dia mostra placares, a fase de amanhã e, na Final, o campeão e os prêmios.
  - O Reels e o Ao Vivo têm Narrador próprio.
  - O site mostra o Mundial na História da Temporada.
  - A legenda do Resumo da Temporada anuncia o Mundial.
  - Um Reels Programado (`mundial-da-mata`, 28/12/2026 às 19h30, depois da Rodada 9) explica o Mundial: quem já está garantido, as vagas em aberto, os dias, o Elenco que vale e os prêmios. Times e dias saem do banco na hora de gravar.

## Consequências

- A Pré-temporada fica alguns dias maior nos anos de Mundial.
- A T5 começa depois do que estava previsto.
- A Abertura da Temporada (Reels) ainda não mostra o Mundial: fica para quando a T5 for gravada.
