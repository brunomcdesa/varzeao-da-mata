# ADR-0160: Simulação com onze em campo (T4)

- **Situação:** aceita (07/12/2026). Vale a partir da T4, numa VERSAO_SIM nova. Partidas já jogadas não mudam.
- **Base:** ADR-0148 (Posições, Habilidades, Formações e Especializações da T4).

## Contexto

Até a T3 o ataque só nasce pelo meio: o meia cria contra um zagueiro, o finalizador duela com o
outro zagueiro e chuta contra o goleiro. Com 11 em campo entram lateral, volante e ponta, e as
Habilidades Cruzamento, Velocidade e Marcação precisam de lances onde valham.

## Decisão

- **Três rotas de ataque**: Meio 50%, Lado 35% e Lançamento 15%. A Formação mexe na divisão: com
  Pontas (4-3-3 e 4-2-3-1) sai mais pelo Lado, no 4-1-2-1-2 mais pelo Meio e no 3-5-2 mais
  Lançamento (é a Ligação direta). A Postura soma por cima.
- **Meio**: o criador (Passe) duela com o **volante** rival (Marcação). Sem volante (por expulsão
  ou Formação), entra o zagueiro, como hoje. Depois, o finalizador duela com o zagueiro e chuta
  contra o goleiro, como até a T3.
- **Lado**: o ponta corre contra o lateral rival na **Velocidade**. Sem ponta, corre o lateral, e o
  lateral Ala também apoia quando há ponta. Vencida a corrida, ele escolhe entre:
  - **cruzar**: Cruzamento × Defesa do zagueiro, depois cabeceio (Finalização × zagueiro) e
    goleiro;
  - **cortar para dentro**: Drible × lateral, depois chute.

  A chance de corte parte de 30%. Sobe quando o Drible é maior que o Cruzamento, o Driblador corta
  mais, o Cruzador cruza mais e o lateral quase sempre cruza. Quem cabeceia é quase sempre o
  atacante; às vezes é o ponta do lado oposto ou o meia chegando de surpresa.
- **Lançamento**: o volante ou o zagueiro lança (Passe, com base difícil) e o atacante corre
  contra o zagueiro na Velocidade. Se ganha, chuta contra o goleiro.
- **Posse** (Saída e bola dividida): disputada pelos volantes, com Marcação de quem defende
  contra Passe de quem sai jogando. Sem volante, o meia.
- **Contra-ataque**: quem sai e quem recompõe duelam também na Velocidade.
- **Especializações novas** (bônus num Duelo, custo pequeno em outro):

  | Especialização | Bônus | Custo |
  |---|---|---|
  | Ala | corre e apoia mais | defende pior o ponta |
  | Lateral Fixo | defende melhor o Lado | apoia menos |
  | Construtor | melhor na Saída e no Lançamento | cruza pior |
  | Cabeça de Área | marca melhor o criador | passa pior na Posse |
  | Volante Passador | melhor na Posse e no Lançamento | marca pior |
  | Carregador | arranca melhor no contra-ataque | marca pior |
  | Driblador | corta mais e melhor | cruza pior |
  | Cruzador | cruza melhor | corta menos |
  | Ponta Artilheiro | aparece mais para cabecear no lado oposto | corre pior |

- **Evolução**: cada Habilidade nova sobe com a sua ação. Cruzamento sobe com um cruzamento que
  continua o lance, Velocidade com uma corrida vencida, Marcação com um desarme do criador ou uma
  Posse ganha. Essas ações protegem da queda, como as ações principais (ADR da T2).
- **Nota**: cada Posição nova conta as suas ações. LAT: corridas vencidas ou defendidas e
  cruzamentos. VOL: desarmes no meio e Posse ganha. PON: corridas, cortes e cruzamentos. Gol e
  assistência valem para todos. A Seleção da Rodada usa essa Nota.
- **Trocas** (até 5: intervalo, 60' e 75'): sai quem tem Nota parcial abaixo de 5, ou quem tem
  amarelo e marca muito. São até 2 por janela.
