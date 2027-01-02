# Varzeão da Mata

Jogo de futebol interativo publicado no Instagram: seguidores se inscrevem pelos comentários, viram jogadores de uma liga com vários times e acompanham as partidas simuladas em Reels diários.

## Language

### Participação

**Jogador**:
Seguidor do Instagram que se inscreveu e passou a existir dentro da liga. Pertence à conta do Instagram, não ao @: se a pessoa trocar de @, continua sendo o mesmo Jogador.
_Avoid_: participante, atleta, usuário

**Jogador da Base**:
Jogador genérico, sem @, com OVR baixo, que completa a Escalação quando um Time não tem Jogadores suficientes para uma Posição.
_Avoid_: bot, NPC, reserva

**Carreira**:
A trajetória de um Jogador ao longo de várias Temporadas. Time e OVR persistem de uma Temporada para a seguinte.
_Avoid_: histórico, perfil

**Página de Carreira**:
Página do site, a partir da Temporada 2, que mostra a Carreira de um Jogador Temporada por Temporada: Time e Série, números, OVR do começo ao fim, cartões e troféus (ADR-0025).
_Avoid_: perfil, ficha

**Página da Temporada**:
Página do site com o panorama da Temporada atual: placar da Temporada, líder de cada Série, últimos jogos, Artilharia, Assistências, Goleiros e Números dos Times. Vale desde a Temporada 1 e nunca mostra uma Temporada que ainda não começou (ADR-0031).
_Avoid_: estatísticas, resumo da temporada

**Posição**:
A função do Jogador em campo, informada na Inscrição: GOL, ZAG, MEI ou ATA. A partir da T4 entram LAT (lateral), VOL (volante) e PON (ponta), com 11 em campo (ADR-0148).
_Avoid_: função, papel

**OVR**:
O resumo da força do Jogador: a média das suas Habilidades com pesos da Posição (ATA 55% Finalização, 25% Drible, 15% Passe, 5% Defesa; MEI 45% Passe, 20% Drible, 20% Defesa, 15% Finalização; ZAG 75% Defesa, 15% Passe, 5% Drible, 5% Finalização; GOL 90% Goleiro, 10% Passe). Não muda por si: muda quando as Habilidades mudam. Na Inscrição, o OVR é sorteado entre 60 e 70 durante a T1 e entre 60 e 65 depois dela (ADR-0056). O dono pode acertar o OVR à mão: todas as Habilidades mudam na mesma proporção, e o OVR ajustado vira a base do Jogador no site (ADR-0079). O **OVR geral do Time** é a média de todo o Elenco; o **OVR da escalação provável** é a média de quem entraria em campo no próximo jogo (ADR-0217).
_Avoid_: overall, nível, rating, força

**Habilidade**:
Cada uma das cinco notas de 1 a 99 que descrevem o Jogador: Finalização, Passe, Drible, Defesa e Goleiro. A partir da T4 são oito, com Cruzamento, Velocidade e Marcação; elas nascem no valor que mantém o OVR de cada Jogador igual (ADR-0148). São elas que decidem os Duelos e sobem ou descem com as ações do próprio Jogador na Partida (um gol sobe Finalização, ser driblado desce Defesa), no máximo 2 pontos por Habilidade por Partida (4 no Clássico); quem está alto sobe mais devagar e quem está baixo desce mais devagar. Quem não joga não perde nada. Da T3 em diante, Habilidade só sobe: o saldo negativo da Partida é descartado (ADR-0120).
_Avoid_: atributo, status, stat

**Proteção**:
A partir da T2, as ações principais da Posição em que o Jogador jogou cancelam perdas de Habilidade da mesma Partida: gol e assistência (atacante, meia e zagueiro), desarme e bloqueio (zagueiro), defesa, pênalti pego e jogo sem sofrer gol (goleiro). A Proteção só apaga perdas, nunca vira ganho, e gasta primeiro na Habilidade que mais pesa no OVR da Posição (ADR-0105).
_Avoid_: escudo, seguro

**Drible**:
A Habilidade de passar pelo zagueiro conduzindo a bola; também o lance em que o atacante (ou o meia que finaliza) vence o zagueiro e chuta livre.
_Avoid_: finta, jogada individual

**Cruzamento**:
A Habilidade de levantar a bola na área pelos lados. A partir da T4 pesa no OVR do lateral e do ponta (ADR-0148).
_Avoid_: centro, levantamento

**Velocidade**:
A Habilidade de arrancar e ganhar na corrida. A partir da T4 pesa no OVR do lateral, do ponta, do atacante, do zagueiro e do meia (ADR-0148).
_Avoid_: rapidez, pique

**Marcação**:
A Habilidade de acompanhar o rival e fechar o espaço antes do lance. É a principal do volante a partir da T4 (ADR-0148). Não confundir com a Marcação individual, que é escolha do Capitão.
_Avoid_: cobertura (é a Jogada do 5-3-2)

**Bloqueio**:
O lance em que o zagueiro trava o chute do atacante antes de a bola chegar ao goleiro.
_Avoid_: corte, travada

**Card**:
A ficha visual de um Jogador, com @, Posição, Time e OVR atual.
_Avoid_: carta, ficha, figurinha

**Inscrição**:
Comentário feito pela própria pessoa num Reels da Liga que a transforma em Jogador, escolhendo Time e Posição. Só a própria pessoa pode se inscrever; marcar terceiros não inscreve ninguém. Cada @ tem um único Jogador; para trocar de Time durante a Temporada, só com a Transferência.
_Avoid_: cadastro, entrada, marcação

**Mudança de Posição**:
Troca de Posição dentro do próprio Time, pelo site ou comentando ("quero virar ponta"). Não gasta a Transferência, não precisa de aprovação e vale a Temporada toda, até na Copa; só precisa de vaga na Posição. O OVR continua o mesmo, as Habilidades são refeitas para a Posição nova, e a mudança vale a partir do próximo Corte. ADR-0218.
_Avoid_: transferência de posição

**Transferência**:
Troca de Time que o Jogador pede comentando (por exemplo, "TRANSFERIR Preguiça"), podendo já chegar em outra Posição. Mudar só de Posição no próprio Time é a Mudança de Posição. Vale uma por Temporada, só na Fase de Liga, e só para um Time com vaga na Posição (ADR-0171). O Jogador leva as Habilidades, e a mudança vale a partir do próximo Corte. ADR-0012.
_Avoid_: troca, mudança de time, empréstimo

**Troca de Conta**:
O Jogador passa inteiro (mesmo Time, Posição, OVR e todo o histórico) da conta antiga do Instagram do seguidor para a conta nova, pelo workflow `troca-de-conta`. A conta antiga deixa de ser Jogador e fica livre para uma Inscrição nova. ADR-0125.
_Avoid_: transferência de conta, migração de conta

**Vínculo**:
Ligação entre um navegador e um Jogador, feita pelo dono, que manda um código na DM da Liga. Com ele, o dono pede a Transferência pelo site. ADR-0013. A partir da T5, o Vínculo novo mora na Conta da Liga: a DM prova o @ uma vez só e ele vale em todo aparelho com a Conta (ADR-0190). O Técnico se vincula do mesmo jeito, pela página dele (ADR-0238).
_Avoid_: login, cadastro

**Conta da Liga**:
A partir da T5 (já na Pré-temporada), onde o Vínculo mora. Entra-se com Google ou com um link mágico no e-mail, sem senha. Cada @ entra numa Conta só, provado pela DM uma vez; uma Conta pode ter vários Jogadores e troca o Jogador em uso com um toque. Quem já tinha Vínculo no navegador leva o Jogador para a Conta ao entrar, sem nova DM. A Conta não prova o @ sozinha. ADR-0190.
_Avoid_: cadastro, usuário, login (no texto para o seguidor, "entrar na Liga")

**Boas-vindas guiadas**:
A partir da T5, os passos que a Liga mostra na primeira vez de um Jogador na Conta da Liga: boneco, número da camisa, apelido e confira. Quem já personalizou vai direto às Dicas da Liga. Dá para deixar para depois. ADR-0192.
_Avoid_: tutorial, onboarding, cadastro

**Dicas da Liga**:
A caixinha do site e do App (Mais → Dicas da Liga), a partir da T5, que explica como a Liga funciona. Toda Temporada pode ganhar Dicas novas, marcadas NOVA, com Aviso no App. ADR-0192.
_Avoid_: mensagens, inbox, notícias

**Link de Vínculo**:
Link de uso único, válido por 24 horas, que a Liga manda na DM de um Jogador quando o dono roda o workflow link-de-vinculo. Abrir o link faz o Vínculo daquele navegador com o Jogador, no lugar de qualquer Vínculo anterior. ADR-0082.
_Avoid_: link mágico, convite, login por link

**Novos Contratados**:
Os Jogadores que fizeram Inscrição desde a Rodada anterior, apresentados no Resumo da Rodada como confirmação de que entraram na Liga.
_Avoid_: novatos, novos inscritos, reforços

**Comando**:
Comentário reconhecido pelo sistema em qualquer Reels da Liga: "ENTRO" faz uma Inscrição (um comentário curto só com Time e posição, como "Onça, atacante", também vale; quem diz só o Time, como "ENTRO ARARA" ou "eu sou da arara", entra na posição mais vazia dele; Time e posição em dois comentários da mesma pessoa, em até 24 h, são juntados); "CRAQUE 3" vota no Candidato número 3. No post do Resumo, o número sozinho ("3") também vale como voto. O voto nunca usa @, para os comentários não marcarem ninguém. Os demais comentários são ignorados.
_Avoid_: palavra-chave, hashtag

