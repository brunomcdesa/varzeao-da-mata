# ADR-0188: Nota de quem faz muitos gols

- Status: aceito
- Data: 2026-12-15

## Contexto
No dia 15/12/2026, um atacante fez 4 gols e ficou com Nota 9,9, atrás de um ponta com 2 gols e Nota 10,0.
Um seguidor estranhou e o dono concordou. A conta estava certa, mas cinco corridas ganhas (0,25 cada)
valiam mais que um gol (1,2), e do atacante já se espera mais. Em 6 mil Partidas simuladas, quem fazia 4 gols ou
mais ficava atrás de alguém com até 2 gols em 14% dos casos, em grupos de 8 Partidas.

## Decisão
- Cada gol a partir do 3º vale 0,5 a mais na Nota (`golDoTerceiroEmDiante`).
- Corrida ganha vale 0,15 (era 0,25).
- A expectativa de LAT, PON e ATA foi ajustada para a Nota média de cada Posição continuar igual.
- Com Nota igual, o Candidato a Craque e o melhor em campo com mais gols ficam na frente.
- Só a T4 em diante (onze em campo): `VERSAO_SIM_T4` 27, do próximo jogo escalado em diante. A 26 já
  está reservada para a T5.

## Consequências
- Os 14% caem para cerca de 2%. Os dois casos do dia dariam 10,0 (4 gols) e 9,9 (2 gols).
- Notas 10 ficam um pouco mais comuns (de 9 para 12 a cada 100 Partidas).
- A Nota parcial decide as trocas das janelas, então a mesma semente pode dar outra Partida na versão nova.
- Notas, Candidatos e votações já publicados não mudam.

## Alternativas descartadas
- Só o bônus: cai para 3% sem mexer nas corridas.
- Gol valendo 1,5 para todos: cai para 5%, com bem mais Notas 10.