- **Média de gols**: a calibração mira a mesma média da T3. Onze em campo muda o jeito do jogo,
  não o placar.

## Consequências

- A simulação ganha um caminho da T4 ao lado dos de antes. A regressão da T1 e da T3 continua
  igual, conferida por teste.
- O Reels e o Ao Vivo precisam desenhar e narrar Corrida, Cruzamento, Cabeceio, Corte e
  Lançamento, com prévia antes.
- Os parâmetros novos saem da calibração local, sem voz.

## Implementação (08/12/2026)

- `packages/sim/src/partidaT4.ts` (`simularPartidaT4`), com tipos próprios (`tiposT4.ts`) e os
  botões em `parametrosOnze.ts`. O caminho de 7 em campo não mudou (regressão da T1 e testes da
  T3 iguais). Já nasce Partida longa (ADR-0161): Ritmo da T3 × 1,6, `VERSAO_SIM_T4`.
- Também valem na T4, como na T3: faltas e cartões pelo Perfil do Juiz, pênalti, falta direta e
  cruzada, escanteio, Pressão final, Acréscimos, Trave e pênaltis no Mata-mata.
- Evolução: só sobe (regra da T3), com o ganho maior da T2; os pontos de cada Posição são
  escalados para o ganho por jogo ficar perto do da T3. Nota: reta de expectativa por Posição
  (`EXPECTATIVA_ONZE`), ajustada para a média ficar perto de 6.
- Escalação de 11 no worker (`escalacaoT4.ts`): vagas da Formação de 11 (sem escolha, 4-4-2),
  mesmo rodízio da T3, até 5 fixados, cobertura pelo par vizinho (COBERTURA_DA_VAGA_T4), Jogador
  da Base no que faltar e todo o resto no Banco. As Habilidades novas nascem na virada que mantém
  o OVR. O Plano do Time (Técnico ou Capitão) passa a aceitar só Formações de 11 na T4. Fora de
  posição, o Jogador fica com o OVR da Posição de inscrição. A Chance de vitória usa o motor da T4.
- Falta: o desenho e a Narração das rotas novas no Reels e no Ao Vivo (com prévia), e o site
  (Elenco, Seleção da Rodada, Especializações) com as Posições novas.

### Medições (`scripts/calibrar-onze.ts`, 4 mil Partidas por linha, juiz Normal)

| Confronto | Gols | Goleadas | Empates | Mandante vence | Faltas | Cartões | Escanteios | Trocas |
|---|---|---|---|---|---|---|---|---|
| 70 × 70, 4-4-2 | 3,57 | 10,0% | 27,2% | 35,9% | 2,22 | 0,58 | 1,75 | 3,4 |
| 80 × 65, 4-4-2 | 4,33 | 40,5% | 10,2% | 86,0% | 2,18 | 0,56 | 1,69 | 3,9 |
| 70 × 70, 4-3-3 × 4-4-2 | 3,58 | 9,9% | 27,2% | 37,8% | 2,21 | 0,56 | 1,76 | 3,4 |
| 70 × 70, 3-5-2 × 5-3-2 | 3,48 | 9,6% | 27,1% | 34,4% | 1,97 | 0,48 | 1,77 | 4,2 |

(Números após a 4-4-2 passar a ter 2 meias e 2 pontas, sem volantes, em 09/12/2026.)

Lances por jogo (70 × 70, 4-4-2): Meio 14,6 (1,68 gol), Lado 10,6 (0,73), Lançamento 4,8 (0,45);
o resto sai de bola parada. Com Pontas (4-3-3) o Lado sobe para cerca de 12; no 3-5-2 o Lançamento
sobe para 6,4. Entre Times desiguais, o placar abre mais que na T3 longa (goleadas no 80 × 65:
42% contra 33%), coerente com a escolha de deixar o OVR pesar mais (ADR-0161).
