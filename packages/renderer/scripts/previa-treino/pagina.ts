/**
 * Página da prévia do Treino jogável (ADR-0155): escolha da Habilidade, QTE de timing com o boneco
 * do próprio Jogador, resultado com a Nota do Treino e um trecho do treino de Goleiro.
 * Tudo roteirizado (sem servidor), na grade lógica de 270×480.
 */
import type { Posicao, TimeId } from '@liga/shared';
import { cenario } from '../../src/cenario.js';
import { COLUNAS, COR } from '../../src/pixel.js';
import { ALTURA_SPRITE, LARGURA_SPRITE, sprite, type Pose } from '../../src/sprites.js';
import { visualDoJogador } from '../../src/desenho.js';

type P = { x: number; y: number };
const TIME: TimeId = 'ONC';
const RIVAL: TimeId = 'CAP';
const NOME = 'bruninho_previa';

// Linha do tempo (s).
const ESCOLHA = [0, 3.2] as const;
const FIN = [3.2, 17.4] as const;
const RESULTADO = [17.4, 21.6] as const;
const GOLEIRO = [21.6, 28] as const;
export const DURACAO = 28;

type Toque = 'PERFEITO' | 'BOM' | 'ERROU';
const TOQUES_FIN: { t: number; r: Toque; pos: number }[] = [
  { t: 5.0, r: 'PERFEITO', pos: 0.5 },
  { t: 7.1, r: 'BOM', pos: 0.41 },
  { t: 9.2, r: 'PERFEITO', pos: 0.52 },
  { t: 11.3, r: 'ERROU', pos: 0.82 },
  { t: 13.4, r: 'BOM', pos: 0.6 },
  { t: 15.5, r: 'PERFEITO', pos: 0.49 },
];
const TOQUES_GOL: { t: number; r: Toque; pos: number }[] = [
  { t: 24.0, r: 'PERFEITO', pos: 0.5 },
  { t: 26.2, r: 'BOM', pos: 0.57 },
];
const CICLO = 2.1;

const HABILIDADES: [string, number][] = [
  ['Finalização', 68.0], ['Passe', 61.2], ['Drible', 64.5], ['Velocidade', 66.3],
  ['Cruzamento', 55.0], ['Defesa', 41.0], ['Marcação', 39.8], ['Goleiro', 20.0],
];

let ctx: CanvasRenderingContext2D;
let px = 4;

const ret = (x: number, y: number, w: number, h: number, cor: string) => {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x * px), Math.round(y * px), Math.round(w * px), Math.round(h * px));
};
const texto = (s: string, x: number, y: number, tam: number, cor: string, alin: CanvasTextAlign = 'center', peso = 'bold') => {
  ctx.fillStyle = cor;
  ctx.font = `${peso} ${tam * px}px sans-serif`;
  ctx.textAlign = alin;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x * px, y * px);
};
const arred = (x: number, y: number, w: number, h: number, r: number, cor: string) => {
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.roundRect(x * px, y * px, w * px, h * px, r * px);
  ctx.fill();
};
const ease = (f: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, f)), 3);

