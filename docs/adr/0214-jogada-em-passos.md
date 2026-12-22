# 0214 — Jogada em passos (T5)

- Status: aceito (prévia em vídeo aprovada pelo Bruno em 22/12/2026)
- Data: 2026-12-22

## Contexto

Com o ritmo novo (ADR-0045), cada lance da sim vira uma jogada de duração fixa no fim da janela, e o resto é toque de bola. Dava para perceber quando ia ter jogada: o toque de bola não decidia nada e o lance começava sempre do mesmo jeito. O Bruno pediu um jogo mais fluido e orgânico, com mais jogadas que influenciam, e o jogador tentando uma ou duas coisas e escolhendo na hora.

Decisões do Bruno (22/12/2026): mexer também na simulação (caminho B); manter os números da Liga (gols, Nota, ganho); a escolha é automática, pelas Habilidades e pela Postura (sem tela nova do Técnico); a calibração pode rodar quantas vezes for preciso.

## Decisão

### Simulação (só na T5)

- **Quando vale:** toda Partida de onze da T5 em diante (Liga, Copa e Amistoso): `temJogadaEmPassos(temporada)` liga `t5` na entrada da sim. `VERSAO_SIM_T5` sobe para 47 e a `VERSAO_SIM_T6` para 49 (a T6 também tem os passos); a 43 e a 45 são as das Formações e Jogadas da T5 (ADR-0212), que continuam valendo junto com os passos; a T4 continua na 40 (nada da T4 muda). Depois de juntar com a Pressão e o goleiro mais lento, a calibração foi refeita: gols e faltas iguais, Nota e ganho com as tabelas recalibradas. A paridade do ADR-0202 continua: T5 é ímpar.
- **Construção:** depois da disputa da posse e antes da rota (Meio, Lado, Lançamento), quem tem a bola faz de 0 a 3 **passos** (`PassoT5`), contra o marcador mais perto pela Posição (zagueiro e volante são pressionados pelo atacante e pelo meia rival; o meia, pelo volante; o lateral e o ponta, pelo ponta e pelo lateral do lado; o atacante, pelo zagueiro):
  - **Toque** (Passe × Marcação): passa a um companheiro (peso por Posição: o meia recebe mais). Cortado = o marcador intercepta.
  - **Condução** (Velocidade × Marcação): leva a bola para a frente.
  - **Drible** (Drible × Marcação, com as Especializações de drible): passa pelo marcador.
- **A escolha:** pesa a Habilidade de cada uma, o quanto a Posição arrisca (o zagueiro quase só toca; o ponta e o atacante arriscam mais), a Postura (Ofensiva conduz e dribla mais; Defensiva toca mais) e a Especialização Driblador. 20% dos lances vão direto à rota; depois de cada passo certo, 35% param.
- **Errar acaba o lance ali:** desarme (`DESARME`, sem rota) ou, na condução e no drible, falta (5%, vezes o Perfil do Juiz). A bola roubada na construção puxa contra-ataque com metade da chance (a defesa ainda está montada).
- **Acertar ajuda a jogada:** cada passo certo soma à chance da rota (toque 0,5; condução 1; drible 2, vezes 0,01, até +0,03). Quem terminou com a bola começa a rota quando a Posição cabe nela (o meia cria, o lateral abre no lado do flanco dele, o zagueiro lança), e a Posição dele puxa a rota.
- **Postura na construção:** soma a Postura de quem ataca (Ofensiva +0,04, Defensiva −0,02) no lugar da exposição do rival, que já pesa nos Duelos da rota.
- **Mais lances:** 15% mais lances que a T4, para os que acabam na construção não tirarem ataques do jogo.
- **Nota e ganho:** corte e drible na construção valem 1/4 de um desarme ou drible na Nota; a posse ganha conta dividida pelo aumento de lances; `AJUSTE_DA_EXPECTATIVA_T5` (por Formação e Posição) e `AJUSTE_DO_GANHO_T5` (por Posição) deixam a Nota média e o ganho por jogo iguais aos da T4. Ações novas com pontos pequenos de Habilidade (toque certo/cortado, interceptação, condução, drible no meio).

