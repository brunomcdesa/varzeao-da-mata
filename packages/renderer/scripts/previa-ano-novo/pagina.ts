/**
 * Arte de Ano Novo da Liga, em post (4:5) ou Story (9:16): os 20 Times no campinho vendo os fogos,
 * cada estouro com as cores de um Time, e o juiz com a placa de "+1" (o último minuto do ano).
 * Sem tempo é a arte parada; com `t` (segundos) é o quadro do Reels de 15 s: "Valeu 2026", o juiz
 * conta de 5 a 1 na placa e, na volta do tema (7,5 s), o 6 vira 7 e o fogo
 * de cada Time abre no escudo dele, até os 20 ficarem no céu.
 */
import { IDENTIDADE, TIMES_DA_EXPANSAO, TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import displayUrl from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import textoUrl from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2';
import escudoUrl from '../../../../docs/marca/perfil.png';
import { boneco, uniforme } from '../../src/apresentacao.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharBola, desenharEscudo } from '../../src/desenho.js';
import { ALTURA_ESCUDO, LARGURA_ESCUDO } from '../../src/escudos.js';
import { COLUNAS, COR, Pincel, ruido } from '../../src/pixel.js';
import type { Visual } from '../../src/sprites.js';
import { desenharEscudoDaLiga } from '../../src/video.js';

const CX = COLUNAS / 2;

/** Roteiro do vídeo, em cima da batida do tema (128 bpm: duas voltas de 7,5 s). */
const BATIDA = 60 / 128;
const PLACA_EM = BATIDA * 2;
const CONTAGEM_EM = BATIDA * 6;
const VIRADA_EM = BATIDA * 16;
/** Tempo do vídeo; null na arte parada. */
type Tempo = number | null;
const virou = (t: Tempo) => t === null || t >= VIRADA_EM;
/** Pulo de 1 batida a cada 2, em pixels inteiros. */
const pulo = (t: number, fase: number, alto: number) => Math.round(alto * Math.max(0, Math.sin(((t / BATIDA + fase) % 2) * Math.PI)));
const CEU = ['#090D26', '#0F1433', '#1A1B45', '#2B2456', '#432E63'];
const TIMES: readonly TimeId[] = [...TIMES_FUNDADORES, ...TIMES_NOVOS, ...TIMES_DA_EXPANSAO];

/** x, y, raio e Time (as cores) de cada estouro. */
type Estouro = readonly [number, number, number, TimeId];
interface Medidas {
  linhas: number;
  feliz: number;
  /** Meio da altura do "2027" e a altura dos números. */
  ano: number;
  horizonte: number;
  /** Linha dos pés da fila de trás e da frente, e do juiz. */
  tras: number;
  frente: number;
  juiz: number;
  rodape: number;
  /** Topo da primeira fila de escudos e a escala deles. */
  escudos: number;
  escala: number;
  estouros: readonly Estouro[];
}
const MEDIDAS: Record<'post' | 'story', Medidas> = {
  post: {
    linhas: 338, feliz: 30, ano: 88, horizonte: 206, tras: 248, frente: 281, juiz: 295, rodape: 303, escudos: 128, escala: 1,
    estouros: [[34, 32, 26, 'SAG'], [238, 34, 27, 'ARA'], [20, 150, 26, 'BOT'], [135, 152, 34, 'ONC'], [250, 150, 26, 'TUC']],
  },
  story: {
    linhas: 480, feliz: 79, ano: 137, horizonte: 280, tras: 320, frente: 353, juiz: 367, rodape: 376, escudos: 180, escala: 1.25,
    estouros: [[52, 34, 30, 'BOT'], [214, 38, 32, 'SAG'], [22, 88, 20, 'TUC'], [250, 86, 20, 'ONC'], [44, 212, 32, 'ARA'], [135, 217, 28, 'ONC'], [226, 211, 34, 'JAC']],
  },
};

const mistura = (a: string, b: string, f: number): string => {
  const [x, y] = [parseInt(a.slice(1), 16), parseInt(b.slice(1), 16)];
  return `#${[16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - f) + ((y >> s) & 255) * f).toString(16).padStart(2, '0')).join('')}`;
};
/** Cor de Time que some no céu da noite vira a versão acesa dela. */
function acesa(cor: string): string {
  const n = parseInt(cor.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  // Preto e cinza não existem em fogo de artifício: viram dourado claro.
  if (Math.max(r, g, b) - Math.min(r, g, b) < 60 && Math.max(r, g, b) < 170) return '#FFE9A8';
  const luz = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luz < 0.5 ? mistura(cor, '#FFFFFF', 0.5 - luz * 0.5) : cor;
}

function disco(pin: Pincel, cx: number, cy: number, r: number, cor: string, alfa: number): void {
  pin.ctx.save();
  pin.ctx.globalAlpha *= alfa;
  for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); pin.r(cx - w, cy + y, 2 * w, 1, cor); }
  pin.ctx.restore();
}