**Corte**:
O momento, 30 minutos antes do Apito Inicial de cada Partida, até o qual Inscrições contam para a Escalação dos dois Times daquela Partida. No Mata-mata, vale o Corte do último jogo do Time na Fase de Liga (ADR-0057). A votação para Craque da Rodada fecha no Corte da primeira Partida do dia seguinte.
_Avoid_: deadline, prazo, fechamento

**Apito Inicial**:
O horário marcado de uma Partida (12h, 14h, 16h ou 18h). Antes dele, o resultado é secreto; a partir dele, a Partida pode ser vista Ao Vivo.
_Avoid_: kickoff, início, horário do jogo

**Ao Vivo**:
A exibição de uma Partida no site a partir do Apito Inicial, com o relógio de jogo acelerado. Até a Temporada 3 os 90 minutos passam em 4 min 30 s (o Ao Vivo dura 5 min, 7 no Mata-mata); a partir da T4, na Partida longa, em 7 min 30 s. A partir da T6, com o Intervalo, dura 8 min 30 s (13 min nos jogos eliminatórios, com lugar para a Prorrogação e os pênaltis; ADR-0210).
_Avoid_: live, transmissão, tempo real

**Partida longa**:
A Partida a partir da Temporada 4: o Ao Vivo dura 8 min (10 no Mata-mata e na Copa, por causa dos pênaltis) e a Partida tem cerca de 60% mais lances, com a mesma média de gols, faltas, Nota e evolução por jogo. ADR-0161.
_Avoid_: jogo estendido, tempo extra

**Intervalo**:
A parada de 30 s do Ao Vivo entre os dois tempos, em toda Partida a partir da T6, com uma cartela: placar, números do 1º tempo, gols, trocas e mudança de Postura. Na volta, os Times trocam de lado. ADR-0210.
_Avoid_: pausa, meio-tempo

**Prorrogação**:
Os dois tempos de 15 minutos a mais de um jogo eliminatório (Copa, Supercopa, Mundial da Mata) empatado nos 90 minutos, a partir da T6. Os gols dela entram no placar final; se seguir empatado, vem a Disputa de pênaltis. ADR-0210.
_Avoid_: tempo extra, gol de ouro

**Público**:
Quantas pessoas estão assistindo a um Ao Vivo naquele momento, mostrado no placar da página da Partida ("37 assistindo"). Só existe durante o Ao Vivo (ADR-0046).
_Avoid_: audiência, viewers, espectadores online

**Reação**:
Um emoji que qualquer pessoa assistindo ao Ao Vivo pode mandar (⚽ Gol, 🔥 Fogo, 😱 Susto, 👏 Palmas). Sobe por cima do campo na tela de todo mundo; uma por segundo por pessoa. Não fica no Replay (ADR-0046).
_Avoid_: like, curtida, emoji

**Replay**:
A reexibição, no site, de qualquer Partida já terminada, lance a lance.
_Avoid_: reprise, VT, gravação

**Legenda do lance**:
A frase curta no Ao Vivo e no Replay que diz o que está na tela, para ver sem som. Nunca conta o desfecho antes da hora (ADR-0179, a partir da T5).
_Avoid_: narração escrita, closed caption

**Visão tática**:
O campo inteiro visto de cima, com uma ficha numerada por Jogador. A visão de sempre se chama TV (ADR-0179).
_Avoid_: mapa, radar

**Visão 3D**:
O Ao Vivo ou o Replay desenhado com bonecos e campo em três dimensões, por escolha de quem assiste. A Partida é a mesma; o padrão continua sendo o 2D em pixel (ADR-0219).
_Avoid_: modo realista, versão 3D do jogo

**Festa do gol**:
Os segundos depois do gol em que o jogo espera e a tela destaca quem marcou, a partir da T5 (ADR-0228).
_Avoid_: pausa (é a do Intervalo e da Prorrogação)

**O gol de novo**:
A janelinha da Visão 3D que passa o gol devagar, visto de trás da trave, durante a comemoração (ADR-0223).
_Avoid_: replay (é a Partida inteira, no site), VAR

**Drible desenhado**:
A caneta, o elástico, o drible da vaca, a pedalada ou o chapéu que aparece quando a simulação diz que alguém passou pelo marcador. É só desenho: não muda o lance nem o OVR (ADR-0221).

**Seguir um Jogador**:
Escolher alguém da Partida para a câmera acompanhar, no Ao Vivo ou no Replay. Só muda a tela de quem escolheu (ADR-0179).
_Avoid_: câmera do craque, modo espectador

### Competição

**Liga**:
A competição inteira, disputada entre 24 Times, divididos em Série A (16) e Série B (8), ao longo de uma Temporada. Na Temporada 1, eram só os 8 fundadores, numa Série só.
_Avoid_: campeonato, torneio

**Time**:
Um dos 24 clubes fictícios, com identidade própria do projeto, que disputam a Liga. Cada Time está numa Série e tem rivais fixos, com quem faz o Clássico (dois rivais para cada Time da Série A de 16, desde a T2).
_Avoid_: equipe, clube, lado, seleção

**Perfil do Time**:
O Instagram que um Jogador criou para o Time e que o dono reconheceu como oficial, a pedido pela DM. É um por Time: fica o primeiro que pediu. Precisa ter @varzeao_da_mata na bio, usar o nome e o bicho do Time (o escudo pode ser próprio), não se passar pela Liga e respeitar os rivais. Ganha link na página do Time, é seguido pela Liga, pode ter artes repostadas nos Stories e entra como colaborador em todo Reels de Partida do Time. ADR-0100.
Não é Jogador: o Perfil do Time (o atual e os já trocados) não se inscreve nem vota, e se já tinha virado Jogador sai do Elenco. ADR-0145.
_Avoid_: perfil oficial da Liga, conta do time, página do time

**Perfil de Torcida**:
Qualquer outro Instagram sobre um Time que não seja o Perfil do Time, como um segundo perfil do mesmo Time. Pode existir à vontade, mas não ganha nenhum dos benefícios do Perfil do Time. ADR-0100.
_Avoid_: perfil falso, fã-clube

**Elenco**:
Todos os Jogadores inscritos num Time. A Inscrição fica aberta durante toda a Temporada, então o Elenco cresce ao longo dela.
_Avoid_: plantel, grupo, squad

**Banco**:
Os reservas de um Time numa Partida da T2: todos que sobraram da Escalação, na ordem da fila do rodízio. Podem entrar no intervalo, pela Substituição. ADR-0061.
_Avoid_: reservas, suplentes

**Substituição**:
A troca do intervalo, só na T2: sai quem tem Nota parcial abaixo de 5 (até 2 por Time) e entra um reserva do Banco da mesma Posição. Goleiro só por goleiro; na linha, sem reserva da Posição, entra um de outra Posição de linha. O reserva que entrou conta jogo. ADR-0061.
_Avoid_: troca de jogador, mudança

**Escalação**:
Os 7 Jogadores de um Time que entram em campo numa Partida, escolhidos do Elenco por rodízio. As Partidas são de futebol society.
_Avoid_: titulares, time titular, onze

**Candidatos a Craque**:
Os 5 Jogadores com maior Nota da Partida numa Rodada, em cada Série, exibidos no Resumo da Rodada como as únicas opções de voto.
_Avoid_: indicados, finalistas, top 5

**Craque da Rodada**:
O Candidato a Craque mais votado pelo público em cada Série, revelado no Reels da primeira Partida do dia seguinte. Cada Candidato tem a letra da Série e um número (A1 a A5 e B1 a B5, da maior Nota para a menor). Vota-se comentando o número no Resumo da Rodada (um voto por @, vale o último, inclusive em si mesmo) ou clicando no site (um voto por aparelho, vale o primeiro). Os dois somam.
_Avoid_: MVP, melhor em campo, destaque (e não confundir com a Seleção da Rodada, que é por Posição e não tem voto)

**Seleção da Rodada**:
O time ideal da Rodada em cada Série: o Jogador de maior Nota em cada Posição, chamado de Muralha (goleiro), Carrapato (zagueiro), Garçom (meia) e Matador (atacante); a partir da T4 também Motorzinho (lateral), Cão de Guarda (volante) e Liso (ponta) (ADR-0148). Sai automática no Resumo da Rodada, sem voto, e não mexe na Escalação: vira troféu na Carreira. Vale a vaga em que o Jogador jogou (a Nota é por ela): fora de posição, a cartela mostra a vaga e, entre parênteses, a Posição do cadastro (ADR-0134). A Seleção da Temporada usa a maior Nota média (com pelo menos 10 jogos na Posição a partir da T5, ou quem mais jogou nela se ninguém chegar a 10; até a T4, 3 jogos; ADR-0236) e sai no Resumo da Temporada. Desde a Temporada 2. ADR-0041.
_Avoid_: destaque da rodada, time da rodada, melhores da posição

**Craque da Temporada**:
O melhor Jogador da Temporada em cada Série, eleito pelo público entre os 5 da Série com a maior nota média (com pelo menos 3 jogos). A votação abre no Resumo da Final e fecha às 18h do dia seguinte; o anúncio sai às 19h, num Reels próprio.
_Avoid_: craque do campeonato, MVP da temporada, bola de ouro

