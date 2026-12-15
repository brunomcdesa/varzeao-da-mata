# ADR-0180: Ranking da Copa

- Status: aceito
- Data: 2026-12-15

## Contexto
Na Copa de 20 (ADR-0093), quem passa da Fase do Clássico vai direto às Quartas ou à Repescagem pela
campanha na Temporada anterior. O site só dizia "7º do Clássico", sem mostrar a ordem nem o critério.

## Decisão
- A aba da Copa ganha o Ranking da Copa, entre a Fase do Clássico e a Repescagem, com a regra escrita.
- Durante a Fase do Clássico, mostra os 20 Times na ordem da campanha e o destino de cada um se vencer:
  "Direto às Quartas" ou "Repescagem" só quando nenhum resultado muda isso; senão, os dois.
- Depois dela, só os 10 que passaram, do 1º ao 10º. A chave usa esses lugares ("7º do ranking").

## Consequências
- A ordem é a mesma conta do worker (`ordemDaTemporadaAnterior`), feita no site com a tabela da História.