function ceu(pin: Pincel, m: Medidas): void {
  const faixa = m.horizonte / CEU.length;
  for (let y = 0; y < m.horizonte; y++) {
    const f = y / faixa;
    const i = Math.min(CEU.length - 1, Math.floor(f));
    pin.r(0, y, COLUNAS, 1, CEU[i]!);
    if (i < CEU.length - 1 && f - i > 0.75) for (let x = y % 2; x < COLUNAS; x += 2) pin.r(x, y, 1, 1, CEU[i + 1]!);
  }
  for (let i = 0; i < 80; i++) pin.r(Math.floor(ruido(i, 1, 21) * COLUNAS), Math.floor(ruido(i, 2, 21) * (m.horizonte - 40)), 1, 1, i % 3 ? '#6F78A8' : '#F4F1DC');
}

/** Um estouro: raios que saem do miolo, perdem força e pesam na ponta. */
function estouro(pin: Pincel, [cx, y0, cheio, time]: Estouro, s: number, idade: number | null = null): void {
  const abre = idade === null ? 1 : 1 - Math.exp(-6 * (idade + 0.03));
  const raio = cheio * abre;
  const cy = Math.round(y0 + (idade === null ? 0 : 7 * idade * idade));
  /** Quanto já apagou: as faíscas somem uma a uma, sem transparência. */
  const apagou = idade === null ? 0 : (idade - 0.9) / 1.1;
  const a = acesa(IDENTIDADE[time].primaria);
  const b = acesa(IDENTIDADE[time].secundaria);
  const brilho = Math.max(0, 1 - Math.max(0, apagou));
  disco(pin, cx, cy, Math.round(raio * 1.15), a, 0.07 * brilho);
  disco(pin, cx, cy, Math.round(raio * 0.75), a, 0.09 * brilho);
  const raios = 18;
  for (let k = 0; k < raios; k++) {
    if (ruido(k, s, 9) < apagou) continue;
    const ang = ((k + ruido(k, s, 3) * 0.35) / raios) * Math.PI * 2;
    const longe = raio * (k % 2 ? 0.72 : 1) * (0.92 + ruido(k, s, 4) * 0.14);
    const cor = k % 2 ? b : a;
    for (let d = raio * (0.2 + 0.7 * Math.max(0, apagou)); d <= longe; d += 1) {
      const f = d / longe;
      if (f < 0.5 && Math.floor(d) % 3 === 0) continue;
      pin.r(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d + f * f * raio * 0.12, 1, 1, f > 0.75 ? cor : mistura(cor, CEU[2]!, 0.6 - f * 0.55));
    }
    const [x, y] = [Math.round(cx + Math.cos(ang) * longe), Math.round(cy + Math.sin(ang) * longe + raio * 0.12)];
    pin.r(x - 1, y, 3, 1, cor);
    pin.r(x, y - 1, 1, 3, cor);
    pin.r(x, y, 1, 1, '#FFFBE6');
  }
  for (let k = 0; k < 14; k++) {
    if (ruido(k, s, 10) < apagou) continue;
    const [g, d] = [ruido(k, s, 6) * Math.PI * 2, raio * (0.35 + ruido(k, s, 7) * 0.8)];
    pin.r(cx + Math.cos(g) * d, cy + Math.sin(g) * d, 1, 1, k % 2 ? '#FFF2B0' : b);
  }
  if (idade === null || idade < 0.5) pin.r(cx - 1, cy - 1, 3, 3, '#FFFBE6');
}

/** Fogos grandes do vídeo, no alto do céu e nos lados do "FELIZ". */
const LUGARES: readonly (readonly [number, number, number])[] = [[60, 32, 30], [212, 34, 32], [136, 26, 26], [24, 84, 18], [248, 84, 18]];
const VIDA = 2;
const SOBE = 0.45;

