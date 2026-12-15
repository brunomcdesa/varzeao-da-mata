# ADR-0179: Pacote do Replay (Legenda do lance, Visão tática e Seguir um Jogador)

- **Situação:** aceita (15/12/2026); a Visão tática espera a aprovação da 2ª prévia. Liga na T5.

## Contexto

Ideias adaptadas da Liga das Torcidas, sem virar multiplayer. Quem entra no site quer entender o
jogo sem som, ver a Formação funcionando (com onze ela pesa mais) e achar o próprio boneco.

## Decisão

- **Quando:** tudo liga sozinho quando a Temporada 5 abre (`temPacoteDoReplay`, pela Temporada
  atual da Liga) e vale no Ao Vivo e em todos os Replays, até os antigos. Nada muda na simulação.
- **Legenda do lance:** uma frase do que está na tela. O desfecho só entra na resolução do lance,
  com o escudo de quem fez. No toque de bola diz o Time e a parte do campo, de 2 em 2 s: os passes
  saem a cada 0,75 s e nome por nome não dá para ler. Não usa o Gemini. No Ao Vivo do celular fica
  por cima do pé do campo; no Replay, embaixo.
- **Visão tática:** prancheta com o campo inteiro. Ficha com o número da camisa (aro branco no
  visitante), seta de corrida e de passe, e quem tem a bola aceso. A Formação fica escrita embaixo do
  placar. As linhas ligando cada setor saíram depois da 2ª prévia: não dava para entender o que
  eram sem explicar. Na disputa de pênaltis volta a visão de sempre.
- **Seguir um Jogador:** câmera de 1,9× na pessoa, e não no lugar: na troca, o titular sai de cena
  e o reserva pode ser seguido. Fora de campo, volta a câmera de sempre. Bola fora da tela ganha
  uma seta na beira. O cartão soma só o que já aconteceu.
- Cada pessoa muda só a própria tela; nada é guardado nem enviado.

## Consequências

- O texto dos lances virou módulo próprio (`textoDoLance.ts`), usado na lista e na Legenda.
