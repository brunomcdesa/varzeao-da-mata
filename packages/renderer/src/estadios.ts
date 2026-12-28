/**
 * Estádio de cada Time no 2D (ADR-0231): a Marca do Estádio e a placa com o nome atrás dos gols, e
 * a arquibancada pintada na cor do mandante. Só desenho; o campo não muda.
 */
import { ESTADIOS, IDENTIDADE, type TimeId } from '@liga/shared';
import { CAMPO } from './cenario.js';
import { COR, contraste, ruido, type Pincel } from './pixel.js';

/** A faixa de cada Marca, entre a trave e o canto do campo. */
export const MARCA = { w: 84, h: 18 } as const;

type P = CanvasRenderingContext2D;
const r = (g: P, x: number, y: number, w: number, h: number, cor: string) => {
  g.fillStyle = cor;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** Elipse em degraus, com luz em cima à esquerda e sombra embaixo à direita. */
function bola(g: P, cx: number, cy: number, rx: number, ry: number, cor: string, luz?: string, sombra?: string): void {
  for (let y = -ry; y <= ry; y++)
    for (let x = -rx; x <= rx; x++) {
      if ((x / (rx + 0.35)) ** 2 + (y / (ry + 0.35)) ** 2 > 1) continue;
      const k = x / rx + (y / Math.max(1, ry)) * 1.3;
      r(g, cx + x, cy + y, 1, 1, luz && k < -0.95 ? luz : sombra && k > 0.8 ? sombra : cor);
    }
}
function linha(g: P, x0: number, y0: number, x1: number, y1: number, cor: string, w = 1): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) r(g, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, w, cor);
}
/** Sprite em grade de texto: cada letra é uma cor da legenda; ponto é vazio. */
function grade(g: P, x: number, y: number, linhas: readonly string[], cores: Record<string, string>, espelho = false): void {
  linhas.forEach((l, j) => [...l].forEach((c, i) => cores[c] && r(g, x + (espelho ? l.length - 1 - i : i), y + j, 1, 1, cores[c]!)));
}
/** Chão da Marca, de borda irregular. */
function chao(g: P, cor: string, escuro: string, y = 9): void {
  for (let x = 0; x < MARCA.w; x++) {
    const borda = Math.min(x, MARCA.w - 1 - x);
    const topo = y + Math.floor(ruido(x >> 2, 3, 8) * 2) + (borda < 4 ? 4 - borda : 0);
    for (let k = topo; k < MARCA.h; k++) r(g, x, k, 1, 1, ruido(x, k, 6) < 0.12 ? escuro : cor);
  }
}
function agua(g: P, x: number, y: number, w: number, h: number, cor: string, luz: string, beira: string): void {
  bola(g, x + w / 2, y + h / 2, w / 2 + 1, h / 2 + 1, beira);
  bola(g, x + w / 2, y + h / 2, w / 2 - 1, h / 2 - 1, cor);
  for (let i = 0; i < w / 6; i++) r(g, x + 5 + ruido(i, 1, 4) * (w - 14), y + 2 + ruido(i, 2, 4) * (h - 3), 4, 1, luz);
}
const pedra = (g: P, cx: number, cy: number, rx: number, ry: number) => bola(g, cx, cy, rx, ry, '#8B8574', '#B3AC94', '#5E5A5C');
const capim = (g: P, x: number, y: number, cor: string) => {
  r(g, x, y - 3, 1, 4, cor);
  r(g, x - 1, y - 2, 1, 2, cor);
  r(g, x + 1, y - 1, 1, 2, cor);
};
const K = COR.contorno;

