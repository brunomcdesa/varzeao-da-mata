# ADR-0138 — Rodízio dos Amistosos

## Contexto
No dia 01/12, Tucano × Arara fez Amistoso; no dia 02/12, de novo. Pelo ADR-0129, o Clássico
entrava primeiro sem olhar a regra de não repetir o último adversário. A ideia do dono é
rotatividade: cada dia, adversários diferentes.

## Decisão
- O Clássico só tem prioridade se os dois ainda não se enfrentaram na Temporada, em jogo nenhum
  (Copa, Liga ou Amistoso). Na Copa da T3, as Oitavas já são os Clássicos, então nos dias seguintes
  eles entram no sorteio como qualquer par.
- Os outros pares saem do sorteio (semente fixa) que menos repete: entre até 300 sorteios, fica o
  de menor custo. Último adversário pesa 1000, cada Amistoso já feito entre os dois pesa 10 e cada
  jogo entre eles na Temporada pesa 1.
- Comando do dono `pnpm liga refazer-amistosos` (workflow `refazer-amistosos`): apaga os Amistosos
  de um dia e cria de novo com o rodízio, só se todos ainda estão antes do Corte do primeiro. Sem
  `--gravar`, só mostra. Presença, Palpite e escolhas feitas para eles são apagadas junto.

## Consequências
- Vale para os dias criados daqui em diante. Os Amistosos de 02/12 foram refeitos pelo comando.
