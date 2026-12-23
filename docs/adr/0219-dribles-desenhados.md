# 0219 — Dribles desenhados, e a bola e o Jogador sem voltar nem pular

- Status: proposto (vai ao ar junto com a Visão 3D, com o OK do Bruno)
- Data: 2026-12-23

## Contexto

Na prévia da Visão 3D, o Bruno viu três coisas estranhas: quem levava a bola passava dos marcadores, voltava de costas e fazia o lance de novo; a bola aparecia no pé de quem recebia; e o drible mal se via. As duas primeiras também aconteciam no 2D.

## Decisão

- **Dribles** (`dribles.ts`). Onde a simulação diz que alguém passou pelo marcador, a Timeline desenha um drible: caneta, elástico, drible da vaca, pedalada ou chapéu (o mais raro). Eles se revezam, começando num ponto diferente em cada Partida. O marcador vai para o lugar do bote e fica plantado nele. Quem perdeu a bola ou sofreu a falta não ganha drible.
- **A bola não encosta em ninguém.** Na caneta ela vai reta e rasteira entre as pernas abertas do marcador, que as fecha tarde; no chapéu passa bem acima da cabeça dele. Quem dribla contorna pelo outro lado e a pega na frente. Esses dribles, e o da vaca, só entram quando há tempo e embalo para a bola viajar, sem quem dribla encostar no marcador nem correr demais; senão, vai uma finta. O mesmo drible não sai duas vezes seguidas.
- **Ninguém volta para recomeçar.** A construção não passa do lugar onde a jogada começa, e quem tem a bola nunca recua para um lugar marcado que já ficou para trás.
- **A bola não pula.** O passe tem velocidade máxima; sem tempo de chegar, segue viajando enquanto quem recebe espera.
- **Lance apertado perde passos.** Se o lance tem menos de 60% do tempo que a construção pede, os primeiros passos não são desenhados, em vez de todos serem espremidos.

## Consequências

- É só desenho: quem passa, quem perde, placar e Notas não mudam, e a `VERSAO_SIM` não sobe.
- Vale para 2D e 3D nas Partidas do ritmo novo (ADR-0045). Os gestos do corpo são só do 3D; no 2D aparecem a bola, o corte e o marcador vendido.
- Num lance apertado da T5, a hora em que ele se resolve muda um pouco dentro do mesmo minuto.