**Título**:
A conquista da Temporada. Conta para o Time campeão e para cada Jogador dele que entrou em campo pelo menos uma vez naquela Temporada.
_Avoid_: taça, troféu (troféu é o nome genérico de qualquer conquista no Card)

**Estrela de Título**:
A estrela acima do escudo do Time, uma por Título: dourada para a Série A (ou a Liga da T1), prata para a Série B, verde-esmeralda para a Copa (ADR-0088, ADR-0146) azul para a Supercopa (ADR-0175) e branca para o Mundial da Mata, a primeira da fila (ADR-0211). Repetir o Título soma outra estrela, e ela aparece assim que o Título é decidido (ADR-0234).
_Avoid_: estrelinha, selo (Selo é o da Temporada 1, do Jogador)

**Temporada**:
Um ciclo completo da Liga, com duração de 7 a 10 dias.
_Avoid_: edição, season

**Rodada**:
O conjunto de Partidas disputadas num mesmo dia da Temporada; há exatamente uma Rodada por dia. Na Temporada 1, às 12h, 14h, 16h e 18h. Da T2 em diante, a Série B joga das 11h às 14h, um jogo por hora, e a Série A das 15h às 18h, com dois jogos em cada horário (ADR-0058). No Mata-mata, as Partidas ocupam os últimos horários do dia.
_Avoid_: jornada, dia de jogo

**Resumo da Rodada**:
O Reels das 19h que fecha o dia: placares e tabelas das duas Séries, Novos Contratados e Candidatos a Craque de cada Série. Nenhuma Partida da Rodada acontece depois dele.
_Avoid_: compacto, melhores momentos, recap

**Virada da Temporada**:
Do jogo que decide a Liga até a Abertura da Temporada seguinte, na noite do outro dia. Tem dois Reels automáticos: o Fim da Temporada (20h) e a Abertura (21h do dia seguinte) (ADR-0226).
_Avoid_: transição, encerramento

**Retrospectiva**:
O Fim da Temporada da última Temporada do ano: além do agradecimento, relembra os campeões das últimas Temporadas, os totais da Liga e os recordistas (ADR-0226).
_Avoid_: recap, melhores do ano

**Pré-temporada**:
Os dias antes da primeira Rodada de uma Temporada, dedicados a apresentar os Times, captar Inscrições e abrir a Janela de Transferências. Até a T2, sem Partidas; a partir da T3, termina com os dias da Copa (3 com 16 Times, 5 com 20), depois que a Janela fecha (ADR-0088, ADR-0178).
_Avoid_: aquecimento, lançamento

**Clássico**:
Partida entre os dois Times de um par de rivais fixos. Desde a T2, cada Time da Série A de 16 tem dois Clássicos, os dois no seu Grupo (ADR-0066). Na T3 em diante, só acontece na Fase de Liga se os dois estiverem na mesma Série; os segundos Clássicos também abrem a Copa (ADR-0088). Cai no calendário por sorteio, como qualquer Partida, mas ganha abertura especial no Reels e as ações valem o dobro para as Habilidades (e o limite por Partida também dobra).
_Avoid_: derby, rivalidade, jogo grande

**Goleada**:
Vitória em que o vencedor faz 4 gols ou mais e abre 3 ou mais de vantagem (4×0, 4×1, 5×2; um 4×3 não é). O narrador comemora no gol que confirma a Goleada (uma vez por Partida) e no Fim de jogo. ADR-0026.
_Avoid_: lavada, surra, massacre

**Rei do Clássico**:
O Jogador que decidiu um Clássico; o título fica registrado no seu Card.
_Avoid_: herói do clássico, decisivo

**Fase de Liga**:
A primeira parte da Temporada. Na Temporada 1, turno único entre os 8 Times em 7 Rodadas. Da T2 em diante, a Série A (16 Times) faz turno único em 15 Rodadas e a Série B (8 Times) faz turno e returno em 14, para as duas terminarem juntas; o Mata-mata vem nas Rodadas 16 e 17 (ADR-0058).
_Avoid_: fase de grupos, classificatória

**Pontos corridos**:
O formato da Liga da T5 em diante: cada Série joga turno e returno, 18 Rodadas, sem Semifinais nem Final, e o 1º da tabela é o campeão. Sobem 3 e caem 3 (ADR-0187).
_Avoid_: campeonato corrido, liga sem final

**Turno**:
Cada metade da Liga nos pontos corridos: o primeiro vai até a Rodada 9 e o segundo, da 10 à 18, repete os jogos com o mando trocado. Cada Jogador tem uma Transferência por turno (ADR-0187).
_Avoid_: fase, etapa, returno como nome da segunda metade inteira

**Título garantido**:
Quando nenhum resultado que falta tira o 1º lugar de um Time. Ele já é chamado de campeão; a taça é na última Rodada (ADR-0187).
_Avoid_: campeão antecipado, campeão matemático

**Mata-mata**:
A parte final da Temporada, disputada em cada Série, com semifinais (1º × 4º e 2º × 3º) e final entre os 4 melhores da Fase de Liga. Na Série B, os dois finalistas ganham o Acesso. Empate vai para a Disputa de pênaltis. Só joga o Mata-mata quem já podia jogar o último jogo do Time na Fase de Liga; quem se inscreve depois entra no Elenco e estreia na próxima Temporada, ou antes, no Amistoso do Time (ADR-0201). ADR-0057.
_Avoid_: playoffs, eliminatórias

**Amistoso**:
Partida fora da competição entre dois Times sem jogo oficial no dia, nos dias da Copa e do Mata-mata: quem já caiu da Copa, quem ficou fora do Mata-mata e, no dia da Final, quem perdeu a Semifinal. Rodízio: quem menos se enfrentou na Temporada joga junto, e o Clássico só tem prioridade se os dois ainda não se enfrentaram na Temporada (ADR-0138). Um por horário livre, nunca junto de jogo oficial. Vale metade para a Habilidade e metade das Moedas de gol e assistência, sem Salário a mais; não conta na Tabela, na Artilharia nem no Craque, e o cartão fica só nele. Empate fica empatado (ADR-0129).
_Avoid_: jogo-treino, festival, rachão

**Copa**:
O Mata-mata com todos os Times das duas Séries, a partir da T3, nos últimos dias da Pré-temporada. Com 16 Times, em 3 dias: Oitavas de Clássico, Quartas e Semifinais, Final. Com 20, em 5 dias, uma etapa por dia: Fase do Clássico, Repescagem, Quartas, Semifinais e Final (ADR-0178). Jogo único, com Disputa de pênaltis no empate. Habilidade, Cartões e Moedas valem; a Suspensão da Copa só vale dentro dela (ADR-0088).
_Avoid_: copinha, torneio, taça

**Oitavas de Clássico**:
As oitavas da Copa, formadas pelos 8 segundos Clássicos (Onça×Leão, Capivara×Sucuri etc.), que cobrem os 16 Times. Valem como Clássico completo (ADR-0088).
_Avoid_: oitavas, primeira fase

**Título da Copa**:
A conquista da Copa. Conta para o Time campeão e para cada Jogador dele que entrou em campo na Copa; dá a Estrela de Título verde-esmeralda e 40 Moedas (ADR-0088, ADR-0146).
_Avoid_: taça da Copa, Título (sozinho é o da Série)

**Expansão**:
A entrada de 4 Times novos na Série B quando 90% das vagas da Liga estão ocupadas no fim da Fase de Liga. Naquela virada ninguém cai da A e 2 sobem, e as Séries ficam com 10 Times cada (ADR-0093). A partir da T4 a régua conta 30 vagas por Time (ADR-0148).
_Avoid_: ampliação, inchaço

**Fase do Clássico**:
O primeiro dia da Copa com 20 Times: 10 Clássicos, um por Time (ADR-0093). Com 16 Times, são as Oitavas de Clássico. Da T5 em diante, os jogos seguem o Rodízio do Clássico (ADR-0176).
_Avoid_: primeira fase, preliminar

**Rodízio do Clássico**:
Da T5 em diante, a Fase do Clássico alterna a cada Copa: Temporada ímpar joga os Clássicos originais (Capivara × Onça…), par joga os segundos (Onça × Leão…). Até a T4, sempre os segundos (ADR-0176).
_Avoid_: sorteio dos clássicos, troca de rivais

**Ranking da Copa**:
A ordem dos vencedores da Fase do Clássico na Copa com 20. Da T5 em diante, pelo saldo de gols no Clássico, depois gols marcados e sorteio (ADR-0186); na T4, pela Fase de Liga da Temporada anterior. Dos 10 que vencem na Fase do Clássico, os 6 primeiros vão direto às Quartas e os outros 4 jogam a Repescagem (ADR-0180).
_Avoid_: cabeça de chave, classificação da Copa

**Repescagem**:
Na Copa com 20 Times, os 2 jogos entre os 4 últimos do Ranking da Copa; os 2 vencedores vão às Quartas, no dia seguinte (ADR-0093, ADR-0178).
_Avoid_: playoff, preliminar

**Supercopa**:
Jogo único entre o campeão da Série A e o campeão da Copa, abrindo a Temporada. Planejado para a T4 (ADR-0092).
_Avoid_: superfinal, desafio dos campeões