/** Meio do escudo k: duas filas de dez, embaixo do ano. */
function lugarDoEscudo(m: Medidas, k: number): readonly [number, number] {
  const alto = ALTURA_ESCUDO * m.escala;
  return [CX + ((k % 10) - 4.5) * (LARGURA_ESCUDO * m.escala + 1), m.escudos + alto / 2 + (k < 10 ? 0 : alto + 2)];
}
/** Quando o fogo do Time k abre: um a cada meia batida, espalhados pelo céu. */
const abreEm = (k: number) => VIRADA_EM + ((k * 7) % 20) * (BATIDA / 2);

function fogos(pin: Pincel, m: Medidas, t: number): void {
  const um = (x: number, y: number, raio: number, time: TimeId, em: number, s: number) => {
    const idade = t - em;
    if (idade >= 0 && idade < VIDA) estouro(pin, [x, y, raio, time], s, idade);
    else if (idade < 0 && idade > -SOBE) {
      // Rojão subindo, com o rabo de faísca.
      const f = 1 + idade / SOBE;
      const yy = Math.round(m.horizonte + (y - m.horizonte) * (1 - (1 - f) * (1 - f)));
      for (let i = 0; i < 12; i++) if (ruido(i, Math.floor(t * 30), s) > i / 14) pin.r(x + (i > 5 && i % 2 ? 1 : 0), yy + i, 1, 1, i < 3 ? '#FFFBE6' : i < 7 ? '#FFD23F' : '#A8600F');
    }
  };
  TIMES.forEach((time, k) => {
    const [x, y] = lugarDoEscudo(m, k);
    um(Math.round(x), Math.round(y), 30, time, abreEm(k), k);
    const [gx, gy, raio] = LUGARES[k % LUGARES.length]!;
    um(gx, gy, raio, time, VIRADA_EM + BATIDA * (1 + k * 0.7), k + 20);
  });
}

/** O escudo de cada Time sai do seu fogo e fica; com os 20 no céu, pulam em onda na batida. */
function escudos(pin: Pincel, m: Medidas, t: Tempo): void {
  TIMES.forEach((time, k) => {
    const q = t === null ? 99 : Math.floor((t - abreEm(k)) * 30 + 1e-6);
    if (q < 0) return;
    const escala = m.escala * ([0.4, 0.8, 1.2, 1.2, 1.1][q] ?? 1);
    const [x, y] = lugarDoEscudo(m, k);
    const onda = t !== null && t > VIRADA_EM + BATIDA * 10 ? pulo(t - (k % 10) * 0.05, 0, 3) : 0;
    desenharEscudo(pin, time, x - (LARGURA_ESCUDO * escala) / 2, y - (ALTURA_ESCUDO * escala) / 2 - onda, escala, { estrelas: false });
  });
}

/** Papel picado caindo depois da virada. */
function papel(pin: Pincel, m: Medidas, t: number): void {
  const dt = t - VIRADA_EM;
  if (dt < 0) return;
  for (let i = 0; i < 30; i++) {
    const y = -6 - ruido(i, 1, 41) * 260 + dt * (62 + ruido(i, 2, 41) * 30);
    if (y > m.rodape - 4) continue;
    const x = ruido(i, 3, 41) * COLUNAS + Math.sin(dt * 2.4 + i) * 4;
    const deitado = Math.floor(dt * 5 + i) % 2 === 0;
    pin.r(x, y, deitado ? 3 : 2, deitado ? 2 : 3, acesa(IDENTIDADE[TIMES[i % TIMES.length]!].primaria));
  }
}

