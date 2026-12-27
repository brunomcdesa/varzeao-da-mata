# 0223 — Visão 3D com cara de transmissão

- Status: proposto (aguarda o OK do Bruno na prévia)
- Data: 2026-12-27

## Contexto

Na primeira versão (ADR-0219) metade da tela era grama vazia, a bola mal aparecia, a luz era chapada e os bonecos corriam todos do mesmo jeito. O Bruno pediu para melhorar tudo isso e a corrida.

## Decisão

- **Câmera de transmissão**: mais baixa e mais perto. Abre quando a bola viaja e fecha no drible, na dividida e no chute. A bola não sai pela beira da tela. Quem pede menos movimento continua sem aproximação nem tremor.
- **Corrida**: joelho alto, calcanhar atrás, braço contrário à perna, quadril e ombros girando ao contrário um do outro e a cabeça firme. O corpo cai na arrancada, senta na freada e tomba na curva. Cada Jogador tem o seu jeito, tirado do lugar dele no Time, sempre o mesmo.
- **Bonecos**: quatro rostos (sério, feliz, bravo e cansado) e o piscar; barra da camisa solta; altura e largura mais variadas; a partir dos 55 minutos, parados, uns apoiam a mão no joelho ou na cintura. É só desenho: não muda OVR nem a simulação.
- **Luz de fim de tarde** no sol, com sombra comprida; céu, nuvens e mata no horizonte em todo Clima.
- **Gramado de várzea**: falhas de terra, marcas de chuteira, cal gasta, tufos, e terra ou grama que levanta na passada.
- **O gol de novo**: na comemoração, uma janelinha passa o gol devagar, visto de trás da trave. Uma segunda câmera guarda os quadros durante o lance; a comemoração continua por inteiro ao lado. Não aparece para quem pulou direto para depois do gol, em qualidade baixa, com menos movimento nem na disputa de pênaltis.
- **Em volta do campo**: alambrado com gente em pé, barraca de pastel, Kombi e dois cachorros.
- **Desempenho**: quem está longe usa uma malha simples e a torcida fora do quadro não é desenhada. Mesmo com o cenário novo, até 82 desenhos e 252 mil triângulos por quadro nos jogos medidos. Durante o gol, a segunda câmera desenha a cena mais uma vez, em 288×216.

## Consequências

- Vale para Replays antigos e não sobe `VERSAO_SIM`: tudo sai da mesma Timeline.
- Continua estreando com o Mundial da Mata (ADR-0219).
- Falta medir quadros por segundo num celular de verdade.