**Mundial da Mata**:
A cada 4 Temporadas, um mata-mata com todo Time que ganhou Título no ciclo, jogado antes da Supercopa que abre a Temporada seguinte. O primeiro abre a T5, com os Títulos da T1 à T4. Só joga quem já estava inscrito no fim da Temporada anterior; quem chega depois aparece como "Não joga o Mundial" e estreia na Copa (ADR-0241). O campeão ganha a estrela branca (ADR-0211).
_Avoid_: Copa dos Campeões, Supercopa de 4, mundial de clubes

**Prêmios do Mundial**:
Chuteira de Ouro, Garçom de Ouro, Muralha de Ouro e Luva de Ouro: os prêmios individuais do Mundial da Mata, no lugar do Craque (ADR-0211).

**Briga pelo Mata-mata**:
Na **Reta final** (as 3 últimas Rodadas da Fase de Liga, ADR-0141), a situação de cada Time em relação às 4 vagas do Mata-mata: **Garantido** (nenhum resultado que falta o tira dos 4 primeiros, contando os desempates), **Eliminado** (nenhum resultado o coloca entre os 4) ou "depende" (ainda depende de outros resultados). O Narrador e as plaquinhas embaixo do placar mostram também do que o Time precisa e o que acontece "se terminar assim". ADR-0053.
_Avoid_: classificado matematicamente, G4

**Briga contra o Rebaixamento**:
Na Reta final, a situação de quem pode cair, com a mesma conta da Briga pelo Mata-mata: **Salvo**, **Rebaixado** ou ameaçado. A plaquinha do Time fala dela quando ele já está fora do Mata-mata e ainda não está Salvo; o jogo em que só ela está em jogo "vale a permanência". ADR-0115.
_Avoid_: briga contra a degola, Z4

**Números do jogo**:
Estatísticas da Partida a partir da T4: chutes, chutes no gol e defesas do goleiro de cada Time, no tempo normal, contados pelos lances. Cartela no fim do Reels (antes do "Fim de jogo") e bloco no Replay. ADR-0158, ADR-0209.
_Avoid_: scout, stats

**Números dos Jogadores**:
A aba Jogadores da página da Partida encerrada, a partir da T4: a Nota e o que cada um fez (gols, assistências, defesas, chutes, dribles, desarmes, posses ganhas…), da maior Nota para a menor. Os chutes seguem a regra dos Números do jogo. Não tem durante o Ao Vivo. No celular mostra um Time de cada vez, começando pelo de quem tem Vínculo, que vê a própria linha marcada.
_Avoid_: scout, stats

**Chances**:
Cartela do Resumo da Rodada, da metade da Fase de Liga (a Rodada 4 de 7) até a penúltima Rodada: a chance de cada Time ir às Semifinais e de cair, por Grupo (ou por Série). Os jogos que faltam são simulados 20 mil vezes, todos com chances iguais, com os desempates da tabela. Quando é certo de verdade, aparece o selo **Na semi**, **Fora**, **Caiu** ou **Salvo**; sem certeza, nunca 0% nem 100% ("<1%", ">99%"). No Resumo da última Rodada, vira a cartela **Fim da Fase de Liga**, só com os selos. ADR-0099.
_Avoid_: probabilidade, previsão, palpite (o Palpite é outra coisa)

**Disputa de pênaltis**:
Como se decide um jogo do Mata-mata (Semifinal ou Final) que termina empatado nos 90 minutos. Aparece cobrança por cobrança no Ao Vivo, no Replay e no Reels; o Ao Vivo do Mata-mata dura até 8 minutos para caber a disputa.
Também decide os jogos empatados da Copa. A ordem é a dos Batedores escolhidos pelo Capitão; sem escolha, ATA, ATA, MEI, MEI, ZAG, ZAG, GOL (ADR-0091).
A partir da T6, só depois de a Prorrogação também terminar empatada (ADR-0210).
_Avoid_: penalidades

**Duelo**:
O confronto entre Jogadores envolvidos num lance, decidido pelas Habilidades de cada um somadas a uma dose moderada de sorte. Uma jogada tem até quatro: posse (Passe do meia contra Defesa do meia rival), criação (Passe do meia contra Defesa de um zagueiro), atacante contra o outro zagueiro (Drible ou Finalização contra Defesa: Drible, Bloqueio, desarme ou chute marcado) e finalização (Finalização contra Goleiro). O pênalti é Finalização contra Goleiro.
_Avoid_: disputa, embate, lance

**Falta**:
Desarme feito de forma irregular, que dá bola parada ao Time que atacava: pênalti dentro da área, chute direto com Barreira na entrada da área, jogada ensaiada mais longe. Pode dar Cartão. ADR-0024.
_Avoid_: infração

**Barreira**:
Os jogadores do Time que defende enfileirados na frente do chute direto de Falta. O chute pode bater nela antes de chegar ao goleiro. ADR-0024.
_Avoid_: muralha

**Ritmo**:
Quantos lances de ataque uma Partida tem, sorteado para cada Partida e, a partir da Temporada 2, puxado um pouco pela Postura dos dois Times: jogo travado tem poucos, jogo aberto tem muitos. Com 11 em campo, a Postura pesa mais e a Formação e o Clássico também contam (ADR-0194). ADR-0016.
_Avoid_: intensidade, velocidade

**Nota da Partida**:
A avaliação de 0 a 10 de um Jogador escalado, calculada pelas ações típicas da sua Posição e pelo resultado do Time, em relação ao que se esperava do seu OVR e, na T4, da Formação do Time. Cartão e pênalti perdido no jogo baixam a Nota (ADR-0189). A partir do 3º gol, cada gol vale um bônus; com Nota igual, o Candidato com mais gols fica na frente (ADR-0188). Escolhe os Candidatos a Craque e o Craque da Temporada; não mexe no OVR (quem mexe são as Habilidades).
_Avoid_: rating, avaliação, desempenho

**Narrador**:
A voz que narra a Partida, no Reels e no Ao Vivo: uma de cinco, sorteada pela semente da Partida. Cada Narrador tem a sua voz e o seu jeito de narrar (ADR-0032). Nunca fala o @ e só comenta o que aparece na tela. Na T1, fala dos Jogadores pela Posição e pelo Time e diz o apelido só nos gols; a partir da T2, diz o apelido em toda fala de Jogador (na primeira vez, junto com a Posição e o Time) e fica pela Posição e pelo Time só com quem não tem apelido falável (ADR-0059). Nos Resumos também fala o apelido: na Seleção, no Craque, no artilheiro, no melhor goleiro e nos novos contratados (ADR-0237).
_Avoid_: Locutor da Liga, locutor, comentarista, voz

**Voz reserva**:
A voz que o Narrador usa quando a cota do dia acaba no modelo principal e no lite: uma voz pronta de outro modelo, diferente da sua (ADR-0133). Sem nenhuma cota, a narração do Ao Vivo fica para ser refeita depois, em vez de sair muda (ADR-0132).
_Avoid_: voz de emergência, voz de backup

**Toque de bola**:
O trecho entre um lance e outro, em que o Time que vai atacar troca passes até a jogada começar (ADR-0045). Depois de gol, começa com a saída de bola. No Ao Vivo, o Narrador preenche esse trecho com frases de jogo corrido, e as frases de posse só entram quando o toque de bola mostra aquilo na tela (ADR-0070).
_Avoid_: enchimento (é o nome das frases, não do trecho), posse de bola, troca de passes

**Jogada em passos**:
Da T5 em diante, a construção de cada lance antes da rota: quem tem a bola faz até 3 escolhas (toque, condução ou drible), pelas Habilidades, pela Posição e pela Postura, contra o marcador mais perto. Errar um passo acaba o lance (desarme ou falta); acertar deixa a jogada mais perigosa. Cada escolha é um **Passo** (ADR-0214).
_Avoid_: pré-jogada, troca de passes (é o Toque de bola)

**Bola buscada**:
No desenho da T5, a bola solta (parada onde o lance anterior a deixou) espera no lugar até quem vai jogar correr até ela; não volta sozinha ao pé (ADR-0214).
_Avoid_: bola voltando, bola teleguiada

**Série**:
Cada uma das duas divisões da Liga: a Série A, de cima, e a Série B. A T2 tem só a Série A, com 16 Times em dois Grupos; da T3 em diante, cada Série tem 8 (ADR-0062 e ADR-0064). Cada Série tem a sua Fase de Liga, o seu Mata-mata, o seu Título e os seus Craques.
_Avoid_: divisão, grupo, chave

**Grupo**:
Na T2, cada uma das duas metades da Série A de 16: o Grupo do Barro e o Grupo do Galho, com 8 Times cada e os Clássicos juntos. Cada Time joga contra os outros 7 do seu Grupo; os 2 primeiros vão às Semifinais (1º de um contra o 2º do outro) e os 4 últimos caem para a Série B da T3 (ADR-0064).
_Avoid_: chave, conferência, divisão

**Acesso**:
A subida de um Time da Série B para a Série A no fim da Temporada. Ganham o Acesso os dois finalistas do Mata-mata da Série B.
_Avoid_: promoção, subida

**Rebaixamento**:
A descida de um Time da Série A para a Série B no fim da Temporada. Os Jogadores descem com o Time. No fim da T2, caem os quatro últimos de cada Grupo e formam a Série B da T3; da T3 em diante, caem os dois últimos (ADR-0062 e ADR-0064).
_Avoid_: descenso, queda, degola

