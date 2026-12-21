# 0203 — Visual da T5: corrida, chute, bola e sombras

- Status: proposto (prévia em vídeo aguardando o Bruno)
- Data: 2026-12-21

## Contexto

A troca para 3D não agradou; o caminho é melhorar o 2D em pixel art sem mudar a identidade (boneco 12×16, grade 270×480, mesmas cores e fontes). Regras na skill do projeto `pixel-art-varzeao`. Hoje:
- a corrida troca de quadro pelo relógio (cerca de 9 passos por segundo de Ao Vivo), seja trote ou disparada: as pernas "patinam";
- o chute e o passe são um quadro só;
- o cabeceio é um salto fixo de 4 px;
- a bola não gira e cresce em escala fracionária ao subir (pixels de tamanhos diferentes);
- as sombras são retângulos fixos, que não mudam com a altura.

## Decisão

- **Só visual e só na T5** (`temVisualDaT5`: `versaoSim >= 29`, ímpar, a mesma paridade do ADR-0202), com 7 ou com 11 em campo. O resultado não muda e `VERSAO_SIM_T5` não sobe. As Temporadas antigas ficam como estão.
- **Corrida no ritmo da velocidade:** 3 passos/s no trote (< 25 px lógicos por s de Ao Vivo), 4 na corrida (< 50) e 5,5 na disparada. Em degraus, para o quadro não pular a cada instante. Cada Jogador tem a sua fase. O juiz segue a mesma regra.
- **Chute e passe em 3 tempos:** perna atrás (`LADO_CHUTE_PREPARA`) no primeiro 30% da ação, toque (`LADO_CHUTE`) até 60%, perna no alto (`LADO_CHUTE_SEGUE`) no resto. Têm versão do boneco feminino.
- **Cabeceio em arco:** pulo de `5·sen(π·progresso)` px do boneco.
- **Bola:** 4 quadros de giro na velocidade dela (parada, 6, 10 ou 14 quadros/s); tamanho em degraus inteiros ao subir (1,5, 2 e 2,5); rastro de 2 "bolas fantasma" quando passa de 150 px/s (chute forte).
- **Sombras:** oval de 3 linhas no boneco, que encolhe e clareia no pulo; a da bola encolhe de 6 para 3 px e clareia com a altura.
- **Física da bola** (`vooDaT5`), com origem, destino e horários iguais (só o caminho muda):
  - chute: a altura segue o caminho já freado, e o ponto mais alto fica no meio, não perto do fim;
  - bola alta (sem chegar de cabeça): cai em `QUIQUE_EM` ≈ 74% do voo e dá um quique com 12% da altura; o tempo segue a queda livre (o quique dura √0,12 ≈ 0,35 do voo principal);
  - passe rasteiro: sai 1,5× mais rápido que a média e chega a 0,5× (atrito com o gramado).
- `EstadoQuadro` ganha `t5`, `bolaVel` e, por Jogador, `progressoAcao`, só nas Partidas da T5.

## Consequências

- Vale no Ao Vivo, no Replay e no Reels (mesma `Timeline` e mesmo `desenharQuadro`).
- Próximos pacotes, com prévia própria: impacto dos lances (congelamento no chute ao gol, partículas, poeira na arrancada) e cor e luz (sombreado por rampa do uniforme, contorno seletivo, mata balançando).
- Prévias: `packages/renderer/scripts/previa-visual-t5.ts` (jogadas inteiras na câmera do Reels) e `previa-visual-t5-close.ts` (close de cada mudança, normal e em câmera lenta; `FILTRO="Física"` só a bola).