const ONCA = [
  '.o.o.................',
  '.yyyy................',
  'yKyKyy.yyyyyyyyyy....',
  'yyyyyyyyoyyoyyoyyy...',
  'cKcyyyoyyyoyyoyyyyy..',
  '.ccyyyyyoyyyoyyoyy.y.',
  '..yyyyyyyyyyyyyyyyy.y',
  'yyyy.yyyy...yyyyy..oo',
];
const LOBO = [
  'o.o...........',
  'ooo...........',
  'oKoo..........',
  'kkoooooooooo..',
  '..kooooooooooo',
  '..ooooooooo.ow',
  '..k.k...k.k..w',
  '..k.k...k.k...',
  '..k.k...k.k...',
];
const SAGUI = ['w.p.w', 'wpppw', '.KpK.', '.ppp.', '..p..', '.ppp.', '.p.p.', 'p...p'];
const ARARA = ['.aaa..', 'aaKaa.', 'Kyaaa.', '.aaaa.', '.yaaaa', '..aaaa', '...aa.', '....a.', '....a.'];
const GATO = ['k...k...', 'kkkkk...', 'kvkvk..k', 'kkkkk...k', '.kkkkkk.k', '.kkkkkkkk', '.kk..kk..'];
const RATO = ['cc.cc....', 'cpcpc....', '.ccccc...', 'pKccccc..', '..cccccpp', '..c..c..p'];