**Capitão**:
O Jogador com mais Partidas por um Time, que escolhe a Postura e a Formação antes de cada Partida. Se não tiver Vínculo ou estiver suspenso, a faixa passa para o próximo com Vínculo. O dono pode pôr a faixa à mão num Jogador, que fica na frente da ordem até o dono tirar ou ele mudar de Time (ADR-0079). A partir da T3 fica com os Batedores, os cobradores, a Chamada da Presença, a Marcação individual, o Grito da Temporada e a Braçadeira (ADR-0112). A partir da T4, não decide mais nada do que é do Técnico: sem Técnico, o Time joga no padrão (ADR-0158). Quem fica 3 jogos do Time sem nenhuma escolha de Capitão perde a faixa até a Temporada seguinte, e ela vai para o próximo ativo da ordem (ADR-0114).
_Avoid_: líder, dono do time

**Técnico**:
O seguidor que não joga e cuida de um Time a partir da T3: decide a Postura, a Formação, até 3 titulares fixados (5 a partir da T4), os Pedidos de Transferência, os Convites, a Fila e, a partir da T4, o Uniforme. A partir da T4 só ele decide (ADR-0158), e só ele ganha o Bônus tático; na T3 o Capitão ainda decide sem Técnico. Precisa da aprovação do dono e de um Vínculo de Técnico. Um Jogador vira Técnico pendurando as chuteiras (ADR-0111). Ao deixar o cargo, quem já jogou volta ao Time e à Posição de antes, se tiver vaga; sem vaga, fica Sem Time (ADR-0140).
_Avoid_: treinador, professor, comandante

**Sem Time**:
Quem pendurou as chuteiras para ser Técnico, deixou o cargo e não voltou ao Elenco porque a Posição estava cheia. Aparece na listagem de Jogadores, mas não é escalado. O dono o coloca num Time pelo mover-jogador (ADR-0140).

**Pendurar as chuteiras**:
Deixar de jogar para virar Técnico. O Jogador sai do Elenco quando o dono aprova, guarda o boneco, a Carreira, as Moedas e os Itens, e pode voltar a jogar na Janela seguinte (ADR-0111). O número da camisa fica livre: o Técnico não veste camisa (ADR-0127).
_Avoid_: aposentar, parar

**Titular fixado**:
Um dos até 3 Jogadores que o Técnico garante no próximo jogo, mesmo sem Presença; as outras vagas seguem o rodízio. O mesmo Jogador só pode ser fixado uma vez a cada 2 jogos do Time (ADR-0111).
_Avoid_: titular absoluto, intocável

**Sugestão do Capitão**:
(Fim na T4, ADR-0158.) A Postura, a Formação e até 3 titulares que o Capitão sugeria ao Técnico. Não vale mais: Técnico que não decide deixa o Time no padrão.
_Avoid_: recomendação, palpite

**Pedido de Transferência**:
A Transferência que, a partir da T3, espera o aceite do Técnico (ou do Capitão) do Time de destino: 24 horas, e o silêncio vale como aceito. Recusado, não gasta a troca (ADR-0111). Aceito com a Copa rolando, a troca é feita depois da Final (ADR-0166).
_Avoid_: proposta, solicitação

**Convite**:
O Interesse de um Time por um Jogador de outro Time, mandado pelo Técnico (ou pelo Capitão). Aceito, o Jogador troca na hora (ADR-0111). Quem não tem Vínculo só pode ser convidado se o Time dele tiver quem possa segurar (ADR-0151).
_Avoid_: proposta, sondagem, oferta

**Troca casada**:
Dois Jogadores da mesma Posição, em Times diferentes, trocando de lugar sem precisar de vaga. Os dois precisam aceitar (ADR-0111). Quem não tem Vínculo só entra numa Troca casada se o Time dele tiver quem possa recusar (ADR-0149).
_Avoid_: permuta, troca simples

**Teto do Elenco**:
Da T5 em diante, o máximo de Jogadores com que um Time ainda recebe gente: a média da Liga mais 4. No teto, só entra alguém na Posição em que o Time não tem ninguém; os outros vão para o Time sem ninguém na Posição e com o menor Elenco (ADR-0227).
_Avoid_: lotação, trava, equilíbrio

**Fila de espera**:
A ordem de chegada de quem quer uma Posição cheia num Time, novato ou veterano. Quando abre a vaga, o primeiro entra ou vira Pedido (ADR-0111). Passa de uma Temporada para a outra (ADR-0172).
_Avoid_: lista de espera, reserva

**Marcação individual**:
O rival de linha que o Capitão manda um zagueiro ou meia seu marcar de perto, em segredo até o Corte: mais vantagem nos duelos contra ele, mais faltas (ADR-0112).
_Avoid_: marcação homem a homem, encaixe

**Chamada da Presença**:
O Aviso que o Capitão manda, uma vez por jogo, para o Elenco confirmar a Presença antes do Corte (ADR-0112).
_Avoid_: convocação

**Grito da Temporada**:
O Grito de guerra que o Capitão escolhe na Janela entre 3 opções, valendo a Temporada toda (ADR-0112).
_Avoid_: hino, música

**Braçadeira**:
A faixa de Capitão no braço do boneco em campo (ADR-0112).
_Avoid_: faixa, tarja

**Área técnica**:
O pedaço da beira do campo, logo abaixo da faixa do Time na Arquibancada, com o Banco de madeira e o boneco do Técnico. Aparece a partir da Rodada 4 da Liga da T3; sem Técnico, fica vazia (ADR-0111).
_Avoid_: banco de reservas, casinha

**Postura**:
A atitude do Time numa Partida (Ofensiva, Equilibrada ou Defensiva), escolhida em segredo até o Corte e mostrada para todos junto com a Escalação (ADR-0203): pelo Capitão até a T2, pelo Capitão ou pelo Técnico na T3 e só pelo Técnico a partir da T4 (ADR-0158). Sem escolha, é Equilibrada. As três formam um ciclo: Ofensiva vence Equilibrada, que vence Defensiva, que vence Ofensiva (Bônus tático). A partir da T6, muda um degrau nas paradas conforme o placar: mais ofensiva para quem perde, mais defensiva para quem ganha por 2 ou mais (ADR-0210).
_Avoid_: tática, estratégia, esquema

**Batedores**:
A ordem dos 5 primeiros cobradores da Disputa de pênaltis, escolhida pelo Capitão junto com a Formação e a Postura, a partir da T3. Quem não está em campo é pulado; depois dos 5, vale a ordem automática (ADR-0091).
_Avoid_: cobradores, lista de pênaltis

**Plano do Time**:
A Formação, a Postura e, a partir da T3, os Batedores, os titulares fixados, os cobradores e a Marcação escolhidos para o próximo jogo, mostrados na página do Time para o Técnico e para quem tem Vínculo com um Jogador daquele Time (a Marcação fica em segredo para o rival). O Técnico e o Capitão fazem as escolhas ali. A escalação provável dessa página sai na Formação do plano. Para quem é do Time, ela sai como a Escalação sairia se o Corte fosse agora, já com a Presença (ADR-0216). ADR-0086, ADR-0091 e ADR-0111. Antes da T3, Plano do Capitão.

**Formação**:
O desenho do Time em campo na Temporada 2: quantos zagueiros, meias e atacantes jogam (2-2-2, 2-3-1, 3-2-1 ou 3-1-2; o goleiro é sempre um). Escolhida pelo Capitão junto da Postura, até o Corte; sem escolha, 2-2-2. Sai para todos junto com a Escalação (ADR-0203). As vagas da Escalação seguem a Formação. ADR-0044. A partir da T4, com 11 em campo, as Formações são 4-4-2 (padrão), 4-3-3, 3-5-2, 4-2-3-1, 5-3-2 e 4-1-2-1-2 (ADR-0148). Na T5 são 10: as 6 da T4 (o 4-4-2 agora com dois volantes) e mais 4-3-3 (2), o 4-3-3 ofensivo, com três meias e sem volante; 3-4-3; 5-4-1; e 4-2-4, pedidas no Mural de ideias (ADR-0212). Com a T5 em andamento viraram 15: saiu o 4-3-3 (2), que o 4-3-3 com vaga flexível já cobre, entraram 4-3-2-1, 4-2-1-3, 3-4-2-1, 4-4-1-1, 4-2-2-2 e 4-1-4-1, e o 3-4-3 e o 5-4-1 passaram a ter dois meias no meio (ADR-0243).
_Avoid_: esquema tático, sistema, escalação (a Escalação é quem joga)

**Vaga flexível**:
Da T5 em diante, a vaga de uma Formação que aceita outra Posição quando falta gente na dela: o volante na vaga do meia no 4-3-3, o ponta na do ala no 3-5-2. Quem entra joga na própria Posição, com o OVR cheio. É automática, pelo Elenco. ADR-0243.
_Avoid_: fora de posição (é quem joga na vaga de outra Posição, com o OVR da vaga)

**Fora de posição**:
O Jogador que ocupa a vaga de outra Posição porque a Formação pediu mais gente numa Posição do que o Time tinha disponível. Joga com o OVR calculado pelos pesos da vaga. ADR-0044. Na T4 o par vizinho vem primeiro: LAT↔ZAG, VOL↔MEI e PON↔ATA (ADR-0148).
_Avoid_: improvisado, adaptado

