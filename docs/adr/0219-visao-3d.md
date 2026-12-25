# 0219 — Visão 3D no Ao Vivo e no Replay

- Status: aceito (2026-12-25, com o OK do Bruno)
- Data: 2026-12-23

## Contexto

O Bruno pediu uma opção para ver as Partidas em 3D no Ao Vivo e no Replay, sem mudar a cara da Liga: o pixel art 2D continua sendo o padrão e o único visual de Reels, Stories, Cards e Loja.

## Decisão

- **Chave 2D | 3D** ao lado de TV | Tática e Seguir. Combina com TV e Seguir; a Visão tática é só 2D. O aparelho lembra a escolha.
- **Estreia com o Mundial da Mata.** Todas as escolhas de câmera (2D | 3D, TV | Tática e Seguir um Jogador) só aparecem a partir do apito do primeiro jogo do Mundial que abre a T5 (`camerasLiberadas`, pelo calendário da Liga), e ficam dali em diante, também nos Replays antigos. Para TV | Tática e Seguir, isso vale no lugar da abertura da T5 (ADR-0179); a Legenda do lance não muda. Antes disso, todo mundo vê o 2D.
- **Mesma Timeline.** O 3D só desenha: posições, bola, cartões e tempo são os do 2D. Não sobe `VERSAO_SIM` e vale para Replays antigos. Placar, letreiros, cartelas e nomes continuam em pixel, por cima.
- **Arquivo à parte** (`visao3d.js`, three.js), baixado só por quem escolhe 3D.
- **Campo 1,5 vez maior** que a proporção do boneco 2D, para onze de cada lado não parecer lotado. Quem está perto demais dá um passo para o lado, aos poucos.
- **Câmera automática**, alta e atrás do ataque. Só vira quando o ataque dá em alguma coisa ou o Time mantém a bola no lance seguinte. Aproxima no gol, no pênalti e na falta; quem pede menos movimento não tem aproximação nem tremor.
- **Movimento da T5** (ADRs 0213 e 0214): domínio, condução, ginga, bote, passo de lado e de costas olhando a bola.
- **Defesas**: a mão (ou o pé) do goleiro encontra a bola. Ele encaixa, ajoelha, voa, vai na rasteira, defende com o pé ou espalma por cima, conforme a distância e a altura; quem segura fica com a bola até repor com a mão. A altura do chute no gol é sorteada pela semente, igual para gol e defesa, para não contar o desfecho.
- **Vencido, o goleiro sai do lugar**: se estica atrasado ou escolhe o outro canto; nem ele nem ninguém fica na linha da bola.
- **Duelos**: quem passa com a bola perto de um rival contorna ou ginga, e o rival dá o bote e erra. É só desenho: quem ganha a bola continua sendo a Timeline. No escanteio, quem cobra espera atrás da bola, de frente para a área.
- **Passos**: cada pé pisa num ponto do chão e fica preso nele até o próximo passo; a perna dobra para alcançá-lo. O ritmo vem de quanto o boneco andou no 3D, não da velocidade da Timeline, então ninguém desliza ao desviar ou contornar.
- **Comemorações, Itens e Técnico** iguais aos do 2D, com objetos 3D no lugar dos pixels.
- **Clima e Natal**: luz, chuva, poças e lama nos mesmos lugares do 2D; gorros na torcida e pisca-pisca de 18 a 25/12.
- **Disputa de pênaltis**: ordem, resultado e hora de cada cobrança são os da Timeline. Muda onde cada um espera (abraçados atrás da área, goleiro ao lado do gol), porque no 2D eles trocam de lugar de um quadro para o outro.
- **Aparelho fraco**: baixa a qualidade em degraus (sombra, contorno, nitidez) e, no último, volta ao 2D com aviso. Sem WebGL, a chave não aparece. Meta: 30 quadros/s num Android intermediário, até 150 desenhos e 300 mil triângulos por quadro.

## Consequências

- Todo visual novo da Partida (comemoração, Item, Clima) precisa das duas versões, 2D e 3D.
- Na disputa de pênaltis, quem entrou por Substituição passa a aparecer com o próprio nome e boneco também no 2D (antes aparecia quem saiu).