/** Cada Marca, desenhada numa faixa de 84 × 18. */
const DESENHO: Readonly<Partial<Record<TimeId, (g: P) => void>>> = {
  CAP: (g) => {
    chao(g, '#6F8F55', '#58783F', 10);
    agua(g, 10, 9, 64, 8, '#4FB9B0', '#A5EBDD', '#8B8574');
    for (const x of [14, 24, 60, 69]) pedra(g, x, 16, 3, 2);
    bola(g, 44, 11, 11, 5, '#A66E3C', '#CF9558', '#7C4C2B');
    bola(g, 32, 8, 6, 4, '#A66E3C', '#CF9558');
    r(g, 25, 7, 4, 5, '#7C4C2B');
    r(g, 25, 8, 1, 1, K);
    r(g, 31, 7, 2, 1, K);
    r(g, 36, 3, 2, 2, '#7C4C2B');
    bola(g, 32, 2, 2, 1, '#F28C1C', '#FFC24A');
    r(g, 32, 0, 2, 1, '#4E8A3C');
    for (const [x, y, w] of [[26, 13, 8], [36, 15, 18], [54, 13, 7]] as const) r(g, x, y, w, 1, '#A5EBDD');
    // Vapor da água quente.
    for (const [x, y] of [[19, 5], [20, 3], [19, 1], [60, 6], [61, 4], [60, 2], [68, 5], [69, 3]] as const) r(g, x, y, 2, 1, '#DDF3EC');
    pedra(g, 5, 14, 5, 3);
    pedra(g, 78, 14, 5, 3);
  },
  ONC: (g) => {
    chao(g, '#6B7A3C', '#55642E', 12);
    pedra(g, 14, 13, 13, 5);
    pedra(g, 66, 13, 16, 6);
    pedra(g, 40, 14, 21, 5);
    pedra(g, 41, 11, 17, 3);
    bola(g, 69, 14, 5, 4, '#241C28');
    r(g, 67, 13, 1, 1, '#F2B705');
    r(g, 70, 13, 1, 1, '#F2B705');
    grade(g, 31, 1, ONCA, { y: '#F2B705', o: '#4A2E12', c: '#F8E7B0', K });
  },
  TAT: (g) => {
    chao(g, '#A0623C', '#7E4A2E', 12);
    for (const [x, rx, ry] of [[13, 12, 7], [68, 14, 8]] as const) {
      bola(g, x, 16, rx, ry, '#A0623C', '#C58354', '#7A4530');
      bola(g, x, 15, rx / 2 - 1, 3, '#2A1713');
    }
    // O casco, em anéis.
    bola(g, 40, 12, 13, 7, '#6A727D', '#97A2AC', '#454957');
    for (const x of [31, 35, 39, 43, 47]) r(g, x, 7, 1, 9, '#454957');
    bola(g, 25, 13, 4, 3, '#8A7F78', '#B0A59A');
    r(g, 21, 14, 3, 2, '#8A7F78');
    r(g, 24, 12, 1, 1, K);
    r(g, 26, 8, 2, 3, '#8A7F78');
    linha(g, 53, 15, 58, 16, '#8A7F78');
    r(g, 0, 17, 84, 1, '#7E4A2E');
  },
  TAM: (g) => {
    chao(g, '#9A5A3A', '#7C442D', 13);
    for (const [x, h, w] of [[8, 11, 5], [20, 17, 7], [35, 9, 5], [60, 16, 7], [74, 12, 5]] as const)
      for (let y = 0; y < h; y++) {
        const m = Math.round(w * (0.3 + (0.7 * y) / h) + (ruido(x, y >> 1, 2) - 0.5) * 2);
        r(g, x - m, 18 - h + y, m * 2, 1, '#B4532F');
        r(g, x - m, 18 - h + y, Math.max(1, m >> 1), 1, '#D77A48');
        r(g, x + m - 2, 18 - h + y, 2, 1, '#81371F');
        if (y % 4 === 2) r(g, x, 18 - h + y, 2, 1, '#5A2418');
      }
    for (let i = 0; i < 9; i++) {
      const [x, y] = [41 + i * 1.6, 15 + (i % 3 === 1 ? -1 : 0)];
      if (i % 2 === 0) r(g, x, y, 2, 1, K);
    }
    // Formiga gigante.
    bola(g, 43, 8, 2, 2, '#4A1D16', '#8E4230');
    r(g, 45, 8, 3, 1, '#4A1D16');
    bola(g, 50, 7, 3, 2, '#4A1D16', '#8E4230');
    for (const x of [44, 46, 48]) linha(g, x, 9, x - 1, 12, '#4A1D16');
    linha(g, 42, 6, 40, 4, '#4A1D16');
  },
  PRE: (g) => {
    chao(g, '#4E6A34', '#3D5629', 15);
    for (const x of [4, 76]) {
      r(g, x, 0, 6, 18, '#6A4A2E');
      r(g, x, 0, 2, 18, '#8E6A44');
      r(g, x + 5, 0, 1, 18, '#48301F');
    }
    r(g, 8, 2, 70, 3, '#6A4A2E');
    r(g, 8, 2, 70, 1, '#8E6A44');
    for (let i = 0; i < 11; i++) if (i < 4 || i > 7) bola(g, 9 + i * 7, 1 + (i % 2) * 2, 3, 2, '#5E8A3E', '#86B257', '#3E6330');
    // Pendurada pelas quatro patas.
    for (const x of [33, 38, 46, 51]) r(g, x, 3, 2, 7, '#8C7A58');
    bola(g, 43, 11, 9, 4, '#8C7A58', '#B8A47A', '#665741');
    bola(g, 31, 10, 4, 3, '#D9C9A0');
    r(g, 28, 10, 2, 1, '#5A4630');
    r(g, 32, 10, 2, 1, '#5A4630');
    r(g, 30, 12, 2, 1, K);
    // Rede.
    for (let x = 0; x <= 18; x++) r(g, 57 + x, 6 + Math.round(6 * Math.sin((x / 18) * Math.PI)), 1, 3, x % 4 < 2 ? '#E2D3B0' : '#7E8C4C');
  },
  SAG: (g) => {
    chao(g, '#3F6B3A', '#2F552C', 15);
    for (const x of [3, 77]) {
      r(g, x, 0, 4, 18, '#5C3920');
      r(g, x, 0, 1, 18, '#956238');
    }
    // Cipós em barriga.
    for (const [a, b, f] of [[6, 30, 7], [28, 56, 9], [54, 78, 7]] as const) for (let x = a; x <= b; x++) r(g, x, 1 + f * Math.sin(((x - a) / (b - a)) * Math.PI), 1, 2, x % 5 === 0 ? '#8DBB4E' : '#5E8A3E');
    const c = { p: '#8A6ABF', w: '#FFFFFF', K };
    grade(g, 15, 8, SAGUI, c);
    grade(g, 40, 9, SAGUI, c);
    grade(g, 64, 8, SAGUI, c);
    for (const [x, y] of [[30, 3], [54, 3]] as const) for (let i = 0; i < 4; i++) r(g, x + i, y + (i === 0 || i === 3 ? 0 : 1), 1, 4, i === 3 ? '#C79214' : '#F2C93A');
  },
  TUC: (g) => {
    chao(g, '#49703A', '#39592D', 14);
    bola(g, 24, 11, 14, 9, '#1C1B22', '#4A4858', '#0E0D13');
    bola(g, 31, 12, 6, 5, '#F6F0DC', undefined, '#D9C9A3');
    bola(g, 29, 5, 3, 2, '#3E8FD0');
    r(g, 28, 4, 3, 2, '#FFFFFF');
    r(g, 29, 4, 2, 2, K);
    // Bico aberto, a metade de cima maior.
    for (let x = 0; x < 34; x++) {
      const h = Math.max(1, Math.round(6 * Math.sqrt(1 - x / 34)));
      r(g, 36 + x, 2 + Math.round((x * x) / 260), 1, h, x > 28 ? '#1C1B22' : '#F28C1C');
      r(g, 36 + x, 2 + Math.round((x * x) / 260), 1, 1, x > 28 ? '#4A4858' : '#FFC24A');
      if (x < 26) r(g, 36 + x, 13 - Math.round(x / 12), 1, Math.max(1, 3 - Math.floor(x / 10)), '#C9601A');
    }
    r(g, 37, 10, 16, 1, '#A8323A');
    for (const [x, h] of [[73, 5], [76, 8], [79, 11]] as const) r(g, x, 9 - h / 2, 1, h, '#FFD98A');
  },
  ARA: (g) => {
    for (let x = 0; x < 84; x++) {
      const t = Math.floor(ruido(x >> 3, 1, 9) * 4);
      for (let y = t; y < 18; y++) r(g, x, y, 1, 1, y === t ? '#E0925C' : (y + Math.floor(ruido(x >> 2, 2, 3) * 2)) % 5 === 0 ? '#8C3F2A' : '#B9573A');
    }
    for (const [x, y] of [[12, 8], [41, 7], [70, 9]] as const) bola(g, x, y, 6, 5, '#3B1A1C');
    const c = { a: '#2F6BE8', y: '#FFD23F', K };
    grade(g, 9, 4, ARARA, c);
    grade(g, 38, 3, ARARA, c, true);
    grade(g, 67, 5, ARARA, c);
    for (const x of [26, 55]) for (let i = 0; i < 4; i++) bola(g, x + (i % 2) * 2, 2 + i * 4, 2, 1, '#4E8A3C', '#7DB552');
  },
  JAC: (g) => {
    chao(g, '#4A7A3A', '#3A622D', 6);
    agua(g, 5, 4, 74, 13, '#2F6E6A', '#5FAAA0', '#7A5A38');
    // Costas, olhos e focinho.
    for (let x = 0; x < 34; x++) r(g, 32 + x, 8 - (x % 4 < 2 ? 1 : 0) + Math.floor(x / 12), 1, 5 - Math.floor(x / 9), x % 4 < 2 ? '#5BB574' : '#2E8B57');
    r(g, 12, 9, 22, 4, '#2E8B57');
    r(g, 12, 9, 22, 1, '#5BB574');
    for (let x = 13; x < 32; x += 3) r(g, x, 13, 1, 1, '#FFFFFF');
    bola(g, 30, 7, 3, 2, '#2E8B57', '#5BB574');
    r(g, 29, 6, 3, 2, '#F2D13A');
    r(g, 30, 6, 1, 2, K);
    r(g, 13, 8, 2, 1, '#5BB574');
    for (const [x, y] of [[69, 7], [62, 14], [22, 15]] as const) {
      bola(g, x, y, 4, 1, '#7CB84E', '#A9DA74');
      r(g, x, y - 1, 2, 1, '#F4B6CC');
    }
    for (const x of [3, 6, 77, 80]) {
      r(g, x, 3, 1, 12, '#6E9B45');
      r(g, x, 1, 1, 4, '#7A4A2A');
    }
  },
  SUC: (g) => {
    chao(g, '#4F6B34', '#3E5629', 14);
    r(g, 2, 5, 80, 9, '#6E4B2F');
    r(g, 2, 5, 80, 2, '#956A44');
    r(g, 2, 12, 80, 2, '#4A3020');
    // Voltas do corpo no tronco.
    for (let i = 0; i < 6; i++)
      for (let y = 2; y < 17; y++) {
        const x = 12 + i * 10 + Math.round((y - 9) * 0.35);
        r(g, x, y, 6, 1, y < 4 ? '#A9BC5A' : y > 14 ? '#4B5E29' : '#75903C');
        if ((y + 1) % 5 < 3) r(g, x + 2, y, 2, 1, '#3A3316');
        r(g, x + 5, y, 1, 1, '#4B5E29');
      }
    bola(g, 74, 6, 6, 4, '#75903C', '#A9BC5A', '#4B5E29');
    r(g, 75, 5, 2, 2, '#E9C46A');
    r(g, 76, 5, 1, 2, K);
    r(g, 80, 8, 3, 1, '#D8322A');
    r(g, 83, 7, 1, 1, '#D8322A');
  },
  LOB: (g) => {
    for (let x = 0; x < 84; x++) {
      const t = 17 - Math.round(6 * Math.sin((x / 83) * Math.PI) ** 0.8);
      for (let y = t; y < 18; y++) r(g, x, y, 1, 1, y === t ? '#E9C65A' : ruido(x, y, 3) < 0.3 ? '#B58A33' : '#CDA541');
    }
    bola(g, 64, 4, 3, 3, '#FBEFC4', '#FFFFFF');
    grade(g, 34, 2, LOBO, { o: '#E07B24', k: '#2A1A14', K, w: '#FFFFFF' });
    for (let i = 0; i < 16; i++) {
      const x = 5 + i * 5;
      if (x > 30 && x < 50) continue;
      capim(g, x, 17 - Math.round(6 * Math.sin((x / 83) * Math.PI) ** 0.8), i % 2 ? '#F2DB84' : '#A87B2A');
    }
  },
  LEA: (g) => {
    chao(g, '#A98A4A', '#8A6E38', 14);
    for (const x of [10, 68]) {
      r(g, x, 3, 6, 14, '#9C9484');
      r(g, x, 3, 2, 14, '#C6BDA6');
      r(g, x - 1, 1, 8, 2, '#C6BDA6');
      r(g, x + 1, 0, 4, 1, '#F28C1C');
    }
    r(g, 24, 13, 36, 5, '#9C9484');
    r(g, 24, 13, 36, 1, '#C6BDA6');
    r(g, 28, 5, 28, 8, '#7E776C');
    bola(g, 42, 9, 10, 7, '#8A4A1C', '#B8692A', '#5A2D14');
    bola(g, 42, 10, 5, 4, '#E0A53A', '#F5CB6B');
    r(g, 39, 9, 2, 1, K);
    r(g, 44, 9, 2, 1, K);
    r(g, 41, 11, 3, 1, '#5A2D14');
    r(g, 42, 12, 1, 2, '#5A2D14');
    grade(g, 37, 0, ['y..y..y..y', 'yy.yy.yy.y', 'yyyyyyyyyy'], { y: '#FFD23F' });
  },
  BOT: (g) => {
    for (let x = 0; x < 84; x++) r(g, x, 10 + (x < 2 || x > 81 ? 2 : 0), 1, 8, '#2B5C8A');
    for (let i = 0; i < 16; i++) r(g, 3 + ruido(i, 1, 5) * 74, 11 + ruido(i, 2, 5) * 6, 4, 1, '#5E9AC6');
    // Trapiche.
    for (const x of [4, 12, 20]) r(g, x, 10, 2, 8, '#4A2E1B');
    for (let x = 0; x < 25; x++) r(g, x, 8, 1, 3, x % 5 === 0 ? '#5C3920' : '#956238');
    r(g, 0, 8, 25, 1, '#B98450');
    // O chapéu do boto, no poste.
    r(g, 11, 4, 2, 4, '#5C3920');
    r(g, 7, 4, 10, 1, '#FFFFFF');
    r(g, 9, 1, 6, 3, '#FFFFFF');
    r(g, 9, 3, 6, 1, '#1C2E5A');
    // O salto, em arco: bico para a esquerda e cauda ainda na água.
    for (let i = 0; i <= 22; i++) {
      const [x, y] = [35 + i, 7 - Math.sin((i / 22) * Math.PI * 0.8 + 0.35) * 6 + (i / 22) * 4];
      const h = Math.round(6 * Math.sin(((i + 3) / 28) * Math.PI)) + 1;
      r(g, x, y, 1, h, '#E58FA8');
      r(g, x, y, 1, 1, '#FBC4D3');
      if (i > 2 && i < 16) r(g, x, y + h - 1, 1, 1, '#B9647F');
    }
    r(g, 30, 7, 6, 2, '#F1A9BD');
    r(g, 37, 5, 1, 1, K);
    r(g, 47, 0, 3, 2, '#B9647F');
    r(g, 41, 8, 2, 4, '#B9647F');
    for (const [x, y] of [[54, 11], [59, 11], [53, 9], [61, 9], [56, 12]] as const) r(g, x, y, 2, 1, '#FFFFFF');
    // Canoa.
    r(g, 67, 12, 13, 3, '#A8432E');
    r(g, 65, 11, 2, 2, '#A8432E');
    r(g, 80, 11, 2, 2, '#A8432E');
    r(g, 67, 12, 13, 1, '#D77A48');
  },
  TAR: (g) => {
    chao(g, '#E3CB93', '#C9AD72', 7);
    r(g, 0, 16, 84, 2, '#3E8FA0');
    for (let x = 0; x < 84; x += 7) r(g, x, 15 + ((x / 7) % 2), 5, 1, '#FFFFFF');
    bola(g, 40, 10, 15, 8, '#2F7D6D', '#5DB39C', '#1F5650');
    for (const [x, y] of [[33, 6], [41, 4], [48, 7], [30, 11], [38, 10], [46, 12]] as const) bola(g, x, y, 2, 1, '#E3C567');
    r(g, 24, 14, 32, 2, '#E3C567');
    bola(g, 60, 12, 4, 3, '#8DB56A', '#B7D98C');
    r(g, 62, 11, 1, 1, K);
    for (const x of [28, 48]) r(g, x, 15, 5, 2, '#8DB56A');
    for (const [x, y] of [[11, 11], [15, 12], [12, 13], [72, 11], [76, 12]] as const) bola(g, x, y, 1, 1, '#FFFDF2', undefined, '#D9C7A2');
  },
  COR: (g) => {
    chao(g, '#3E5B34', '#304828', 14);
    for (const [x, d] of [[28, -1], [54, 1]] as const) linha(g, x, 9, x + d * 4, 17, '#5C3920', 2);
    linha(g, 28, 16, 54, 10, '#5C3920');
    linha(g, 28, 10, 54, 16, '#5C3920');
    // A casinha da torre é a cara da coruja.
    r(g, 24, 2, 36, 9, '#8B6B4A');
    r(g, 24, 2, 36, 1, '#B8946A');
    for (let x = 24; x < 60; x += 6) r(g, x, 2, 1, 9, '#66492F');
    for (const [x, y] of [[23, 0], [57, 0]] as const) r(g, x, y, 4, 3, '#66492F');
    for (const x of [34, 50]) {
      bola(g, x, 6, 5, 4, '#F2C14E', '#FFE9A0');
      bola(g, x, 6, 2, 2, K);
      r(g, x - 1, 5, 1, 1, '#FFFFFF');
    }
    r(g, 41, 7, 3, 2, '#E8862A');
    r(g, 42, 9, 1, 1, '#E8862A');
    for (const [x, y] of [[8, 3], [15, 7], [70, 2], [77, 6], [4, 9]] as const) r(g, x, y, 1, 1, '#FFE9A0');
    for (const x of [10, 74]) bola(g, x, 14, 6, 4, '#2A5934', '#4B8450', '#1C3D27');
  },
  BES: (g) => {
    chao(g, '#4C4038', '#3A302B', 14);
    r(g, 3, 8, 78, 9, '#6B4630');
    r(g, 3, 8, 78, 2, '#94684A');
    for (const x of [20, 62]) {
      r(g, x, 7, 6, 11, '#5B7E86');
      r(g, x, 7, 2, 11, '#A5D6D8');
      for (const y of [9, 15]) r(g, x + 3, y, 1, 1, '#24343A');
    }
    bola(g, 78, 12, 4, 5, '#C99A6A', '#E5C08F');
    bola(g, 78, 12, 2, 2, '#94684A');
    bola(g, 44, 7, 11, 6, '#4B2F73', '#4FD1C5', '#2B1D3A');
    r(g, 44, 2, 1, 11, '#1B1026');
    r(g, 38, 4, 3, 1, '#C9FFF6');
    bola(g, 31, 8, 3, 3, '#2B1D3A', '#6B4F95');
    linha(g, 29, 6, 25, 2, '#2B1D3A', 2);
    r(g, 30, 8, 1, 1, '#4FD1C5');
    for (const x of [37, 43, 49]) linha(g, x, 12, x - 2, 15, '#1B1026');
  },
  GAT: (g) => {
    r(g, 2, 7, 80, 11, '#7A3E34');
    for (let y = 7; y < 18; y += 3) {
      r(g, 2, y, 80, 1, '#54282A');
      for (let x = (y % 2) * 4 + 4; x < 82; x += 8) r(g, x, y, 1, 3, '#54282A');
    }
    r(g, 1, 6, 82, 2, '#B08A78');
    bola(g, 70, 3, 3, 3, '#FBEFC4', '#FFFFFF');
    grade(g, 36, 0, GATO, { k: '#1C1826', v: '#9BE15D' });
    // Latão, com outro par de olhos, e a pichação.
    r(g, 10, 9, 11, 9, '#6D7A80');
    r(g, 10, 9, 3, 9, '#9FB0B4');
    r(g, 9, 7, 13, 2, '#8B999E');
    r(g, 14, 12, 1, 1, '#9BE15D');
    r(g, 17, 12, 1, 1, '#9BE15D');
    for (const [x, y] of [[58, 11], [62, 11]] as const) r(g, x, y, 2, 2, '#9BE15D');
    r(g, 57, 13, 8, 4, '#9BE15D');
    r(g, 59, 14, 1, 1, '#54282A');
    r(g, 62, 14, 1, 1, '#54282A');
  },
  RAT: (g) => {
    chao(g, '#6A6E72', '#565A5E', 14);
    for (let x = 0; x < 50; x++) {
      const t = 14 - Math.round(x * 0.26);
      r(g, 14 + x, t, 1, 18 - t, '#F2C53A');
      r(g, 14 + x, t, 1, 2, '#FFE27A');
      r(g, 14 + x, 16, 1, 2, '#C98F1E');
    }
    r(g, 62, 2, 2, 16, '#C98F1E');
    for (const [x, y, q] of [[56, 7, 3], [45, 11, 3], [34, 13, 2], [55, 14, 2], [25, 15, 1]] as const) bola(g, x, y, q, q, '#B27A18', undefined, '#8A5B12');
    grade(g, 18, 6, RATO, { c: '#9A9DA1', p: '#F28AA0', K });
    grade(g, 70, 12, RATO, { c: '#9A9DA1', p: '#F28AA0', K });
  },
  ESC: (g) => {
    chao(g, '#D9A95C', '#BC8A42', 12);
    bola(g, 14, 16, 13, 3, '#E5BB72', '#F6D799', '#BC8A42');
    bola(g, 70, 16, 13, 3, '#E5BB72', '#F6D799', '#BC8A42');
    for (const [x, h] of [[9, 14], [74, 15]] as const) {
      r(g, x, 17 - h, 4, h, '#4C8A4A');
      r(g, x, 17 - h, 1, h, '#7FBF6B');
      r(g, x - 4, 8, 2, 4, '#4C8A4A');
      r(g, x - 4, 11, 4, 2, '#4C8A4A');
      r(g, x + 6, 5, 2, 5, '#4C8A4A');
      r(g, x + 4, 9, 4, 2, '#4C8A4A');
      r(g, x + 1, 16 - h, 2, 1, '#F25C78');
    }
    // Corpo, patas, garras e o rabo em anéis com o ferrão.
    bola(g, 42, 12, 10, 3, '#A85A1E', '#DB8A3E', '#7A3F14');
    for (const x of [36, 41, 46]) linha(g, x, 14, x - 2, 17, '#5A2D10', 2);
    r(g, 34, 11, 1, 1, K);
    linha(g, 33, 12, 27, 9, '#A85A1E', 2);
    bola(g, 24, 8, 3, 2, '#A85A1E', '#DB8A3E');
    r(g, 18, 6, 4, 1, '#2B1A10');
    r(g, 18, 9, 4, 1, '#2B1A10');
    for (const [i, [x, y]] of ([[53, 11], [57, 9], [59, 6], [57, 3], [53, 2], [49, 2]] as const).entries()) bola(g, x, y, 2, 2, i % 2 ? '#C9762F' : '#A85A1E', '#DB8A3E');
    linha(g, 46, 3, 43, 6, '#2B1A10', 2);
  },
  ARN: (g) => {
    chao(g, '#3A3436', '#2C2729', 16);
    for (const x of [2, 77]) {
      r(g, x, 0, 5, 18, '#5C3920');
      r(g, x, 0, 2, 18, '#956238');
    }
    const [cx, cy] = [42, 8];
    for (const [x, y] of [[7, 1], [7, 8], [7, 16], [22, 0], [22, 17], [62, 0], [62, 17], [76, 1], [76, 8], [76, 16]] as const) linha(g, cx, cy, x, y, '#AEB6BC');
    for (const q of [0.62, 0.95]) {
      const pts = Array.from({ length: 9 }, (_, i) => [cx + Math.cos((i * Math.PI) / 4) * 34 * q, cy + Math.sin((i * Math.PI) / 4) * 9 * q] as const);
      for (let i = 0; i < 8; i++) linha(g, pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], '#EEF1F3');
    }
    // Oito patas dobradas, grossas para aparecer por cima da teia.
    for (const d of [-1, 1])
      for (const [jx, jy, px, py] of [[8, 1, 14, 5], [11, 5, 18, 9], [10, 11, 16, 14], [7, 13, 10, 17]] as const) {
        linha(g, cx, 7, cx + d * jx, jy, '#1E1A1C', 2);
        linha(g, cx + d * jx, jy, cx + d * px, py, '#1E1A1C', 2);
      }
    bola(g, cx, 11, 6, 5, '#B3202A', '#E8545A', '#701420');
    r(g, cx - 1, 9, 2, 5, '#1E1A1C');
    bola(g, cx, 4, 4, 3, '#1E1A1C', '#4A4448');
    r(g, cx - 3, 3, 2, 2, '#FFFFFF');
    r(g, cx + 1, 3, 2, 2, '#FFFFFF');
  },
};