**Jogada da Formação**:
O lance próprio de cada Formação, que aparece no vídeo e o Narrador chama pelo nome: Tabela (2-3-1), Cobertura (3-2-1) e Ligação direta (3-1-2). O 2-2-2 não tem. ADR-0044. Na T5 qualquer Formação faz qualquer Jogada, e cada uma das 10 Formações de 11 tem a sua, que sai bem mais nela e de fato muda o lance: Bola na área (4-4-2), Um contra um (4-3-3), Ligação direta (3-5-2), Enfiada (4-2-3-1), Cobertura (5-3-2), Tabela (4-1-2-1-2), Chegada (4-3-3 (2)), Jogo de ala (3-4-3), Contragolpe (5-4-1) e Blitz (4-2-4). As 6 do ADR-0243 repetem uma delas: Tabela (4-3-2-1), Um contra um (4-2-1-3), Jogo de ala (3-4-2-1), Enfiada (4-4-1-1), Chegada (4-2-2-2) e Contragolpe (4-1-4-1). O nome aparece embaixo do placar durante o lance (ADR-0212).
_Avoid_: jogada ensaiada (é a cobrança de falta curta)

**Tabela**:
Jogada da Formação do 2-3-1: o meia que cria toca para outro meia (o apoio) e recebe de volta antes de criar, o que deixa a criação mais fácil.
_Avoid_: tabelinha, parede, um-dois

**Cobertura**:
Jogada da Formação do 3-2-1: quando o atacante dribla o marcador, o zagueiro da sobra (o terceiro zagueiro) chega para mais um desarme.
_Avoid_: sobra, segundo homem

**Bola na área**:
Jogada da Formação do 4-4-2 na T5: os pontas cruzam e a dupla de ataque ganha mais pelo alto.
_Avoid_: chuveirinho

**Um contra um**:
Jogada da Formação do 4-3-3 na T5: o ponta parte para cima do lateral e corta para dentro mais vezes e melhor.
_Avoid_: mano a mano

**Enfiada**:
Jogada da Formação do 4-2-3-1 na T5: o meia que cria passa direto para o atacante, que finaliza.
_Avoid_: passe em profundidade, assistência

**Chegada**:
Jogada da Formação do 4-3-3 (2) na T5: um segundo meia entra na área e finaliza.
_Avoid_: infiltração, elemento surpresa

**Jogo de ala**:
Jogada da Formação do 3-4-3 na T5: o lateral vira ala, corre o corredor e cruza.
_Avoid_: ala (é só a vaga), apoio do lateral

**Contragolpe**:
Jogada da Formação do 5-4-1 na T5: mais contra-ataques depois de roubar atrás, e o rival recompõe com mais dificuldade.
_Avoid_: contra-ataque (é o lance de qualquer Formação)

**Blitz**:
Jogada da Formação do 4-2-4 na T5: pressiona a saída do rival e rouba mais bolas no campo de ataque, mas dá mais contra-ataque ao rival.
_Avoid_: pressão (é o "pressão!" da Postura), marcação alta

**Movimento sem bola**:
A partir da T5, com 11 em campo, quem não está na jogada também joga na tabela, no drible e na bola longa: o adversário mais perto pressiona o portador, o segundo faz a cobertura e dois companheiros se oferecem para o passe ou atacam a área. Só muda o desenho, nunca o resultado (ADR-0202).
_Avoid_: animação extra, marcação

**Pressão**:
A partir da T5, com 11 em campo, como o Time defende sem a bola: Baixa (espera atrás), Normal (padrão) ou Alta (sobe a linha). Só o Técnico escolhe, no Plano do Time do site, em segredo até o Corte; na Liga, sai para todos junto com a Escalação (ADR-0240). Alta rouba mais na saída de bola e atrapalha a saída curta, mas deixa espaço nas costas (bola longa e contra-ataque do rival rendem mais); Baixa é o contrário.
_Avoid_: marcação alta, pressing

**Ligação direta**:
Jogada da Formação do 3-1-2: um zagueiro lança direto para os atacantes, sem passar pela criação do meia. Ele leva a assistência; se o rival corta, é desarme.
_Avoid_: chutão, bola longa, lançamento (o lançamento é só um estilo do desenho)

**Cartão**:
Punição a um Jogador na Partida. O vermelho expulsa na hora, e o Time segue com um a menos. Dois amarelos na Temporada, ou um vermelho, dão Suspensão.
_Avoid_: advertência, punição

**Suspensão**:
Uma Partida em que o Jogador fica fora da Escalação por causa de Cartões. Aparece no Elenco (selo "Suspenso"), na página do Jogador e no bloco "Suspensos" da Partida; o cartão que dá Suspensão avisa "Fora do próximo jogo" na transmissão (ADR-0116).
_Avoid_: gancho, punição

**Pendurado**:
Jogador com um amarelo na série (amarelos ímpares na Temporada): mais um e ele cumpre Suspensão no jogo seguinte do Time. ADR-0116.
_Avoid_: ameaçado, na corda bamba

**Presença**:
A confirmação, feita pelo site ou comentando CONFIRMO até o Corte, de que o Jogador quer jogar o próximo jogo do Time. Quem confirmou passa na frente no rodízio da Escalação. O Plano do Time mostra quem confirmou, quem falta e se cada um vai jogar. ADR-0023 e ADR-0216.
_Avoid_: check-in, convocação

**Partidas Fora**:
As Partidas seguidas do próprio Time em que o Jogador ficou fora da Escalação, contadas desde a última que jogou (ou desde a Inscrição). Quem chega a 2 Partidas Fora passa na frente no rodízio da Escalação, no mesmo nível da Presença. ADR-0043. O Técnico vê o número ao fixar titulares ("2 jogos sem atuar").
_Avoid_: banco, jejum, tempo parado

**Especialização**:
A função que o Jogador escolhe dentro da sua Posição (por exemplo Artilheiro, Volante, Xerife ou Paredão), que dá um bônus num Duelo e um custo pequeno em outro. São 3 por Posição, no máximo uma valendo em cada jogo, trocada uma vez por Rodada. ADR-0023. Na T4 a Especialização Volante do meia passa a se chamar Marcador, para não confundir com a Posição Volante, e as Posições novas ganham as suas: Ala, Lateral Fixo e Construtor (LAT); Cabeça de Área, Volante Passador e Carregador (VOL); Driblador, Cruzador e Ponta Artilheiro (PON) (ADR-0148).
_Avoid_: estilo, classe, perfil, função

**Treino**:
O mini-jogo de timing do site/App em que o Jogador escolhe uma Habilidade e ganha até 1 ponto nela sem precisar jogar, conforme a Nota do Treino. Vale uma sessão por dia (vira à meia-noite de Brasília), para todo Jogador com Vínculo, inclusive entre uma Temporada e outra (ADR-0235). Até a T3, era a Habilidade de foco que fazia os ganhos dela subirem mais rápido nos jogos (ADR-0023); a partir da T4, é o mini-jogo (ADR-0159).
_Avoid_: foco, upgrade, boost, minigame

**Bônus de Ouro**:
O ganho 1,5x do Treino para quem vem de 7 dias seguidos com Ouro. Vale a cada novo Ouro seguido e acaba num Treino abaixo de Ouro ou num dia sem treinar (ADR-0194).
_Avoid_: boost, buff, combo

**Nota do Treino**:
O resultado da sessão de Treino, pelos toques (Perfeito 2, Bom 1, Erro 0): Ouro só com todos Perfeitos (100% do ganho), Prata a partir de 60% dos pontos (80% do ganho), Bronze a partir de 35% (60%) e Completou abaixo disso (40%). É calculada no servidor a partir dos toques. ADR-0159.
_Avoid_: medalha, rank, pontuação

**Resenha**:
O comentário do Jogador no Reels do último jogo do próprio Time, feito até o Corte da Partida seguinte. Quem tem Resenha e é escalado ganha Habilidade 50% mais rápido naquela Partida. A partir da T2, se a Partida seguinte for o Clássico, quem tem Resenha também passa na frente no rodízio da Escalação, logo depois do Craque e no mesmo nível da Presença. ADRs 0034 e 0039.
_Avoid_: engajamento, bônus de comentário, interação

**Canto**:
O lado escolhido por batedor e goleiro na Disputa de pênaltis; quem não escolhe tem o canto sorteado. ADR-0023.
_Avoid_: lado, direção

**Janela de Transferências**:
O período da Pré-temporada, até o Corte do primeiro jogo da Temporada, em que qualquer Jogador pode trocar para qualquer Time, de qualquer Série, desde que o destino tenha vaga na Posição (ADR-0171). Conta a hora do pedido. Não gasta a Transferência da Temporada (ADR-0022, ADR-0096). Ninguém entra nem sai dos Times que estão no Mundial, até serem eliminados, nem dos da Supercopa, até ela acabar (ADR-0237 e ADR-0239).
_Avoid_: mercado, janela de inverno

**Rebalanceamento**:
A redistribuição dos Elencos quando a T2 nasce, para que todos os inscritos joguem. Acontece dentro da Série A: cada Time fundador fica com os 7 primeiros inscritos, e os mais recentes vão para o Time Primo, um dos 8 Times que chegaram na T2 direto na A. Ninguém vai para a Série B (ADR-0036 e ADR-0058).
_Avoid_: rebaixamento, corte, remoção

**Time Primo**:
O Time que forma par fixo com outro. No Rebalanceamento, cada fundador tem como Primo um dos Times que chegaram na T2 (exemplo: Onça → Jacaré). Os pares com os Times guardados para a Série B (exemplo: Jacaré → Teiú) não valem enquanto esses Times não jogarem (ADR-0058 e ADR-0062).
_Avoid_: time irmão, time filial

