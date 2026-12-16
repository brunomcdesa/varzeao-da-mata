# ADR-0148: Onze em campo na T4

- **Situação:** aceita (05/12/2026). Vale a partir da Pré-temporada da T4. Nada muda na T3.

## Contexto

A Liga está perto de lotar. Hoje cada Time joga com 7 (goleiro + 6). O Limite por Posição
(2 goleiros e 4 por Posição de linha) dá 14 vagas por Time, ou 224 nos 16 Times. A Expansão
por lotação (ADR-0093) só abre vagas criando Times novos, e cada Time novo espalha os jogos pelo
dia e dilui os Clássicos. A decisão é aumentar as vagas de cada Time: mais gente em campo, com
Posições e Formações novas.

## Decisão

- **11 em campo** a partir da T4, numa VERSAO_SIM nova. Partidas já jogadas não mudam.
- **Posições**: GOL, ZAG, **LAT** (lateral), **VOL** (volante), MEI, **PON** (ponta) e ATA.
- **Habilidades**: entram **Cruzamento**, **Velocidade** e **Marcação** (8 ao todo). Pesos do OVR
  (ponto de partida, a calibração pode ajustar):

  | Posição | Pesos |
  |---|---|
  | GOL | Goleiro 90, Passe 10 |
  | ZAG | Defesa 50, Marcação 25, Passe 10, Velocidade 10, Finalização 5 |
  | LAT | Velocidade 30, Cruzamento 30, Defesa 25, Passe 15 |
  | VOL | Marcação 40, Passe 30, Defesa 20, Drible 10 |
  | MEI | Passe 45, Drible 20, Finalização 15, Marcação 10, Velocidade 10 |
  | PON | Velocidade 30, Drible 30, Cruzamento 20, Finalização 20 |
  | ATA | Finalização 55, Drible 20, Velocidade 15, Passe 10 |

- **OVR de quem já joga não muda**: as Habilidades novas nascem no valor que mantém o OVR igual
  na virada para a T4.
- **Formações** (goleiro sempre 1; 4-4-2 é a padrão):

  | Formação | ZAG | LAT | VOL | MEI | PON | ATA | Jogada |
  |---|---|---|---|---|---|---|---|
  | 4-4-2 | 2 | 2 | 0 | 2 | 2 | 2 | — |
  | 4-3-3 | 2 | 2 | 1 | 2 | 2 | 1 | — |
  | 3-5-2 | 3 | 2 | 1 | 2 | 0 | 2 | Ligação direta |
  | 4-2-3-1 | 2 | 2 | 2 | 1 | 2 | 1 | — |
  | 5-3-2 | 3 | 2 | 2 | 1 | 0 | 2 | Cobertura |
  | 4-1-2-1-2 | 2 | 2 | 1 | 3 | 0 | 2 | Tabela |

  **Conferência com o futebol real (09/12/2026):** o 4-4-2 em linha tem 2 zagueiros, 2 laterais,
  2 meias centrais, 2 meias abertos pelas pontas (aqui, Pontas) e 2 atacantes; por isso a padrão
  deixou de ter volantes. A versão "à brasileira" (2 volantes e 2 meias) é outro desenho, o
  4-2-2-2, e não é Formação da T4. 4-3-3 (1 volante, 2 meias, 2 pontas, 1 atacante), 3-5-2 (3
  zagueiros, 2 alas, 1 volante, 2 meias, 2 atacantes), 4-2-3-1 (2 volantes, 1 meia, 2 pontas) e
  4-1-2-1-2 (losango: 1 volante e 3 meias) já batiam. A 5-3-2 fica com 2 volantes e 1 meia, a
  versão mais defensiva, para não ser igual à 3-5-2 nas vagas.
  As três Jogadas da Formação de hoje (ADR-0044) são reaproveitadas. As outras Formações ficam
  sem jogada por enquanto.
- **Limite por Posição**: continua sendo o dobro da maior vaga entre as Formações. Ficam 2 GOL,
  6 ZAG, 4 LAT, 4 VOL, 6 MEI, 4 PON e 4 ATA, ou seja, 30 por Time.
- **Fora de posição**: primeiro o par vizinho (LAT↔ZAG, VOL↔MEI, PON↔ATA), depois qualquer Posição
  de linha, e por último o Jogador da Base. Goleiro continua só no gol.