function mataECampo(pin: Pincel, m: Medidas): void {
  const copa = (cx: number, cy: number, raio: number, s: number, cores: readonly [string, string, string]) => {
    for (let y = -raio; y <= raio; y++) for (let x = -raio; x <= raio; x++) {
      if (Math.hypot(x, y * 1.15) / raio > 1 - ruido(cx + x, cy + y, s) * 0.18) continue;
      const luz = -x * 0.5 - y;
      pin.r(cx + x, cy + y, 1, 1, luz > raio * 0.6 ? cores[2] : luz > 0 ? cores[1] : cores[0]);
    }
  };
  for (let i = 0; i < 26; i++) copa(i * 11, m.horizonte - 16 - Math.floor(ruido(i, 3, 5) * 12), 12 + Math.floor(ruido(i, 4, 5) * 6), i, ['#141B38', '#1D2546', '#343564']);
  pin.r(0, m.horizonte - 14, COLUNAS, 16, '#141B38');
  for (let i = 0; i < 24; i++) copa(i * 12, m.horizonte - 4 - Math.floor(ruido(i, 5, 6) * 7), 10 + Math.floor(ruido(i, 6, 6) * 5), i + 50, ['#0F2419', COR.mata, COR.mataMedia]);
  for (let y = m.horizonte; y < m.linhas; y++) pin.r(0, y, COLUNAS, 1, Math.floor((y - m.horizonte) / 16) % 2 ? '#2F6A33' : '#35743A');
  for (let i = 0; i < 420; i++) pin.r(ruido(i, 7, 8) * COLUNAS, m.horizonte + ruido(i, 8, 8) * (m.linhas - m.horizonte), 1, 2, i % 2 ? '#285C2E' : '#458848');
  for (let x = 0; x < COLUNAS; x++) if (ruido(x, 1, 4) > 0.07) pin.r(x, m.horizonte + 6, 1, 2, COR.cal);
  // No Story sobra campo embaixo: a curva do meio de campo aparece no pé da arte.
  if (m.linhas > 400) for (let a = 0; a < Math.PI; a += 0.004) {
    const [x, y] = [Math.round(CX + Math.cos(a) * 112), Math.round(m.linhas + 8 - Math.sin(a) * 42)];
    if (ruido(x, y, 4) > 0.07) pin.r(x, y, 2, 2, COR.cal);
  }
  // Terrão gasto embaixo do juiz.
  for (let y = -9; y <= 9; y++) for (let x = -44; x <= 44; x++) {
    const d = Math.hypot(x / 44, y / 9) + (ruido(Math.floor(x / 3), Math.floor(y / 2), 9) - 0.5) * 0.28;
    if (d < 0.9) pin.r(CX + x, m.juiz - 2 + y, 1, 1, ruido(x, y, 2) < 0.07 ? '#6E3B28' : '#85492F');
  }
}

/** Bola grande no lugar do zero: gomos de verdade (12 pentágonos e 20 hexágonos), em 3 tons. */
function bolaGrande(pin: Pincel, cx: number, cy: number, r: number, giro = 0): void {
  const f = (1 + Math.sqrt(5)) / 2;
  type V = readonly [number, number, number];
  const unit = ([x, y, z]: V): V => { const n = Math.hypot(x, y, z); return [x / n, y / n, z / n]; };
  const pent: V[] = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) pent.push([0, a, b], [a, b, 0], [b, 0, a]);
  const hex: V[] = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (const c of [-1, 1]) hex.push([a, b, c]);
    hex.push([a / f, 0, b * f], [0, a * f, b / f], [a * f, b / f, 0]);
  }
  // Gira para um pentágono ficar de frente, um pouco para a esquerda e para cima.
  const [p0x, p0y, p0z] = unit(pent[2]!);
  const giraY = -Math.atan2(p0x, p0z) - 0.16 + giro;
  const giraX = Math.asin(p0y) + 0.14;
  const girar = (v: V): V => {
    const [x, y, z] = unit(v);
    const [x1, z1] = [x * Math.cos(giraY) + z * Math.sin(giraY), -x * Math.sin(giraY) + z * Math.cos(giraY)];
    return [x1, y * Math.cos(giraX) - z1 * Math.sin(giraX), y * Math.sin(giraX) + z1 * Math.cos(giraX)];
  };
  const [ps, hs] = [pent.map(girar), hex.map(girar)];
  for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) {
    const d = Math.hypot(x, y);
    if (d > r + 1.6) continue;
    if (d > r - 0.6) { pin.r(cx + x, cy + y, 1, 1, COR.contorno); continue; }
    const n: V = [x / r, y / r, Math.sqrt(Math.max(0, 1 - (x * x + y * y) / (r * r)))];
    const ang = (v: V) => Math.acos(Math.min(1, n[0] * v[0] + n[1] * v[1] + n[2] * v[2]));
    const p = Math.min(...ps.map(ang)) + 0.055;
    const h = hs.map(ang).sort((a, b) => a - b);
    const luz = -n[0] * 0.5 - n[1] * 0.62 + n[2] * 0.6;
    const preto = p < h[0]!;
    const costura = !preto && h[1]! - h[0]! < 0.075;
    pin.r(cx + x, cy + y, 1, 1, preto ? (luz > 0.75 ? '#3A3548' : '#1D1826') : costura ? '#4A4358' : luz > 0.62 ? '#FFFFFF' : luz > 0.08 ? '#E4DFE6' : '#ABA3C0');
  }
}