**Fundador**:
O título de quem começa a primeira Temporada de um Time novo no Elenco dele (na T2, os 8 Times que chegaram na Série A; na Expansão, quem entra num dos 4 Times novos, pela Inscrição ou pela troca de graça, até o Corte do primeiro jogo da Temporada). Aparece na página de Carreira e dá prioridade na escolha da camisa.
_Avoid_: pioneiro, membro original

**Selo da Temporada 1**:
O selo de quem se inscreveu na Liga até o último jogo da Temporada 1. Aparece na página de Carreira e dá o Piso e o Bônus da Temporada 1 (ADR-0047). Não é o título de Fundador.
_Avoid_: fundador, veterano, OG

**Piso da Temporada 1**:
O OVR mínimo (65) dado uma vez, na Pré-temporada da T2, a quem tem o Selo da Temporada 1. Só a Habilidade principal da Posição sobe (ADR-0047).
_Avoid_: nivelamento, bônus de OVR

**Bônus da Temporada 1**:
Os ganhos de Habilidade 1,5 vez maiores, nas 2 primeiras Rodadas da T2, para quem tem o Selo da Temporada 1. Soma com a Resenha e respeita o teto por Partida (ADR-0047).
_Avoid_: buff, boost

**Partida**:
Um confronto simulado entre dois Times, com Apito Inicial marcado. Pode ser vista Ao Vivo ou em Replay no site e ganha um Reels próprio assim que termina.
_Avoid_: jogo, match

**Contra-ataque**:
Lance logo depois de o rival perder a bola com gente adiantada. Se a defesa não recompõe, o 1º zagueiro (ou, depois de escanteio, também o marcador) fica fora do lance (ADR-0015).
_Evite_: contragolpe

**Saída de bola**:
O recomeço depois de um gol: um Jogador do Time que sofreu toca a bola no meio de campo. Quem sofreu fica com a bola na maioria das vezes, mas pode perdê-la no Duelo de Posse logo depois. ADR-0045.

**Marcação dupla**:
Quando os dois zagueiros vão juntos no mesmo finalizador. O Duelo fica mais difícil para quem ataca, mas um companheiro fica livre; se o passe sai, ele chuta sem marcador. ADR-0045.

### Espetáculo

**Destaque do perfil**:
Cada bolinha fixa no perfil do Instagram da Liga (Como entrar, Como funciona, Site e App, Times, Perfis dos Times e Campeões), com capa própria e Stories estáticos que explicam a Liga. ADR-0109.

_Avoid_: highlight, story fixo (e não confundir com a Seleção da Rodada nem com o Craque da Rodada)

**Stories do dia**:
Artes de Stories geradas à mão pelo workflow `stories-do-dia`: Jogos de hoje, um Próximo jogo por Partida e as Vagas abertas por Posição de cada Grupo ou Série. ADR-0126.

**App**:
O site da Liga instalado no celular (PWA), com ícone na tela inicial e tela cheia. É o mesmo site, não um aplicativo de loja (ADR-0040).
_Avoid_: aplicativo, app nativo, baixar da loja

**Abas do App**:
A barra de baixo do site no celular: Rodada, Jogos, Tabela, Times e Mais (Jogadores, Temporada, História, Avisos). No computador fica o menu no topo (ADR-0103).
_Avoid_: menu inferior, tab bar, rodapé de navegação

**Subaba**:
Cada parte de uma tela comprida no celular, escolhida na barra logo abaixo do topo: Escalação, Elenco, Jogos e Troféus no Time; Números, OVR e Jogos no Jogador; Replay ou Ao Vivo, Escalações e Lance a lance na Partida; uma por Rodada e o Mata-mata em Jogos; um Grupo (ou Série) por vez na Tabela. No computador a tela mostra tudo, como antes (ADR-0103).
_Avoid_: aba interna, guia, tab

**Avisos**:
As notificações de jogo que o App manda no celular para quem ativou e escolheu os Times: Escalação, aviso 5 min antes do Apito Inicial, gols e fim de jogo (ADR-0042).
_Avoid_: assinatura, push, inscrição nos avisos

**Arquibancada**:
A torcida de madeira nas laterais do campo, nas cores de cada Time, que reage aos lances da Partida. Cresce com o tamanho do Elenco. É só espetáculo: não decide nenhum lance.
_Avoid_: torcida virtual, plateia, galera

**Arquibancada natalina**:
A Arquibancada nos jogos de 18 a 25 de dezembro: a maior parte da torcida de gorro e pisca-pisca na beira do campo. Vale o dia do Apito Inicial, no Reels, no Ao Vivo e no Replay (ADR-0177).
_Avoid_: modo Natal, tema natalino

**Grito de guerra**:
O canto próprio de cada Time, que a Arquibancada entoa depois de um gol do Time.
_Avoid_: hino, música, cântico

**Juiz**:
O boneco que apita as Partidas desde a T2: acompanha o lance, apita a falta e mostra o Cartão. Na T2 é só visual; a partir da T3, o Perfil do Juiz muda a chance de Falta e de Cartão (ADR-0094). Não tem nome escrito.
_Avoid_: árbitro, apitador

**Perfil do Juiz**:
O jeito de apitar do Juiz, a partir da T3: Rigoroso, Normal ou Deixa jogar, sorteado para cada Partida. Muda a chance de Falta e de Cartão; aparece na Escalação e o Narrador comenta no Apito Inicial (ADR-0094).
_Avoid_: humor do juiz, critério

**Clima**:
O tempo da Partida (sol, chuva ou lama), sorteado para cada Partida. Muda o visual e a fala do Narrador, e não decide nenhum lance.
_Avoid_: tempo, condição do campo

**Segundo uniforme**:
A camisa alternativa que um Time usa quando as suas cores se confundem com as do adversário. A partir da T4, se o Time montou, é o Uniforme 2; senão, o automático de sempre (ADR-0153).
_Avoid_: camisa reserva, uniforme dois

**Montador**:
Onde o Técnico monta o uniforme do Time, na aba Uniforme da página do Time, a partir da T4: o modelo e as cores do Uniforme 1, do Uniforme 2 e do goleiro. Vale a partir do próximo jogo escalado; o dono pode vetar a última troca (ADR-0153).
_Avoid_: editor de camisa, criador de uniforme

**Uniforme 1**:
O uniforme principal montado pelo Time: a cor principal é a do escudo e não muda; o Time escolhe o modelo, a 2ª cor, o calção e o meião (ADR-0153).
_Avoid_: uniforme titular, camisa 1

**Uniforme 2**:
O Segundo uniforme montado pelo Time: principal livre na paleta, bem diferente da do Uniforme 1 (ADR-0153).
_Avoid_: camisa reserva

**Modelo da camisa**:
O desenho da camisa no Montador: Clássica, Lisa, Listras em pé, Listras deitadas, Faixa diagonal, Meio a meio ou Mangas e gola. De costas, com número, o miolo fica liso (ADR-0153).
_Avoid_: padrão, estampa

**Número da camisa**:
O número de 1 a 99 que o Jogador escolhe no site, único dentro do Time. Aparece nas costas do boneco, no Reels, no Ao Vivo e no Replay. A Escalação guarda o número da época do jogo; quem não escolheu joga de camisa lisa (ADR-0075).
_Avoid_: dorsal, número do jogador

**Aparência**:
O Boneco, a pele, a cor do cabelo e o penteado do boneco do Jogador, que o dono escolhe de graça no site. Sem escolha, vale a sorteada pelo @ (sempre a mesma) e o Boneco masculino.
_Avoid_: visual, skin, avatar

**Boneco**:
Masculino ou Feminino, escolhido na Aparência. O feminino tem silhueta e rosto próprios, não mostra a Barba, e o Narrador fala dele no feminino ("a goleira", "a atacante da Onça"). A Escalação guarda o Boneco da época do jogo para a narração (ADR-0156).
_Avoid_: gênero, sexo, modelo feminino

### Economia

**Moedas**:
O dinheiro da Liga, ganho com o Salário e os prêmios e gasto só na Loja. Não compra OVR, Habilidade, vaga na Escalação nem Transferência. Começa a contar na Pré-temporada da T3, com a Copa (ADR-0087 e ADR-0092).
_Avoid_: dinheiro, coins, pontos, bufunfa

**Salário**:
As Moedas que todo Jogador do Elenco recebe a cada Rodada, jogando ou não, iguais na Série A e na B. Somam-se os prêmios por gol, assistência, Seleção da Rodada, Craque da Rodada e Título (ADR-0087).
_Avoid_: pagamento, recompensa, renda

**Loja**:
A página do site e do App onde o Jogador com Vínculo gasta Moedas em Itens para o boneco. Abre pela sacola no canto do topo, que mostra o saldo a quem tem Vínculo. A Aparência e o Número da camisa continuam grátis e não estão na Loja (ADR-0087 e ADR-0101).
_Avoid_: shop, mercado, vitrine

**Item**:
Peça visual comprada na Loja (Chuteira colorida, Acessório, penteado ou barba novos, Comemoração de gol), básica ou rara. É do Jogador para sempre e pode ser trocada sem pagar de novo. A Escalação guarda os Itens da época do jogo (ADR-0087).
_Avoid_: skin, cosmético, acessório (para o conjunto)