- **Banco e Substituição**: todos os que sobram da Escalação ficam no Banco, como hoje. São até
  **5 trocas** por Time, no intervalo e em duas janelas do 2º tempo (60' e 75').
- **Titulares fixados** pelo Técnico: até **5** (eram 3). Só conta quem pode jogar: o site e o worker barram quem chegou depois do prazo da Copa ou do Mata-mata (aparece com "estreia na Fase de Liga" ou "na próxima Temporada") e mais fixados numa Posição do que as vagas da Formação. Trocar a Formação com fixados sobrando é aceito, com aviso (16/12/2026).
- **Especializações**: 3 para cada Posição nova. LAT: Ala, Lateral Fixo e Construtor. VOL: Cabeça
  de Área, Volante Passador e Carregador. PON: Driblador, Cruzador e Ponta Artilheiro. Os efeitos
  saem na calibração.
- **Marcador** (decidido em 07/12/2026): na T4 a Especialização Volante do meia passa a se chamar
  Marcador, para não confundir com a Posição Volante. O efeito é o mesmo e o código guardado
  continua VOLANTE.
- **Seleção da Rodada**: os apelidos novos são **Motorzinho** (LAT), **Cão de Guarda** (VOL) e
  **Liso** (PON).
- **Expansão por lotação** (ADR-0093) continua, e a régua dos 90% passa a contar as 30 vagas por Time.
- **Jogadores atuais** continuam na Posição que têm. Na Janela da T4 podem trocar para uma Posição
  nova sem gastar a Transferência.
- **Câmera** (escolhida em 05/12/2026, depois da prévia): no Reels, no Ao Vivo e no Replay a
  câmera **segue a bola**, com zoom de cerca de 1,7× e os bonecos do tamanho de hoje
  (ESCALA_BONECO 1,5). A regra "campo inteiro sem zoom" vale só até a T3. A opção de campo
  inteiro com bonecos menores foi descartada.
  **Ajuste de 09/12/2026, depois da prévia com 22 em campo:** com zoom de 1,7× e o boneco
  ampliado junto, a tela ficou poluída. Passa a valer o **campo 1,2× maior**: a câmera segue a bola
  com zoom 1,2× e o boneco é desenhado menor no campo (escala 1), então na tela ele fica do tamanho
  que tem hoje no Ao Vivo da T3, com mais espaço entre os Jogadores. Testados também 1,35×, 1,5×, 1,7× e 2× (o dono escolheu 1,2× para aparecer mais técnicos e arquibancada).
- **Inscrição (09/12/2026):** a partir da T4 o leitor de frases usa o vocabulário do onze
  ("lateral", "volante" e "ponta" são Posições próprias; antes viravam zagueiro, meia e atacante).
  O Limite por Posição da Inscrição e da Transferência é o da T4 (`LIMITE_POR_POSICAO_T4`); só o
  Time cai na Posição mais vazia entre as 7; quem entra ou troca de Posição ganha as 8 Habilidades
  no perfil da Posição, mantendo o OVR.
- **Divulgação**: uma série curta de Reels no fim da T3 (11 contra 11, Posições novas com chamada
  para Inscrição, Formações), postados sozinhos depois da prévia aprovada.

## Consequências

- Mexe em quase tudo: `shared` (Posições, Habilidades, pesos, Formações), `sim` (Duelos novos de
  Cruzamento e Velocidade, Marcação no meio, 11 em campo, trocas no 2º tempo), `renderer`
  (sprites, câmera, Narração das Posições novas), `worker` (Inscrição com "lateral", "volante" e
  "ponta" em `comandos.ts`, Limite, Expansão, Banco, migração das Habilidades) e `site`.
- O trabalho fica no branch `t4-onze` até aprovação. O equilíbrio entre as Formações precisa de
  script e teste, como no ADR-0044.
- Com mais Jogadores em campo pode haver mais falas por Partida, então a cota do Gemini TTS
  precisa ser medida antes da estreia.
- Os Times vão ter muitas vagas abertas no começo. Fora de posição e Jogador da Base vão aparecer
  mais nas primeiras Rodadas da T4.