/** Números de 8 × 12 blocos, com quina em degrau. */
const NUMERO: Record<'2' | '6' | '7', readonly string[]> = {
  '2': ['.XXXXXX.', 'XXXXXXXX', 'XXX..XXX', 'XXX..XXX', '.....XXX', '....XXXX', '...XXXX.', '..XXXX..', '.XXXX...', 'XXXX....', 'XXXXXXXX', 'XXXXXXXX'],
  '6': ['.XXXXXX.', 'XXXXXXXX', 'XXX..XXX', 'XXX.....', 'XXX.....', 'XXXXXXX.', 'XXXXXXXX', 'XXX..XXX', 'XXX..XXX', 'XXX..XXX', 'XXXXXXXX', '.XXXXXX.'],
  '7': ['XXXXXXXX', 'XXXXXXXX', 'XXX..XXX', '.....XXX', '....XXXX', '....XXX.', '...XXXX.', '...XXX..', '..XXXX..', '..XXX...', '..XXX...', '..XXX...'],
};
const BLOCO = { w: 6, h: 5 } as const;
function numero(pin: Pincel, qual: '2' | '6' | '7', x0: number, y0: number): void {
  const l = NUMERO[qual];
  const cheio = (x: number, y: number) => l[Math.floor(y / BLOCO.h)]?.[Math.floor(x / BLOCO.w)] === 'X';
  const [w, h] = [8 * BLOCO.w, 12 * BLOCO.h];
  const cada = (dx: number, dy: number, cor: string) => { for (let y = 0; y < h; y += BLOCO.h) for (let x = 0; x < w; x += BLOCO.w) if (cheio(x, y)) pin.r(x0 + x + dx, y0 + y + dy, BLOCO.w, BLOCO.h, cor); };
  for (let k = 5; k >= 0; k--) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [-1, 1], [1, -1]] as const) cada(dx, dy + k, COR.contorno);
  for (let k = 5; k > 0; k--) cada(0, k, k > 3 ? '#7A3F0C' : '#A8600F');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!cheio(x, y)) continue;
    const cor = !cheio(x, y - 2) || !cheio(x - 2, y) ? '#FFF2B0' : !cheio(x + 2, y) || !cheio(x, y + 2) ? '#D99A06' : y < h * 0.45 || (y < h * 0.55 && (x + y) % 2) ? '#FFD23F' : COR.amarelo;
    pin.r(x0 + x, y0 + y, 1, 1, cor);
  }
}

function ano(pin: Pincel, m: Medidas, t: Tempo): void {
  const w = 8 * BLOCO.w;
  const vao = 7;
  const bola = 62;
  const x0 = Math.round((COLUNAS - (3 * w + bola + 3 * vao)) / 2);
  const y0 = m.ano - 6 * BLOCO.h;
  // Na batida, os números dão um pulinho em fila; a bola gira o vídeo todo.
  const dy = (i: number) => (t === null ? 0 : -pulo(Math.max(0, t - i * 0.06), 0, virou(t) ? 4 : 2));
  numero(pin, '2', x0, y0 + dy(0));
  bolaGrande(pin, x0 + w + vao + bola / 2, m.ano + 2 + dy(1), 30, t === null ? 0 : ((t - VIRADA_EM) / 7.5) * Math.PI * 2);
  numero(pin, '2', x0 + w + bola + 2 * vao, y0 + dy(2));
  // O 7 cai no lugar do 6: 4 quadros descendo, 1 px de afundada e assenta.
  const q = t === null ? 99 : Math.floor((t - VIRADA_EM) * 30 + 1e-6);
  const treme = t !== null && !virou(t) && t > VIRADA_EM - BATIDA * 2 ? Math.floor(t * 15) % 2 : 0;
  numero(pin, virou(t) ? '7' : '6', x0 + 2 * w + bola + 3 * vao + treme, y0 + ([-40, -24, -10, 2, 2][q] ?? dy(3)));
}

function sombra(pin: Pincel, cx: number, y: number, w: number): void {
  pin.ctx.save();
  pin.ctx.globalAlpha = 0.35;
  pin.r(cx - w / 2 + 3, y - 2, w - 6, 4, '#0A0F14');
  pin.r(cx - w / 2, y - 1, w, 2, '#0A0F14');
  pin.ctx.restore();
}