function boneco(posicao: Posicao, time: TimeId, nome: string, pose: Pose, pe: P, escala: number, espelhar = false) {
  const img = sprite(pose, visualDoJogador(time, posicao, nome), false) as CanvasImageSource;
  const s = px * escala;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(pe.x * px, pe.y * px, 4.5 * s, 1.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const x = Math.round(pe.x * px - (LARGURA_SPRITE / 2) * s);
  const y = Math.round(pe.y * px - ALTURA_SPRITE * s);
  ctx.save();
  if (espelhar) {
    ctx.translate(x + LARGURA_SPRITE * s, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  } else ctx.drawImage(img, x, y, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  ctx.restore();
}

function bola(p: P, raio = 4) {
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = px;
  ctx.beginPath();
  ctx.arc(p.x * px, p.y * px, raio * px, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function topo(titulo: string, sub: string) {
  ret(0, 0, COLUNAS, 44, COR.tinta);
  texto(titulo, COLUNAS / 2, 16, 13, COR.amarelo);
  texto(sub, COLUNAS / 2, 33, 7.5, '#fff', 'center', 'normal');
}

function toque(dedo: P, t: number, t0: number) {
  const f = (t - t0) / 0.35;
  if (f < 0 || f > 1) return;
  ctx.strokeStyle = `rgba(255,255,255,${1 - f})`;
  ctx.lineWidth = 2 * px;
  ctx.beginPath();
  ctx.arc(dedo.x * px, dedo.y * px, (6 + f * 14) * px, 0, Math.PI * 2);
  ctx.stroke();
}

/** Campo aproximado na boca do gol (pedaço do cenário ampliado). */
function cenaDoGol() {
  const fonte = { x: 75, y: 40, w: 120, h: 110 };
  ctx.drawImage(cenario() as CanvasImageSource, fonte.x, fonte.y, fonte.w, fonte.h, 0, 44 * px, COLUNAS * px, (fonte.h * COLUNAS / fonte.w) * px);
}
const noGol = (x: number, y: number): P => ({ x: (x - 75) * (COLUNAS / 120), y: 44 + (y - 40) * (COLUNAS / 120) });

/** Barra do QTE: marcador vai e volta; zona verde e zona amarela. */
function barra(t: number, inicio: number, toques: typeof TOQUES_FIN, zona: number) {
  const y = 330;
  arred(20, y - 8, 230, 16, 8, '#2B2B2B');
  const larg = 230 * zona;
  arred(135 - larg * 1.8, y - 8, larg * 3.6, 16, 8, '#C98F14');
  arred(135 - larg / 2, y - 8, larg, 16, 6, '#3FAE49');
  // Posição do marcador.
  let pos = 0.5;
  let feito: (typeof TOQUES_FIN)[number] | null = null;
  for (const k of toques) {
    if (t >= k.t && t < k.t + 0.7) feito = k;
  }
  const anterior = [...toques].reverse().find((k) => k.t <= t);
  const proximo = toques.find((k) => k.t > t);
  if (feito) pos = feito.pos;
  else if (proximo) {
    const comeco = anterior ? anterior.t + 0.7 : inicio + 0.4;
    const f = (t - comeco) / (proximo.t - comeco);
    // Atravessa a barra e para exatamente onde o toque vai cair.
    const ida = ease(f);
    pos = 0.05 + ida * 0.9;
    if (f > 0.75) pos = pos + (proximo.pos - pos) * ((f - 0.75) / 0.25);
  } else pos = anterior?.pos ?? 0.5;
  const mx = 20 + pos * 230;
  ret(mx - 2, y - 13, 4, 26, '#fff');
  ret(mx - 1, y - 13, 2, 26, COR.tinta);
  if (feito) {
    const cor = feito.r === 'PERFEITO' ? '#7CFF8A' : feito.r === 'BOM' ? COR.amarelo : '#FF6B5E';
    const sobe = (t - feito.t) * 12;
    texto(feito.r === 'ERROU' ? 'ERROU' : feito.r + '!', COLUNAS / 2, y - 30 - sobe, 16, cor);
    toque({ x: COLUNAS / 2, y: 410 }, t, feito.t);
  }
  // Contador de toques.
  const n = toques.filter((k) => k.t <= t).length;
  toques.forEach((k, i) => {
    const cor = i >= n ? '#555' : k.r === 'PERFEITO' ? '#3FAE49' : k.r === 'BOM' ? COR.amarelo : '#D8322A';
    arred(135 - toques.length * 9 + i * 18 + 2, y + 18, 14, 6, 3, cor);
  });
  // Botão.
  const aperto = feito && t - feito.t < 0.15;
  arred(60, 395 + (aperto ? 2 : 0), 150, 36, 18, aperto ? '#B08000' : COR.amarelo);
  texto('TOCAR', COLUNAS / 2, 413 + (aperto ? 2 : 0), 14, COR.tinta);
}

function telaEscolha(t: number) {
  ret(0, 0, COLUNAS, 480, '#16221A');
  topo('TREINO DE HOJE', '1 sessão valendo por dia · vira à meia-noite');
  texto('Escolha a Habilidade', COLUNAS / 2, 62, 10, '#fff');
  HABILIDADES.forEach(([nome, valor], i) => {
    const y = 80 + i * 40;
    const marcada = i === 0 && t > 2.2;
    arred(16, y, 238, 34, 8, marcada ? '#2F5A35' : '#22332A');
    if (marcada) {
      ctx.strokeStyle = COR.amarelo;
      ctx.lineWidth = 2 * px;
      ctx.strokeRect(16 * px, y * px, 238 * px, 34 * px);
    }
    texto(nome, 28, y + 17, 10, '#fff', 'left');
    texto(valor.toFixed(1).replace('.', ','), 242, y + 17, 11, COR.amarelo, 'right');
  });
  texto('Bruninho · atacante da Onça', COLUNAS / 2, 418, 8, '#9FB8A5', 'center', 'normal');
  toque({ x: 120, y: 97 }, t, 2.2);
  if (t > 2.4) {
    arred(40, 440, 190, 28, 14, COR.amarelo);
    texto('COMEÇAR', COLUNAS / 2, 454, 12, COR.tinta);
  }
}

function telaFinalizacao(t: number) {
  ret(0, 0, COLUNAS, 480, '#16221A');
  cenaDoGol();
  topo('TREINO DE FINALIZAÇÃO', 'Toque quando o marcador estiver no verde');
  const pe = noGol(135, 128);
  const ultimo = [...TOQUES_FIN].reverse().find((k) => k.t <= t);
  const desde = ultimo ? t - ultimo.t : 99;
  // Goleiro da Base no gol.
  const goleiroX = 135 + Math.sin(t * 2.3) * 8 + (ultimo && desde < 0.6 && ultimo.r === 'ERROU' ? 0 : 0);
  boneco('GOL', RIVAL, 'goleiro_base', 'FRENTE_PARADO', noGol(goleiroX, 70), 2.25);
  const chutando = desde < 0.35;
  boneco('ATA', TIME, NOME, chutando ? 'LADO_CHUTE' : 'COSTAS_PARADO', pe, 2.25);
  // Bola: parada no pé ou indo para o alvo.
  if (ultimo && desde < 0.7) {
    const f = ease(desde / 0.45);
    const alvo = ultimo.r === 'PERFEITO' ? noGol(118, 64) : ultimo.r === 'BOM' ? noGol(150, 66) : noGol(205, 50);
    const sai = { x: pe.x + 12, y: pe.y - 4 };
    bola({ x: sai.x + (alvo.x - sai.x) * f, y: sai.y + (alvo.y - sai.y) * f - Math.sin(f * Math.PI) * 18 }, 4 - f * 1.2);
    if (ultimo.r !== 'ERROU' && desde > 0.45) texto('GOL', alvo.x, alvo.y - 22, 12, '#fff');
  } else bola({ x: pe.x + 12, y: pe.y - 4 });
  barra(t, FIN[0], TOQUES_FIN, 0.12);
}

function telaResultado(t: number) {
  ret(0, 0, COLUNAS, 480, '#16221A');
  topo('TREINO CONCLUÍDO', 'Finalização · 6 toques');
  const f = ease((t - RESULTADO[0]) / 0.6);
  boneco('ATA', TIME, NOME, 'FRENTE_COMEMORA', { x: COLUNAS / 2, y: 150 }, 4.2);
  // Medalha de Prata.
  const r = 30 * f;
  ctx.fillStyle = '#C9CED6';
  ctx.beginPath();
  ctx.arc((COLUNAS / 2) * px, 196 * px, r * px, 0, Math.PI * 2);
  ctx.fill();
  if (f > 0.5) texto('PRATA', COLUNAS / 2, 196, 12, COR.tinta);
  texto('3 PERFEITOS · 2 BONS · 1 ERRO', COLUNAS / 2, 240, 8, '#9FB8A5', 'center', 'normal');
  arred(24, 256, 222, 62, 10, '#22332A');
  texto('Finalização', COLUNAS / 2, 272, 10, '#fff');
  const valor = 68 + 0.8 * ease((t - RESULTADO[0] - 0.6) / 1.2);
  texto(`68,0 → ${valor.toFixed(1).replace('.', ',')}`, COLUNAS / 2, 296, 15, COR.amarelo);
  texto('+0,8 (Prata = 80% do ganho)', COLUNAS / 2, 312, 7, '#9FB8A5', 'center', 'normal');
  texto('Sequência: 3 dias treinando', COLUNAS / 2, 340, 9, '#fff');
  texto('7 dias seguidos com Ouro = Conquista', COLUNAS / 2, 356, 7, '#9FB8A5', 'center', 'normal');
  arred(40, 380, 190, 28, 14, '#2F4A36');
  texto('Praticar de novo (sem ganho)', COLUNAS / 2, 394, 8, '#fff', 'center', 'normal');
  texto('Próximo Treino que vale: amanhã, 00h', COLUNAS / 2, 430, 8, COR.amarelo, 'center', 'normal');
}

function telaGoleiro(t: number) {
  ret(0, 0, COLUNAS, 480, '#16221A');
  cenaDoGol();
  topo('TREINO DE GOLEIRO', 'Outros treinos: mesmo toque, outra cena');
  const ultimo = [...TOQUES_GOL].reverse().find((k) => k.t <= t);
  const desde = ultimo ? t - ultimo.t : 99;
  const lado = ultimo === TOQUES_GOL[1] ? 1 : -1;
  const mergulho = desde < 0.9;
  const x = 135 + (mergulho ? lado * 18 * ease(desde / 0.25) : 0);
  boneco('GOL', TIME, NOME, mergulho ? 'MERGULHO' : 'FRENTE_PARADO', noGol(x, 74), 2.25, mergulho && lado > 0);
  // Chutador da Base vindo de frente.
  boneco('ATA', RIVAL, 'chutador_base', desde < 0.3 ? 'LADO_CHUTE' : 'COSTAS_PARADO', noGol(135, 135), 2.25);
  if (ultimo && desde < 0.9) {
    const f = ease(desde / 0.3);
    const sai = noGol(140, 130);
    const alvo = noGol(135 + lado * 22, 70);
    bola({ x: sai.x + (alvo.x - sai.x) * f, y: sai.y + (alvo.y - sai.y) * f }, 4 - f);
    if (desde > 0.3) texto('DEFENDEU', alvo.x, alvo.y - 30, 12, '#fff');
  } else bola(noGol(140, 130));
  barra(t, GOLEIRO[0], TOQUES_GOL, 0.09);
  texto('Exemplo: goleiro da Onça com Goleiro 80,0 · zona verde menor', COLUNAS / 2, 455, 7, '#9FB8A5', 'center', 'normal');
}

export function desenhar(canvas: HTMLCanvasElement, t: number): void {
  ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  px = canvas.width / COLUNAS;
  if (t < ESCOLHA[1]) telaEscolha(t);
  else if (t < FIN[1]) telaFinalizacao(t);
  else if (t < RESULTADO[1]) telaResultado(t);
  else telaGoleiro(t);
  // Selo de prévia.
  arred(4, 2, 50, 12, 6, 'rgba(0,0,0,0.55)');
  texto("PRÉVIA", 29, 8, 6, '#fff');
}

(globalThis as unknown as { desenhar: typeof desenhar; DURACAO: number }).desenhar = desenhar;
(globalThis as unknown as { DURACAO: number }).DURACAO = DURACAO;
