# 0203 — Quatro Formações novas na T5, pedidas no Mural de ideias

- Status: proposto (Formações e T5 escolhidas pelo Bruno em 21/12/2026; prévia aguardando aprovação)
- Data: 2026-12-21

## Contexto

No Reels de ideias (ADR-0196), um Técnico pediu mais Formações para "elencos limitados": 3-4-3,
5-4-1, 4-5-1, um 4-3-3 com meia no lugar do volante e 4-2-4. A T4 tem 6 Formações de 11 (ADR-0148).

## Decisão

- Entram 4, só da T5 em diante (`formacoesDoOnze`, `PRIMEIRA_TEMPORADA_COM_FORMACOES_NOVAS`):

  | Formação | ZAG | LAT | VOL | MEI | PON | ATA |
  |---|---|---|---|---|---|---|
  | 4-3-3 (2) | 2 | 2 | 0 | 3 | 2 | 1 |
  | 3-4-3 | 3 | 2 | 0 | 2 | 2 | 1 |
  | 5-4-1 | 3 | 2 | 1 | 1 | 2 | 1 |
  | 4-2-4 | 2 | 2 | 1 | 1 | 2 | 2 |

- O 4-3-3 ofensivo se chama **4-3-3 (2)**, por escolha do dono. O 4-5-1 fica de fora: tem as mesmas
  vagas do 4-3-3, então só mudaria o desenho.
- Nenhuma delas tem Jogada da Formação. Ritmo: +1 no 4-3-3 (2), no 3-4-3 e no 4-2-4; -1 no 5-4-1.
- O ajuste da Nota por Formação (`EXPECTATIVA_DA_FORMACAO`, ADR-0189) foi acertado com
  `scripts/calibrar-formacoes-t5.ts`, em 6 rodadas de 8 mil Partidas, até a Nota média dos titulares
  de cada Posição ficar a até 0,13 da média das 6 da T4. Entram na conta os titulares que saíram:
  contar só quem terminou o jogo esconde as Notas baixas de quem foi trocado.
- O banco aceita as 4 no `postura_formacao_check` (migração 054). Em que Temporada cada uma vale,
  quem decide é o código: na T4, o Técnico que pede uma delas recebe "Formação desconhecida".
- `VERSAO_SIM_T4` 36 e `VERSAO_SIM_T5` 37 (o jogo das 6 da T4 não muda; a paridade segue separando
  T4 de T5 no renderer).

## Consequências

- Entre Times iguais, em 20 mil Partidas, cada Formação vence de 34,8% (3-4-3) a 40,1% (4-1-2-1-2).
  As 4 novas ficam dentro dessa faixa: o 4-3-3 (2) e o 3-4-3 colados no 4-4-2, o mais fraco da T4
  (35,4%); o 4-2-4 e o 5-4-1 no meio.
- O Limite por Posição não muda: nenhuma Formação nova passa da maior vaga de antes.
- Falta anunciar no Reels de novidades da T5.
