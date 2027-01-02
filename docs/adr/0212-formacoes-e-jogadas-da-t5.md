# 0212 — Formações da T5: quatro novas do Mural de ideias e uma Jogada para cada uma

- Status: aceito; as vagas do 3-4-3 e do 5-4-1 mudaram e entraram mais 6 Formações no ADR-0243 (Formações e T5 escolhidas pelo Bruno em 21/12/2026; "ajuste todas para entrar na
  T5 já certo" em 22/12/2026; prévia em vídeo aprovada em 22/12/2026)
- Data: 2026-12-22 (era o ADR-0203 no branch; renumerado ao juntar com o master)

## Contexto

No Reels de ideias (ADR-0196), um Técnico pediu mais Formações para "elencos limitados": 3-4-3,
5-4-1, 4-5-1, um 4-3-3 com meia no lugar do volante e 4-2-4. A T4 tem 6 Formações de 11 (ADR-0148).
Duas perguntas do dono na revisão: as Formações batem com o futebol de verdade? E por que só três
têm Jogada? Na T4 as Jogadas do 3-5-2, do 5-3-2 e do 4-1-2-1-2 estavam só no texto do site: o motor
de 11 não fazia nada com elas.

## Decisão

- A T5 tem 10 Formações (`formacoesDoOnze(5)`); na T4 continuam as 6 de sempre.

  | Formação | ZAG | LAT | VOL | MEI | PON | ATA | Jogada |
  |---|---|---|---|---|---|---|---|
  | 4-4-2 | 2 | 2 | 2 | 0 | 2 | 2 | Bola na área |
  | 4-3-3 | 2 | 2 | 1 | 2 | 2 | 1 | Um contra um |
  | 3-5-2 | 3 | 2 | 1 | 2 | 0 | 2 | Ligação direta |
  | 4-2-3-1 | 2 | 2 | 2 | 1 | 2 | 1 | Enfiada |
  | 5-3-2 | 3 | 2 | 1 | 2 | 0 | 2 | Cobertura |
  | 4-1-2-1-2 | 2 | 2 | 1 | 3 | 0 | 2 | Tabela |
  | 4-3-3 (2) | 2 | 2 | 0 | 3 | 2 | 1 | Chegada |
  | 3-4-3 | 3 | 2 | 1 | 1 | 2 | 1 | Jogo de ala |
  | 5-4-1 | 3 | 2 | 2 | 0 | 2 | 1 | Contragolpe |
  | 4-2-4 | 2 | 2 | 1 | 1 | 2 | 2 | Blitz |

  (O 3-5-2 e o 5-3-2 têm as vagas da T4; mudam o desenho e a Jogada.)
- **Mais perto do futebol de verdade.** O 4-4-2 da T5 tem dois volantes no meio, em vez de dois meias.
  Por dentro é uma Formação à parte, `'4-4-2 (T5)'`, mostrada como "4-4-2" (`nomeDaFormacaoT4`): o
  desenho e o motor não precisam saber a Temporada. Quem tinha 4-4-2 da T4 salvo cai no 4-4-2 da T5. O
  3-4-3 tem um volante e um meia no meio (antes, dois meias). O 5-4-1 tem dois volantes (antes,
  volante e meia), o que também evita ter as mesmas vagas do 3-4-3.
- O 4-3-3 ofensivo se chama **4-3-3 (2)**, por escolha do dono. O 4-5-1 fica de fora: tem as vagas
  do 4-3-3, então só mudaria o desenho.
- **Uma Jogada por Formação**, sorteada no lance com chance própria (`P.jogadas`), só com
  `regrasT5` (o worker liga em toda Partida da T5). Qualquer Formação faz qualquer Jogada (pedido do
  dono em 22/12/2026), mas a da própria Formação sai bem mais: as outras saem com um quarto da chance
  (`P.jogadaForaDaFormacao`). A Formação do Contragolpe sai assim sempre que recupera; as outras, um
  quarto das vezes. A do Blitz fica sempre exposta atrás; as outras, só quando tentaram o Blitz e não
  roubaram. Algumas Jogadas dependem de quem está em campo: Enfiada (meia e atacante), Chegada (dois
  meias), Ligação direta (o zagueiro lança), Um contra um (ponta) e Jogo de ala (lateral). Quem ataca: Bola na área (cruzamento e cabeceio),
  Um contra um (o ponta corta mais e melhor), Ligação direta (o zagueiro lança; lançamento e corrida
  melhores), Enfiada (o meia acha o atacante, que finaliza), Tabela (criação pelo meio), Chegada (um
  meia infiltra e finaliza), Jogo de ala (o lateral corre o corredor e cruza), Contragolpe (mais
  contra-ataques e recomposição mais difícil para o rival). Quem defende: Cobertura (o zagueiro que
  sobra tenta o desarme quando o atacante passa) e Blitz (rouba mais no ataque, mas o rival tem mais
  contra-ataque).
- O lance guarda a Jogada (`lance.jogada`, com o lado de quem fez). No vídeo, o nome aparece embaixo
  do placar, do lado de quem fez, enquanto o lance dura (como o "pressão!"); o Narrador diz o nome.
  No site, o seletor mostra a Jogada de cada Formação e o que ela faz.
- A T4 não muda: sem `regrasT5` o motor não sorteia nada a mais (300 jogos com o mesmo resultado
  antes e depois). `VERSAO_SIM_T4` 40, `VERSAO_SIM_T5` 43 e `VERSAO_SIM_T6` 45 (a T6 também tem as
  Jogadas). Com `regrasT5` toda Partida da T5 sai com a versão da T5, como já fazia o ADR-0207.
- **Nota.** A T5 tem tabela própria de ajuste por Formação (`EXPECTATIVA_DA_FORMACAO_T5`, ADR-0189),
  acertada com `scripts/calibrar-formacoes-t5.ts` (6 rodadas de 8 mil Partidas com Jogadas) até a
  Nota média dos titulares de cada Posição ficar a até 0,16 da média das 6 da T4 (recalibrada com a Pressão do ADR-0208 já no motor). Entram na conta os
  titulares que saíram: contar só quem terminou o jogo esconde as Notas baixas de quem foi trocado.
- O banco aceita as novas no `postura_formacao_check` (migração 056). Em que Temporada cada uma vale,
  quem decide é o código: na T4, o Técnico que pede uma delas recebe "Formação desconhecida".

## Consequências

- Entre Times iguais (OVR 70, 20 mil Partidas, com Jogadas), cada Formação vence de 36,8% (4-2-4) a
  40,2% (4-1-2-1-2). Na T4 a faixa era de 35,4% a 40,1%.
- Jogadas por jogo de cada Time, somando todas: de 4,8 (5-3-2) a 7,9 (4-3-3 (2)). Cada Formação faz a
  sua mais de duas vezes mais que qualquer outra Formação.
- O Limite por Posição não muda: nenhuma Formação passa da maior vaga de antes.
- Falta anunciar no Reels de novidades da T5.
