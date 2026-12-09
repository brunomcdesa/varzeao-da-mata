# ADR-0161: Partida longa na T4

- **Situação:** aceita (07/12/2026). Vale a partir da T4, junto com o onze em campo (ADR-0148), no
  branch `t4-onze`. Nada muda na T3.

## Contexto

O Ao Vivo dura 5 min (7 no Mata-mata, com os pênaltis). O dono e o Paulo querem partidas mais
longas para ver se a galera fica mais tempo assistindo. O plano é subir aos poucos: 8 min
primeiro, depois talvez 10 e 15, conforme a adesão.

## Decisão

- **Duração:** a partir da T4 o Ao Vivo da Liga e dos Amistosos dura **8 min**, e o do Mata-mata,
  da Copa e da Supercopa dura **10 min** (continuam os 2 min a mais dos pênaltis). Até a T3 tudo
  continua igual.
- **Timeline:** os 90 minutos ocupam 9000 s de Timeline (eram 5400). A velocidade continua 20×, e
  o Ao Vivo dos 90 minutos fica com 7 min 30 s. A jogada, os passes, as comemorações e as placas
  têm a mesma duração na tela; só o relógio anda mais devagar (1 minuto a cada 5 s). A disputa de
  pênaltis continua com até 90 s.
- **Mais lances:** a Partida longa tem o Ritmo da T3 vezes 1,6 (de 10 a 54 lances de ataque, média
  perto de 32), numa versão própria (`VERSAO_SIM_T4` 24, só com `entrada.t4`). Assim a densidade de
  lances por segundo de tela é a mesma da T3.
- **Média de gols igual:** a criação fica mais difícil (−0,21 na base meia × zagueiro). Os lances a
  mais viram desarme, bloqueio, defesa ou chute pra fora, sempre decididos pelas Habilidades.
- **Faltas e cartões por jogo iguais:** a chance de falta por lance cai pela metade. Os escanteios
  por jogo já ficam iguais sem ajuste.
- **Nota e evolução normalizadas:** a expectativa da Nota usa 32 lances de referência (eram 20), e
  cada desarme vale metade na Nota. O ganho de Habilidade por jogo é multiplicado por Posição
  (GOL 1, ZAG 0,28, MEI 1,33, ATA 0,98) para ficar igual ao da T3.
- **Narração:** o Narrador preenche os 7 min 30 s com mais falas de enchimento. Isso gasta mais
  pedidos ao Gemini TTS; quando a cota acaba, entra a voz reserva (decisão de 30/11/2026).
- **Site e borda:** a Partida da T4 leva o campo `longa` no site (`PartidaNoCalendario` e
  `PartidaPublica`). Calendário, Início, página da Partida, borda (Ao Vivo, Público, Avisos),
  Moedas, Palpites e jobs usam a duração pela Temporada (`duracaoAoVivoMs(fase, temporada)`).
- **Medição para o próximo passo:** o Ao Vivo já guarda um resumo do Público de cada Partida
  (pico, média e entradas). No fim da T4 o dono compara com a T3 e decide se sobe para 10 min.
- **Divulgação:** um Reels curto próprio, dentro da série de novidades da T4.

## Medições (`scripts/calibrar-t4.ts`, 6 mil Partidas por linha, juiz Normal)

| Confronto | Versão | Lances | Gols | 7+ gols | Goleadas | Empates | Mandante vence | Faltas | Cartões | Escanteios |
|---|---|---|---|---|---|---|---|---|---|---|
| 70 × 70 | T3 | 20,1 | 3,45 | 6,3% | 6,5% | 28,8% | 36,3% | 2,02 | 0,55 | 1,93 |
| 70 × 70 | T4 | 32,1 | 3,50 | 7,8% | 7,6% | 27,7% | 35,8% | 2,04 | 0,53 | 1,97 |
| 80 × 65 | T3 | 20,1 | 3,76 | 8,4% | 27,3% | 12,9% | 82,7% | 1,99 | 0,54 | 1,86 |
| 80 × 65 | T4 | 32,1 | 3,86 | 8,5% | 33,2% | 9,4% | 87,4% | 2,02 | 0,53 | 1,84 |

Nota média e ganho de Habilidade por jogo ficam a até 0,1 dos da T3 em todas as Posições.

## Considered Options

- **Tela mais lenta, sem mais lances:** rejeitada pelo dono. Mais lances dão mais emoção.
- **Mais lances com a mesma conversão:** a média iria para cerca de 6,5 gols por jogo.
- **Velocidade de 12× em vez de Timeline mais longa:** rejeitada. A jogada, os passes e as
  comemorações ficariam em câmera lenta.
- **Evolução acelerando com a duração:** rejeitada. O OVR dispararia.

## Consequências

- Com mais lances a sorte pesa menos: o Time mais forte vence um pouco mais (no 80 × 65, de 83%
  para 87%) e as goleadas sobem (de 27% para 33%). O dono escolheu manter assim (08/12/2026): com
  mais lances, o OVR pesa mais, sem compensar nos Duelos.
- A calibração dos valores de Nota e evolução por Posição é provisória: o onze em campo
  (ADR-0148) traz Posições novas e refaz essa calibração.
- O Reels continua só com os melhores momentos, com teto de 170 s; com mais lances, há mais
  candidatos a melhor momento.
- Partidas já jogadas e os Replays antigos não mudam.
- A simulação com onze em campo (ADR-0160) entra no mesmo caminho da T4 (`entrada.t4`) e recalibra
  junto os ajustes daqui.
