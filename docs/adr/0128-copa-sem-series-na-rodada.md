# ADR-0128 — Na Copa, a Rodada não separa os jogos por Série

## Contexto
Com Série B (ADR-0017), a tela da Rodada separa os jogos do dia em "Série A" e "Série B" e o
destaque mostra "· Série X". Na Copa (ADR-0088), os Times das duas Séries se cruzam numa chave
só, e a separação por Série ficava confusa (Sagui × Gesouro aparecia como "Série B").

## Decisão
Os jogos do dia só aparecem separados por Série fora da Copa. No dia da Copa, a lista é uma só,
por horário, e o destaque não mostra a Série nem o atalho "No mesmo horário, na Série". No dia da
Copa, a Rodada também não mostra a Tabela de classificação: fica só o link "Tabela completa e
critérios".

## Consequências
Regras em `separaPorSerie` e `ehDiaDaCopa` (`packages/site/src/calendario.ts`), com teste.