const prontas = new Map<TimeId, HTMLCanvasElement | OffscreenCanvas>();
function marca(time: TimeId): HTMLCanvasElement | OffscreenCanvas | null {
  const desenho = DESENHO[time];
  if (!desenho) return null;
  let c = prontas.get(time);
  if (!c) {
    c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(MARCA.w, MARCA.h) : Object.assign(document.createElement('canvas'), { width: MARCA.w, height: MARCA.h });
    desenho(c.getContext('2d') as CanvasRenderingContext2D);
    prontas.set(time, c);
  }
  return c;
}

/** A Marca 2D sozinha, para a página do Time. */
export function desenharMarcaDoEstadio(ctx: CanvasRenderingContext2D, time: TimeId): void {
  const img = marca(time);
  if (!img) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
}

/** Atrás de cada gol: de um lado a Marca, do outro a placa com o nome. */
export function desenharEstadio(pin: Pincel, time: TimeId): void {
  const estadio = ESTADIOS[time];
  const img = marca(time);
  if (!estadio || !img) return;
  const id = IDENTIDADE[time];
  const [esquerda, direita] = [CAMPO.x + 1, CAMPO.x + CAMPO.w - MARCA.w - 1];
  for (const emCima of [true, false]) {
    const y = emCima ? CAMPO.y - MARCA.h : CAMPO.y + CAMPO.h;
    pin.ctx.drawImage(img, (emCima ? direita : esquerda) * pin.px, y * pin.px, MARCA.w * pin.px, MARCA.h * pin.px);
    const x = emCima ? esquerda : direita;
    for (const px of [x + 10, x + MARCA.w - 13]) pin.r(px, y + 12, 3, 6, COR.madeiraEscura);
    pin.placa(x, y + 1, MARCA.w, 13, { fundo: id.primaria, luz: id.secundaria, sombra: id.secundaria, degrau: 2 });
    pin.texto(estadio.nome, x + MARCA.w / 2, y + 8, 11, '"Jersey 10", sans-serif', contraste(id.primaria));
  }
}
