# ADR-0189: Nota mais justa (cartão, Formação e zagueiro)

- Status: aceito
- Data: 2026-12-15

## Contexto
Depois do ADR-0188, o dono pediu para procurar outras falhas na Nota da T4. Em 8 mil Partidas simuladas:
- cartão, expulsão e pênalti perdido não entravam na conta: teve expulso com Nota 9,1;
- o esperado não olhava a Formação: o atacante sozinho do 4-2-3-1 tinha média 7,3 e o do 4-4-2, 6,1; o
  volante ia de 5,6 (5-3-2) a 6,8 (3-5-2);
- o zagueiro era 22% do campo e 3% dos Candidatos a Craque.

## Decisão
- Amarelo: -0,3. Vermelho: -1,5, já com o 2º amarelo. Pênalti perdido com a bola rolando: -0,7. A disputa
  de pênaltis no fim não conta.
- O esperado ganha um ajuste por Formação e Posição (`EXPECTATIVA_DA_FORMACAO`), acertado em rodadas
  sucessivas de 9 mil Partidas até a Nota média dos titulares de cada Posição ficar igual nas 6 Formações.
- Desarme e bloqueio do zagueiro valem 1,5 vez (`acaoDoZagueiro`). O esperado dele sobe junto: a média
  fica igual, mas quem joga muito aparece mais e quem faz pouco recebe Nota menor.
- `VERSAO_SIM_T4` 28, do próximo jogo escalado em diante.

## Consequências
- Zagueiro passa de 3% para cerca de 9% dos Candidatos. O atacante continua perto da metade, porque gol
  decide jogo; a Seleção da Rodada segue premiando cada Posição.
- Na simulação, a média dos expulsos cai de 5,7 para 4,2. Quem faz 4 gols ou mais segue na frente de quem
  faz até 2 em mais de 99% dos casos.
- A Nota parcial decide as trocas: com o esperado certo por Formação, elas caem de 2,6 para 2,3 por Partida.
- Notas e votações já publicadas não mudam.