/** Um de cada Time: atrás, de costas para nós, vendo os fogos; na frente, a festa. */
function turma(pin: Pincel, m: Medidas, t: Tempo): void {
  const e = 2;
  const fila = (times: readonly TimeId[], pes: number, passo: number, borda: number, festa: boolean) => times.forEach((time, k) => {
    const lado = k < 5 ? 0 : 1;
    const cx = lado ? COLUNAS - borda - (9 - k) * passo : borda + k * passo;
    // Antes da virada só balança; na contagem pula junto a cada número; depois, festa.
    const contando = t !== null && t >= CONTAGEM_EM && !virou(t);
    const alto = t === null ? (festa && k % 2 ? 5 : 0) : virou(t) ? pulo(t, k % 2, festa ? 7 : 3) : contando ? pulo(t, 0, 3) : pulo(t, k % 2, 1);
    const pose = !festa ? 'COSTAS_PARADO' : virou(t) ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO';
    sombra(pin, cx, pes, 22 - alto);
    boneco(pin, pose, { ...uniforme(time, 'ATA', `ano-${time}`), ...(k % 4 === 2 ? { boneco: 'FEMININO' as const, barba: undefined } : {}) } as Visual, cx - 6 * e, pes - 16 * e - alto, e);
  });
  fila(TIMES.slice(10), m.tras, 20, 17, false);
  fila(TIMES.slice(0, 10), m.frente, 21, 14, true);
}

const MAIS = ['.....', '..X..', '.XXX.', '..X..', '.....'];
const UM = ['.X.', 'XX.', '.X.', '.X.', 'XXX'];
/** 5, 4, 3, 2 e 1, na ordem da contagem. */
const CONTAGEM = [['XXX', 'X..', 'XXX', '..X', 'XXX'], ['X.X', 'X.X', 'XXX', '..X', '..X'], ['XXX', '..X', '.XX', '..X', 'XXX'], ['XXX', '..X', 'XXX', 'X..', 'XXX'], UM];
function juizComPlaca(pin: Pincel, m: Medidas, t: Tempo): void {
  const e = 3;
  const levantada = t === null || t >= PLACA_EM;
  const topo = m.juiz - 16 * e - (t !== null && virou(t) ? pulo(t, 1, 3) : 0);
  sombra(pin, CX, m.juiz, 34);
  boneco(pin, levantada ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO', { ...uniforme('ONC', 'ATA', 'juiz'), camisa: '#3B3752', detalhe: COR.amarelo, calcao: '#3B3752', meiao: '#3B3752', pele: '#A86B44', cabelo: '#1E1410', boneco: undefined, barba: undefined } as unknown as Visual, CX - 6 * e, topo, e);
  // Placa eletrônica dos acréscimos, com as mãos aparecendo embaixo.
  if (!levantada) return;
  const [w, h] = [50, 33];
  const sobe = t === null ? 0 : [18, 9, 3, -2, -1][Math.floor((t - PLACA_EM) * 30 + 1e-6)] ?? 0;
  const [x, y] = [CX - w / 2, topo - h + 3 + sobe];
  pin.placa(x, y, w, h, { fundo: '#2B2A36', luz: '#5C5A70', sombra: '#17161F', degrau: 3 });
  pin.r(x + 4, y + 4, w - 8, h - 8, '#0A120D');
  for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) pin.r(x + 6 + i * 4, y + 6 + j * 4, 1, 1, '#16281C');
  const n = t === null || virou(t) || t < CONTAGEM_EM ? -1 : Math.floor((t - CONTAGEM_EM) / (BATIDA * 2) + 1e-6);
  // Vermelha na contagem, verde no +1.
  const [luz, escura] = n >= 0 ? ['#FF6A55', '#9C2A22'] : ['#5CFF7E', '#1F8A3E'];
  const led = (g: readonly string[], x0: number) => g.forEach((l, yy) => [...l].forEach((c, xx) => {
    if (c !== 'X') return;
    pin.r(x0 + xx * 4, y + 6 + yy * 4 + 1, 4, 4, escura!);
    pin.r(x0 + xx * 4, y + 6 + yy * 4 + 1, 3, 3, luz!);
  }));
  if (n >= 0) led(CONTAGEM[n]!, x + 19);
  else { led(MAIS, x + 6); led(UM, x + 30); }
  for (const dx of [-5 * e, 4 * e]) pin.r(CX + dx, y + h - 2, e, 4, '#A86B44');
}