**Encaixe**:
O lugar do boneco onde vai um Item: Chuteira, Munhequeira, Faixa na cabeça e Luva do goleiro (Itens de cor) e, na segunda fase, Penteado, Barba e Comemoração de gol (Itens de desenho). Desde dezembro de 2026, também o Chapéu, que cobre o alto da cabeça e a Faixa (ADR-0150). Só um Item equipado por Encaixe; a Luva só aparece no goleiro (ADR-0101).
_Avoid_: slot, espaço, categoria

**Comemoração de gol**:
O Item raro que dá ao boneco uma animação curta (cerca de 1 s) quando ele marca, no Reels, no Ao Vivo e no Replay (ADR-0087).
_Avoid_: dancinha, celebração, emote

**Palpite**:
O placar que o Jogador com Vínculo aposta para uma Partida, pelo site, até o Corte. Acertar o resultado vale 2 Moedas e o placar exato vale 5, com teto de 10 Moedas de Palpite por dia; o que passa do teto conta só no ranking de Palpites. Na Disputa de pênaltis, vale o placar dos 90 minutos (ADR-0089).
_Avoid_: aposta, bolão, chute

**Conquista**:
Marco da Carreira ganho uma vez só (primeiro gol, hat-trick, 20 gols etc.), que vira selo na página de Carreira e paga 5, 10 ou 20 Moedas conforme a dificuldade. O que foi feito na T1 e na T2 dá só o selo (ADR-0090).
_Avoid_: troféu, medalha, achievement, Título

**Trave**:
O chute que bate no poste ou no travessão e não entra, a partir da T3 (ADR-0094).
_Avoid_: poste, bola no ferro

**Rebote**:
A bola que o goleiro defende e solta, a partir da T3. Um atacante disputa com um zagueiro: se o atacante vence, chuta de novo; se o zagueiro vence, afasta (ADR-0094). Ficou de fora do jogo com onze em campo na T4 e voltou na T5 (ADR-0225).
_Avoid_: sobra, segunda bola

**Chute de longe**:
O chute de fora da área do meia ou, mais raro, do zagueiro, sem Duelo com o zagueiro rival: Finalização contra Goleiro. Existe de verdade a partir da T3; antes era só um jeito de desenhar o lance (ADR-0094).
_Avoid_: bomba, chute de fora

**Pressão final**:
Nos últimos 15 minutos, o Time que perde por 1 ou 2 gols (ou, no Mata-mata e na Copa, está empatado) se lança ao ataque: mais lances dele e mais Contra-ataques do rival. A partir da T3 (ADR-0094).
_Avoid_: abafa, blitz, desespero

**Acréscimos**:
Os 1 a 4 minutos a mais no fim do segundo tempo, a partir da T3, mostrados na tela e anunciados pelo Narrador (ADR-0094).
_Avoid_: tempo extra, prorrogação

**Gol de placa**:
O gol com drible no marcador que ainda vence a Cobertura, ou o Chute de longe muito acima do Goleiro, a partir da T3. Ganha câmera lenta e fala especial; o primeiro de cada Jogador é uma Conquista (ADR-0094).
_Avoid_: golaço, pintura

### Monetização

**Apoio**:
Um Pix de qualquer valor para a Liga, pela página Apoie, a partir da T3. Só vale depois que o dono confere no extrato e aprova (o aviso sem conferência expira em 7 dias). Conta na Temporada em que foi aprovado. Dinheiro real nunca compra OVR, Habilidade, Escalação, Transferência nem Moedas (ADR-0167, ADR-0168).
_Avoid_: doação, Apoio avulso, Pix da Mata, gorjeta, assinatura

**Apoiador**:
Quem fez ao menos um Apoio. Ganha o Selo de Apoiador e o @ nos créditos do Resumo da Temporada; quem soma R$ 30 em Apoios numa Temporada ganha também o Item de Apoiador. Quem não joga entra só nos créditos (ADR-0108, ADR-0168).
_Avoid_: assinante, doador, sócio-torcedor, membro

**Selo de Apoiador**:
O selo da página de Carreira de quem é Apoiador: "Apoiou na T3", com as Temporadas em que apoiou, e fica para sempre (ADR-0108, ADR-0168).
_Avoid_: selo VIP, selo pago

**Item de Apoiador**:
O Item exclusivo de quem somou R$ 30 em Apoios numa mesma Temporada: a Faixa da Mata, dourada com a folha verde-mata no centro. Não está à venda na Loja nem custa Moedas, e continua do Jogador para sempre. Sai na Rodada 4 da T3, junto com a segunda fase da Loja (ADR-0108, ADR-0168, ADR-0169).
_Avoid_: item pago, item premium

**Fase da Loja**:
O momento em que um lote de Itens entra na Loja. Cada Temporada tem duas, a da abertura e a da Rodada 4, contadas desde a T3 (T3 = 1 e 2, T4 = 3 e 4). O Item fica à venda dali em diante, a não ser que tenha data para sair, como a Faixa da T4 (ADR-0154).
_Avoid_: lote, temporada da Loja

**Cabelo pintado**:
O Encaixe da Loja que troca a cor do cabelo do boneco (platinado, vermelho, azul, verde ou rosa), a partir da T4 (ADR-0154).
_Avoid_: tinta, luzes

**Segunda pele**:
O Encaixe da Loja que pinta os braços do boneco na cor da manga comprida, a partir da T4 (ADR-0154).
_Avoid_: manga longa, manguinha

**Na mão**:
O Encaixe do Técnico para o que ele segura na beira do campo: a Garrafa de café ou o Megafone. Com prancheta, vai na outra mão (ADR-0154).
_Avoid_: acessório de mão

**Rosto**:
O Encaixe do Jogador para os óculos escuros ou o protetor no nariz, a partir da T5. Os dois são Itens de época de janeiro (ADR-0194).
_Avoid_: máscara, acessório de rosto

**Na beira do campo**:
O Encaixe do Técnico para o que fica ao lado dele na área técnica: o Guarda-sol ou o Cooler, a partir da T5 (ADR-0194).
_Avoid_: cenário, decoração

**Item de Conquista**:
Item épico que só compra quem já tem uma Conquista: Chuteira do Artilheiro (Artilheiro de raiz), Faixa do Campeão (Campeão) e Luva da Muralha (Muralha), a partir da Rodada 4 da T4 (ADR-0155), e a Coroa do Colecionador (Colecionador de taças, 3 Títulos), a partir da Rodada 4 da T5 (ADR-0194).
_Avoid_: item bloqueado, recompensa

**Rastro de fogo**:
Item épico, do Encaixe Rastro do chute: todo chute a gol (ou cabeceio) de quem tem o Item deixa fogo atrás da bola, no Reels, no Ao Vivo e no Replay, com ou sem gol. No gol, o fogo é maior (ADR-0224).
_Avoid_: chute de fogo, efeito

**Imitar o bicho**:
Comemoração de gol rara em que o Jogador faz o gesto do bicho do Time dele, com um efeito em volta (a garra e o arranhão da Onça, o Zzz da Preguiça, o respingo do Jacaré...). Vale o Time de quem marcou naquela Partida (ADR-0155).
_Avoid_: dança do mascote

**Item de época**:
Item que só fica à venda num mês do ano (horário de Brasília), como o Gorro de Natal em dezembro. Quem comprou usa o ano todo; fora do mês, ele só aparece na Loja para quem já é dono (ADR-0150).
_Avoid_: item sazonal, evento

**Gorro de Natal**:
O primeiro Item de época: gorro vermelho com barra e pompom brancos e a ponta caída de lado, básico (20 Moedas), à venda só em dezembro. O do Jogador vai no Chapéu; o do Técnico vai no lugar do Boné e, como toda a Loja do Técnico, só abre na segunda fase (ADR-0150).
_Avoid_: touca, gorro do Papai Noel

**Abrir presente**:
Comemoração de gol rara (100 Moedas) e Item de época de dezembro: a caixa chacoalha, a tampa voa e sai uma taça com confete (ADR-0177).
_Avoid_: presente de Natal, caixa surpresa

**Pulo do trovão**, **Robô**, **Boxe na bandeirinha** e **Peixinho**:
Comemorações de gol da T5 com base em gestos reais do futebol e um final viajado. Boxe e Peixinho são raras (100 Moedas) e entram na abertura; Pulo do trovão e Robô são épicas (200) e entram na Rodada 4. O nome não cita jogador (ADR-0229).
_Avoid_: nome de jogador na comemoração

**Patrocinador**:
Marca que paga um pacote por Temporada para aparecer na Liga, a partir da T4: Placa, quadro "oferecido por" no Resumo ou camisa de um Time (uma marca por Time). Bets, álcool, cigarro, política e clubes reais ficam de fora. Quem fecha no meio de uma Temporada só aparece na seguinte, e a Escalação guarda os Patrocinadores da época (ADR-0108).
_Avoid_: anunciante, parceiro, publi

**Placa**:
A placa de publicidade na lateral do campo, a partir da T4, que aparece no Reels, no Ao Vivo e no Replay. Sem Patrocinador, mostra anúncios da própria Liga (Apoia-se, App, "Anuncie aqui") (ADR-0108).
_Avoid_: banner, outdoor, faixa (Faixa é o Encaixe da cabeça)

**Bônus tático**:
A vantagem do Time com Técnico que decidiu a Postura até o Corte e escolheu a que vence a do rival no ciclo das Posturas: soma 0,02 à chance dele em todo duelo, uns 7 pontos percentuais de vitória com 11 em campo (3 a 4 na T3). Vale para as três Posturas. Time sem Técnico nunca ganha, mas também não perde nada (ADR-0158).
