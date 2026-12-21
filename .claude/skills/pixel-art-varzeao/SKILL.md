---
name: pixel-art-varzeao
description: Regras de pixel art e animação 2D do Varzeão da Mata (renderer em canvas). Use antes de mexer em sprites, poses, cores, cenário, bola, efeitos, câmera ou qualquer coisa que muda o visual do Reels/Ao Vivo/Replay em packages/renderer.
---

# Pixel art do Varzeão

Junta o que serve de três skills públicas, adaptado ao renderer do projeto:
- Codixel (mankidev/codixel, MIT): rampas com mudança de matiz, contorno seletivo, física real, medir antes de mostrar.
- pixel-art (mos-ks/qwen-benchmarking-dgx-spark, MIT): luz única, cenário em camadas, balanço, partículas.
- pixel-art-sprites (omer-metin/skills-for-antigravity, Apache 2.0): antecipação/impacto, achatar e esticar, ritmo da animação.

## O que não muda (identidade)
- Grade lógica 270×480 (`pixel.ts`), 1 px lógico = 4 px no vídeo de 1080. Nada de suavização:
  `imageSmoothingEnabled = false`, nada de `arc`, `ellipse`, `bezierCurveTo` ou linha com traço na arte.
- Boneco 12×16 desenhado em grade de texto (`sprites.ts`), pintado com as cores do Time. Quadro novo
  é grade nova no mesmo formato e na mesma legenda; não trocar por sprite importado nem por imagem.
- Fontes `Jersey 10` e `Pixelify Sans`; placas de madeira; paleta `COR` de `pixel.ts`.
- Mudança visual: prévia antes (`packages/renderer/scripts/previa-*`), branch próprio até aprovação,
  ADR. Se mudar o que a simulação gera, sobe `VERSAO_SIM`; visual puro não.

## Cor
- **Rampa com mudança de matiz.** Cada cor ganha 1 tom de sombra e, se couber, 1 de luz: a sombra
  puxa para azul/roxo e perde um pouco de saturação; a luz puxa para amarelo. Escurecer só com preto
  ou clarear só com branco deixa chapado. Gerar a rampa por função a partir da cor do uniforme (nunca
  listar à mão por Time) e cachear junto com o sprite.
- **Uma luz só**, de cima à esquerda, para campo, bonecos, bola, arquibancada e placas.
- **Sombreado com motivo.** Em 12×16 cada tom precisa de razão: lado da sombra do corpo, embaixo do
  braço, dobra do calção. Nada de ruído dentro do boneco.
- **Contorno.** Nunca preto puro em tudo: um tom abaixo do mais escuro do objeto. Contorno seletivo
  (escuro no lado da sombra, tom do próprio sprite no lado da luz) só se continuar legível a 1x no
  gramado; mostrar as versões lado a lado.
- **Dithering só em faixas de transição** (céu, sombra no chão, luz de fim de tarde), nunca como
  preenchimento. Cor nova entra pela paleta, não solta no código.
- **Foco.** O lance (bola, quem tem a bola, goleiro) leva o maior contraste; o resto fica mais calmo.

## Movimento
- **Tudo vem do tempo `t` em segundos**, não do número do quadro; posição na tela sempre em pixel
  inteiro (`Math.round`), mesmo que a conta seja fracionária.
- **Física real, depois pixel por segundo.** Defina metros por pixel do campo e converta:
  corrida de várzea 4 a 7 m/s; passada ~2,5 a 3,5 passos/s (mais rápido correndo, mais lento
  trotando); bola no alto segue `y = ½·g·t²`; balanço de árvore 1 ciclo a cada 1 a 3 s.
  Na dúvida, mais devagar.
- **Ritmo ligado à velocidade.** Ciclo de corrida com fase acumulada pela distância andada, não
  pelo relógio global; cada Jogador com a sua fase.
- **Golpe em 3 tempos** (chute, passe, cabeceio, defesa): antecipação 1 a 2 quadros (encolhe/recua),
  contato, acompanhamento; segurar o contato ~80 a 120 ms nos lances fortes (hitstop).
- **Achatar e esticar** discreto: 1 px no pulo, na queda e no contato. Na bola, só quando quica.
- **Passagem de fase mantém a velocidade**: pulo que vira queda, chute que vira corrida.
- **Sombra no chão** encolhe e clareia com a altura (bola e pulo); não é retângulo fixo.
- **Partículas** são tempero, não o efeito: 5 a 30, 1 a 3 px, 2 tons, vida curta, velocidade
  variada, gerador com semente (o Replay tem que sair igual).
- **Cenário vivo** só no que é natural: folhas da mata, rede, bandeirinha, torcida. Loop sem
  emenda (o fim volta ao começo).

## Medir antes de mostrar
1. Gerar quadros com um script de prévia e olhar a folha numerada (Read só mostra o 1º quadro de GIF).
2. Contar pixels que mudam entre quadros por região: área parada com mais de ~20% mudando por quadro
   está rápida demais; salto num quadro só = algo "pulando".
3. Olhar a 1x e ampliado; o boneco tem que ser lido a 1x no gramado com as cores de todos os Times
   (Times de camisa verde ou escura são o pior caso).
4. Comparar antes e depois lado a lado no mesmo tempo da Partida. Mostrar só quando não achar mais
   defeito. Ajuste pedido = mudar pela metade, não ir para o outro extremo.