type Formato = 'post' | 'story';
let marca: HTMLImageElement;
const novaTela = (qual: Formato) => Object.assign(document.createElement('canvas'), { width: 1080, height: qual === 'post' ? 1350 : 1920 });
const parados = new Map<string, HTMLCanvasElement>();
/** Camada que não se mexe, desenhada uma vez. */
function camada(nome: string, qual: Formato, pintar: (pin: Pincel, m: Medidas) => void): HTMLCanvasElement {
  const chave = `${nome}-${qual}`;
  let c = parados.get(chave);
  if (!c) {
    c = novaTela(qual);
    pintar(new Pincel(c.getContext('2d')!), MEDIDAS[qual]);
    parados.set(chave, c);
  }
  return c;
}

function desenhar(c: HTMLCanvasElement, qual: Formato, t: Tempo): void {
  const m = MEDIDAS[qual];
  const pin = new Pincel(c.getContext('2d')!);
  pin.ctx.drawImage(camada('ceu', qual, ceu), 0, 0);
  if (t === null) m.estouros.forEach((q, i) => estouro(pin, q, i));
  else fogos(pin, m, t);
  pin.ctx.drawImage(camada('mata', qual, mataECampo), 0, 0);
  // Clarão único da virada, atrás das letras.
  if (t !== null && virou(t) && t < VIRADA_EM + 0.4) {
    pin.ctx.save();
    pin.ctx.globalAlpha = 0.45 * (1 - (t - VIRADA_EM) / 0.4);
    pin.r(0, 0, COLUNAS, m.linhas, '#FFF2B0');
    pin.ctx.restore();
  }
  const q = t === null || !virou(t) ? 99 : Math.floor((t - VIRADA_EM) * 30 + 1e-6);
  pin.texto(virou(t) ? 'FELIZ' : 'VALEU', CX, m.feliz + ([-14, -7, 1, 1][q] ?? 0), 44, FONTE_DISPLAY, COR.placa, { contorno: COR.contorno, espessura: 2 });
  ano(pin, m, t);
  escudos(pin, m, t);
  // A contagem grande no céu: entra maior e assenta em 3 quadros.
  if (t !== null && t >= CONTAGEM_EM - 1e-6 && !virou(t)) {
    const passo = (t - CONTAGEM_EM) / (BATIDA * 2) + 1e-6;
    const quadro = Math.floor((passo % 1) * BATIDA * 2 * 30);
    pin.texto(String(5 - Math.floor(passo)), CX, (m.ano + m.horizonte) / 2 + 8, [104, 92, 84][quadro] ?? 80, FONTE_DISPLAY, quadro < 2 ? '#FFFBE6' : '#FF6A55', { contorno: COR.contorno, espessura: 2 });
  }
  if (t !== null) papel(pin, m, t);
  turma(pin, m, t);
  juizComPlaca(pin, m, t);
  desenharBola(pin, { x: CX + 30, y: m.juiz + 1 }, 0);
  pin.tabua(CX - 100, m.rodape, 200, 28);
  desenharEscudoDaLiga(pin, marca, CX - 82, m.rodape + 14, 22);
  pin.texto('Varzeão da Mata', CX + 12, m.rodape + 10, 17, FONTE_DISPLAY, COR.amarelo);
  pin.texto('@varzeao_da_mata', CX + 12, m.rodape + 21, 8, FONTE_TEXTO, COR.placa, { peso: 600 });
}

async function preparar(): Promise<void> {
  if (marca) return;
  for (const f of [new FontFace('Jersey 10', `url(${displayUrl})`), new FontFace('Pixelify Sans', `url(${textoUrl})`, { weight: '600' })]) document.fonts.add(await f.load());
  marca = new Image();
  marca.src = escudoUrl;
  await marca.decode();
}

Object.assign(globalThis, {
  arteDeAnoNovo: async (qual: Formato) => {
    await preparar();
    const c = novaTela(qual);
    desenhar(c, qual, null);
    return c.toDataURL('image/png');
  },
  quadrosDeAnoNovo: async (tempos: number[]) => {
    await preparar();
    const c = novaTela('story');
    return tempos.map((t) => {
      desenhar(c, 'story', t);
      return c.toDataURL('image/png').split(',')[1]!;
    });
  },
});