### Calibração (4.000 jogos por cenário, `scripts/calibrar-onze.ts` com `T5=1`)

| Cenário | Gols T4 → T5 | Faltas | Mandante vence |
|---|---|---|---|
| 70 × 70, 4-4-2 | 4,10 → 3,99 | 2,57 → 2,60 | 36,8% → 37,0% |
| 80 × 65, 4-4-2 | 5,42 → 5,52 | 2,47 → 2,46 | 94,8% → 95,5% |
| 70 × 70, 4-3-3 × 4-4-2 | 4,24 → 4,00 | 2,63 → 2,57 | 39,9% → 42,4% |
| 70 × 70, 3-5-2 × 5-3-2 | 3,72 → 3,56 | 2,16 → 2,09 | 35,4% → 37,0% |

Depois de juntar com as Formações e Jogadas da T5 (ADR-0212), a referência passou a ser a T5 sem os passos (`REGRAS=1`): com `fatorLances` 1,18 a média de gols fica igual (1.500 jogos por cenário: 70×70 4-4-2 4,22 → 4,41; 80×65 5,69 → 5,92; 4-3-3 × 4-4-2 4,62 → 4,42; 3-5-2 × 5-3-2 3,94 → 3,70), e a tabela da Nota cobre as 10 Formações da T5.

Nota e ganho por Posição ficam a menos de 0,1 e 10% dos da T4 (`scripts/calibrar-nota-t5.ts`). Postura (`calibrar-postura-onze.ts`): nenhuma vence mais que a outra além do ruído (Ofensiva × Equilibrada 38,4% × 39,1%; Defensiva × Ofensiva 37,2% × 39,1%). Por jogo: ~30 lances com passos, ~55 passos e ~9 bolas roubadas na construção.

### Desenho (Ao Vivo, Replay e Reels)

- A janela do lance com passos ganha 45 s de jogo por passo (e o toque de bola encolhe: a jogada nasce da construção, sem o corte seco). O plano de sempre é comprimido no fim da janela; a construção vem antes, com o marcador encostando, o recebedor se oferecendo, a condução para a frente e o drible com ginga (o marcador vai no carrinho e fica para trás).
- **Passe cortado:** final próprio (40 s): o marcador entra na linha do passe, domina e afasta.
- A bola nunca teleporta (teste: menos de 0,2 do campo em meio segundo de jogo).
- **Bola solta buscada (T5):** a bola que fica parada (o lance anterior a deixou ali, a falta, o rebote) não voa sozinha até o pé de ninguém: espera no lugar e quem vai jogar corre até ela (o da linha mais perto, com tempo de chegar). A posse só começa quando ele encosta na bola; o que ainda sai de um ponto direto para alguém é chute de verdade (saída de bola, escanteio, arremesso). A bola também não passa de um pé para outro sem rolar (o bote). Prévia: `BUSCA=1` no mesmo script. Depois de gol, sem espaço, a construção encolhe antes de comer o tempo da saída de bola.
- **Reels:** o recorte de cada lance conta a partir do começo da jogada (`inicioDaJogada`), para o lance não passar mais rápido; a construção entra com a fala longa.
- **Legenda do lance (ADR-0179):** na construção diz o passo na tela ("Fulano toca para Ciclano", "conduz", "parte para cima de"), nunca se deu certo.

## Consequências

- Resultado e estatísticas das Partidas da T5 mudam (novas versões só valem do próximo jogo escalado). Temporadas antigas não mudam.
- O desarme no meio entra na estatística de desarmes do Jogador (com peso menor na Nota).
- Fica para depois: narração falada dos passos (custa cota de voz) e uma escolha de estilo do Técnico.
- Prévia: `packages/renderer/scripts/previa-jogada-em-passos.ts` (Ao Vivo, o mesmo minuto, antes e depois).
