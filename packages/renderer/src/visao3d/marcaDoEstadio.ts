/**
 * A Marca do Estádio de cada Time na Visão 3D (ADR-0231), num palanque atrás da torcida de cada gol,
 * bem no meio: é para lá que a câmera olha. Esculpida de frente: x para a direita, y para cima e z na
 * direção do campo; cabe em 6,8 × 5,5 × 4.
 */
import * as THREE from 'three';
import type { TimeId } from '@liga/shared';
import { ruido } from '../pixel.js';
import { Escultura, celulas, onda, type Peca, type Pintura, type V3 } from './escultura.js';

/** Onde ela fica: atrás da linha de fundo, altura do palanque e o vão livre de árvore e bandeira. */
export const LUGAR_DA_MARCA = { atras: 9.6, alto: 2.5, livre: 4.9 } as const;

/** Malha mais grossa que a do molde: no jogo ela aparece longe, e o alvo é o celular. */
const GRAO = 1.35;
const PI = Math.PI;
const PRETO = '#1b1518';

// ------------------------------------------------------------ peças que se repetem
/** O chão de cada cena: um montinho irregular, pintado em manchas. */
function terreno(e: Escultura, cor: string, manchas: string, o: { alto?: number; corta?: (p: Peca) => void; relevo?: number } = {}): void {
  const h = o.alto ?? 0.32;
  const p = e.peca(cor, {
    cel: 0.17,
    relevo: (x, y, z) => onda(x * 0.9, y, z * 0.9) * (o.relevo ?? 0.12),
    pinta: ([x, y, z], n) => (onda(x * 1.4 + 5, y, z * 1.4) > 0.18 || n[1] < 0.35 ? manchas : undefined),
  });
  p.caixa([0, h / 2 - 0.2, 0], [3.35, h / 2 + 0.2, 1.95], 0.35);
  if (o.corta) p.corta(o.corta);
}
const pedras = (e: Escultura, cor: string, lista: readonly (readonly [number, number, number, number])[]) => {
  const p = e.peca(cor, { funde: 0.05, cel: 0.13, relevo: (x, y, z) => (celulas(x * 1.1, y * 1.1, z * 1.1)[0] - 0.45) * 0.25 + onda(x * 3, y * 3, z * 3) * 0.03 });
  lista.forEach(([x, y, z, r], i) => p.oval([x, y, z], [r * 1.15, r * 0.85, r], undefined, [0, i, 0.2]));
};
function capim(e: Escultura, cores: readonly string[], n: number, semente: number, onde: (i: number) => V3 | null, alto = 0.6): void {
  for (let i = 0; i < n; i++) {
    const p = onde(i);
    if (!p) continue;
    const [h, dx, dz] = [alto * (0.6 + ruido(i, 4, semente) * 0.7), (ruido(i, 5, semente) - 0.5) * 0.5, (ruido(i, 6, semente) - 0.3) * 0.35];
    e.fio(cores[i % cores.length]!, [p, [p[0] + dx * 0.3, p[1] + h * 0.6, p[2] + dz * 0.3], [p[0] + dx, p[1] + h, p[2] + dz]], 0.05, 4, 0.1);
  }
}
/** Tufos em volta da cena. */
const tufosEmVolta = (e: Escultura, cores: readonly string[], n = 26, semente = 3, alto = 0.6) =>
  capim(e, cores, n, semente, (i) => {
    const a = (i / n) * 2 * PI;
    return [Math.cos(a) * (2.7 + ruido(i, 1, semente) * 0.4), 0.25, Math.sin(a) * (1.4 + ruido(i, 2, semente) * 0.35)];
  }, alto);

/** Olho: globo com íris e pupila pintadas para onde ele olha, brilho e a pálpebra de cima. */
function olho(e: Escultura, c: V3, r: number, olha: V3, iris: string, o: { pupila?: number; fenda?: boolean; palpebra?: string; fecha?: number; brava?: number; branco?: string } = {}): void {
  const l = Math.hypot(...olha);
  const d: V3 = [olha[0] / l, olha[1] / l, olha[2] / l];
  e.peca(o.branco ?? '#fffdf4', {
    cel: r / 4.5,
    pinta: ([x, y, z]) => {
      const [u, v, w] = [(x - c[0]) / r, (y - c[1]) / r, (z - c[2]) / r];
      const f = u * d[0] + v * d[1] + w * d[2];
      const lado = Math.hypot(u - f * d[0], w - f * d[2]);
      if (f < 0.55) return undefined;
      if (o.fenda ? lado < 0.17 && f > 0.62 : f > (o.pupila ?? 0.86)) return PRETO;
      return iris;
    },
  }).oval(c, r);
  e.peca('#ffffff', { cel: r / 6, semContorno: true }).oval([c[0] + d[0] * r * 0.93 - r * 0.28, c[1] + d[1] * r * 0.93 + r * 0.34, c[2] + d[2] * r * 0.93], r * 0.2);
  if (o.palpebra) {
    const q = o.fecha ?? 0.35;
    e.peca(o.palpebra, { cel: r / 4 })
      .oval([c[0] - d[0] * r * 0.04, c[1], c[2] - d[2] * r * 0.04], r * 1.16)
      .corta((p) => p.caixa([c[0], c[1] + r * (0.75 - q * 1.5) - r * 2, c[2]], [r * 3, r * 2, r * 3], 0.01, undefined, [0, 0, o.brava ?? 0]));
  }
}
/** Pata com três dedos, virada para a frente. */
function pata(p: Peca, [x, y, z]: V3, r: number, cor?: string, giro = 0): void {
  p.oval([x, y, z], [r, r * 0.72, r * 1.15], cor, [0, giro, 0]);
  for (const k of [-1, 0, 1]) p.oval([x + (k * 0.55 * Math.cos(giro) + 0.85 * Math.sin(giro)) * r, y - r * 0.16, z + (0.85 * Math.cos(giro) - k * 0.55 * Math.sin(giro)) * r], r * 0.42, cor);
}
/** Casca de árvore: sulcos ao comprido. */
const casca = (x: number, y: number, z: number) => Math.abs(onda(x * 3.4, y * 0.7, z * 3.4)) * 0.13 - 0.05;
const nervura = (claro: string, escuro: string): Pintura => ([x, y, z]) => (Math.abs(onda(x * 3.4, y * 0.7, z * 3.4)) > 0.34 ? escuro : onda(x * 2, y * 0.6, z * 2 + 9) > 0.35 ? claro : undefined);
/** Copa: folhas em gomos. */
function folhagem(e: Escultura, cor: string, luz: string, bolos: readonly (readonly [number, number, number, number])[]): void {
  const p = e.peca(cor, {
    funde: 0.15,
    cel: 0.15,
    relevo: (x, y, z) => (celulas(x * 2.3, y * 2.3, z * 2.3)[0] - 0.4) * 0.34,
    pinta: ([x, y, z], n) => (n[1] > 0.45 && celulas(x * 2.3, y * 2.3, z * 2.3)[0] < 0.42 ? luz : undefined),
  });
  for (const [x, y, z, r] of bolos) p.oval([x, y, z], [r, r * 0.68, r * 0.85]);
}

const DESENHO: Readonly<Partial<Record<TimeId, (e: Escultura) => void>>> = {
  CAP: (e) => {
    terreno(e, '#7fa04a', '#63833a', { alto: 0.7, corta: (p) => p.oval([0, 0.9, 0.1], [2.75, 0.6, 1.5]) });
    const agua = e.peca('#46bdb4', { cel: 0.12, semContorno: true, pinta: ([x, , z]) => { const s = Math.sin(Math.hypot(x - 0.1, (z - 0.2) * 1.5) * 6.5 + onda(x * 2, 0, z * 2) * 1.5); return s > 0.8 ? '#c4f3ea' : s < -0.6 ? '#33a09c' : undefined; } });
    agua.oval([0, 0.5, 0.1], [2.75, 0.17, 1.5]);
    pedras(e, '#aaa391', Array.from({ length: 17 }, (_, i) => { const a = (i / 17) * 2 * PI; return [Math.cos(a) * 2.85, 0.68, 0.1 + Math.sin(a) * 1.6, 0.27 + ruido(i, 1, 7) * 0.15] as const; }));
    tufosEmVolta(e, ['#9cc055', '#5f8a3a'], 18, 5, 0.5);
    const pelo = '#a8713f';
    const pelagem: Pintura = ([x, y, z], n, cor) => (cor !== pelo ? undefined : onda(x * 9, y * 2.5, z * 9) > 0.45 ? '#8a5830' : n[1] > 0.65 && onda(x * 6, y * 3, z * 6) > 0.1 ? '#c08a52' : undefined);
    // `t` = tamanho; a cabeça é um tijolo de quina redonda, com o focinho alto.
    const capivara = (x: number, y: number, z: number, t: number, giro: number) => {
      const P = (u: number, v: number, w: number): V3 => [x + (u * Math.cos(giro) + w * Math.sin(giro)) * t, y + v * t, z + (w * Math.cos(giro) - u * Math.sin(giro)) * t];
      const T = (r: V3): V3 => [r[0] * t, r[1] * t, r[2] * t];
      const g: V3 = [0, giro, 0];
      const b = e.peca(pelo, { funde: 0.4 * t, cel: 0.08 * t, pinta: pelagem });
      b.oval(P(0.55, 0.25, -0.15), T([1.25, 0.95, 0.9]), undefined, g).oval(P(-0.25, 0.45, 0), T([0.85, 0.85, 0.75]), undefined, g);
      b.oval(P(-0.8, 1.35, 0.1), T([0.62, 0.52, 0.52]), undefined, g);
      b.caixa(P(-1.32, 1.18, 0.12), T([0.42, 0.42, 0.4]), 0.26 * t, undefined, g);
      const f = e.peca('#6d432a', { funde: 0.12 * t, cel: 0.055 * t });
      f.oval(P(-1.7, 1.28, 0.12), T([0.13, 0.27, 0.32]), undefined, g);
      for (const k of [-1, 1]) {
        e.peca(PRETO, { cel: 0.04 * t }).oval(P(-1.82, 1.38, 0.12 + k * 0.13), 0.055 * t);
        olho(e, P(-1.08, 1.6, 0.12 + k * 0.42), 0.13 * t, [Math.sin(giro) * k - 0.25, 0.05, Math.cos(giro) * k], '#2a1a12', { palpebra: '#8a5830', fecha: 0.52, pupila: 0.7 });
        const o = e.peca('#7d4f2e', { funde: 0.08 * t, cel: 0.05 * t });
        o.oval(P(-0.5, 1.92, 0.12 + k * 0.36), T([0.17, 0.2, 0.11]), undefined, g).oval(P(-0.55, 1.92, 0.12 + k * 0.43), T([0.09, 0.12, 0.08]), '#d99a7c', g);
      }
      e.fio('#4a2a1a', [P(-1.78, 1.02, 0.02), P(-1.68, 0.96, 0.42), P(-1.35, 1.04, 0.56)], 0.022 * t, 8);
      return P;
    };
    const P = capivara(0.35, 0.75, -0.1, 1.45, 0.75);
    const [ox, oy, oz] = P(-0.88, 2.08, 0.1);
    e.peca('#f58a1f', { cel: 0.06, relevo: (x, y, z) => onda(x * 14, y * 14, z * 14) * 0.012, pinta: ([, y], n) => (n[1] > 0.7 && y > oy + 0.3 ? '#ffb04a' : undefined) }).oval([ox, oy + 0.02, oz], [0.37, 0.34, 0.37]);
    e.peca('#4e9a3c', { cel: 0.045 }).oval([ox + 0.15, oy + 0.42, oz], [0.24, 0.05, 0.12], undefined, [0, 0.3, 0.35]).osso([ox, oy + 0.3, oz], [ox, oy + 0.45, oz], 0.035, 0.03, '#6b4226');
    capivara(2, 0.6, 0.85, 0.62, 1.05);
    for (const [x, z, h] of [[-2.2, -0.9, 1.9], [-1.7, -1.2, 2.5], [2.5, -1, 2.2]] as const) e.fio('#eefaf6', [[x, 0.9, z], [x + 0.28, 0.9 + h * 0.3, z], [x - 0.2, 0.9 + h * 0.6, z], [x + 0.25, 0.9 + h, z]], 0.13, 14, 0.05);
  },
  TAT: (e) => {
    terreno(e, '#b5713f', '#94572f', { relevo: 0.16 });
    // Barranco com a toca.
    const b = e.peca('#a8653a', { funde: 0.5, cel: 0.14, relevo: (x, y, z) => onda(x * 2.2, y * 2.2, z * 2.2) * 0.16 + onda(x * 5, y * 5, z * 5) * 0.04, pinta: ([x, y, z], n) => (n[1] > 0.72 ? '#7f9a45' : onda(x * 2, y * 5, z * 2) > 0.3 ? '#c4824e' : undefined) });
    b.oval([1.9, 0.9, -0.7], [1.45, 1.75, 1.1]).oval([-2.3, 0.5, -0.8], [1, 1.1, 0.9]).oval([0.2, 0.4, -1], [2, 1, 0.7]);
    b.corta((p) => p.oval([2.05, 1.05, 0.5], [0.72, 0.82, 0.9]));
    e.peca('#2a1512', { cel: 0.12, semContorno: true }).oval([2.05, 1.05, -0.2], [0.8, 0.9, 0.2]);
    capim(e, ['#9cba52', '#6a8a3a'], 16, 8, (i) => [i < 9 ? 1 + ruido(i, 1, 8) * 1.8 : -2.9 + ruido(i, 1, 8) * 1.2, i < 9 ? 2.35 : 1.4, -0.7], 0.6);
    pedras(e, '#9a8f80', [[-2.6, 0.45, 0.9, 0.35], [2.9, 0.4, 1, 0.3]]);
    // O tatu: casco com placas e as cintas no meio.
    const cor = '#8791a0';
    const casco = (x: number, y: number, z: number): [number, number] => {
      const u = x + 0.25;
      if (Math.abs(u) < 0.62) return [Math.abs(Math.sin(u * 13.5)), 1];
      const [a, c] = celulas(x * 4.2, y * 4.2, z * 4.2);
      return [Math.min(1, (c - a) * 4), 0];
    };
    const c = e.peca(cor, { funde: 0.3, cel: 0.065, relevo: (x, y, z) => (1 - Math.min(1, casco(x, y, z)[0] * 1.6)) * 0.05, pinta: ([x, y, z]) => { const [d, cinta] = casco(x, y, z); return d < 0.3 ? '#4f5868' : cinta && Math.floor(((x + 0.25) * 13.5) / PI) % 2 ? '#a3adba' : undefined; } });
    c.oval([0.5, 1.45, 0.35], [1.2, 1.1, 1]).oval([-0.85, 1.35, 0.4], [0.95, 0.95, 0.9]);
    c.corta((p) => p.caixa([0, -0.2, 0.4], [4, 0.85, 3], 0.1));
    const pele = '#c79b86';
    const k = e.peca(pele, { funde: 0.22, cel: 0.065, pinta: ([x, y, z], _, q) => (q === pele && onda(x * 8, y * 8, z * 8) > 0.45 ? '#b18571' : undefined) });
    k.oval([-0.1, 0.85, 0.4], [1.3, 0.42, 0.72]);
    k.osso([-1.4, 1.25, 0.65], [-1.75, 1.35, 0.85], 0.4, 0.36).osso([-1.8, 1.3, 0.9], [-2.45, 0.95, 1.2], 0.31, 0.13);
    k.oval([-2.53, 0.92, 1.24], 0.12, '#e58d8d');
    for (const s of [-1, 1]) {
      k.oval([-1.55 + s * 0.12, 1.95, 0.75 + s * 0.24], [0.13, 0.42, 0.17], undefined, [s * 0.2, 0.5, 0.15]);
      k.oval([-1.61 + s * 0.12, 1.93, 0.82 + s * 0.24], [0.08, 0.3, 0.1], '#eab7a4', [s * 0.2, 0.5, 0.15]);
    }
    e.peca('#6d7686', { cel: 0.05, funde: 0.05, relevo: (x, y, z) => { const [a, q] = celulas(x * 6, y * 6, z * 6); return q - a < 0.12 ? 0.02 : 0; } }).oval([-1.85, 1.6, 0.92], [0.3, 0.13, 0.28], undefined, [0.3, 0.4, 0.35]);
    olho(e, [-1.86, 1.36, 1.2], 0.12, [-0.3, 0.1, 1], '#3a2417', { pupila: 0.7, palpebra: '#b18571', fecha: 0.25 });
    for (const [x, z] of [[-1.05, 1], [0.95, 1]] as const) {
      k.osso([x, 0.9, z - 0.3], [x - 0.1, 0.55, z], 0.28, 0.23);
      const g = e.peca('#efe2c4', { cel: 0.045, funde: 0.02 });
      for (const j of [-1, 0, 1]) g.osso([x - 0.12 + j * 0.15, 0.5, z + 0.2], [x - 0.2 + j * 0.2, 0.36, z + 0.52], 0.075, 0.02);
    }
    k.tubo([[1.5, 1.05, 0.4], [2.1, 0.72, 0.7], [2.65, 0.52, 0.95], [3.15, 0.5, 1.05]], [0.27, 0.17, 0.1, 0.03], '#7a8493');
  },
  TAM: (e) => {
    terreno(e, '#b0633a', '#8f4c2b', { relevo: 0.15 });
    const barro: Pintura = ([x, y, z], n) => (onda(x * 4, y * 1.6, z * 4) < -0.3 ? '#93401f' : n[1] > 0.5 || onda(x * 3, y * 3, z * 3) > 0.42 ? '#e08a50' : undefined);
    const c = e.peca('#c4602f', { funde: 0.35, cel: 0.12, relevo: (x, y, z) => onda(x * 2.4, y * 1.2, z * 2.4) * 0.2 + onda(x * 6, y * 5, z * 6) * 0.05, pinta: barro });
    for (const [x, z, h, r] of [[-2, -0.8, 3.6, 0.85], [-1.2, -1, 5.1, 0.85], [-2.75, -0.5, 2, 0.6], [2.6, -0.8, 3.1, 0.7], [1.95, -1.1, 2.2, 0.7]] as const) c.tubo([[x, 0, z], [x + 0.1, h * 0.5, z], [x - 0.05, h * 0.92, z]], [r, r * 0.72, r * 0.2], undefined, 5);
    c.corta((p) => { for (const [x, y, z] of [[-2.05, 1.4, 0], [-1.05, 3, -0.45], [-2.7, 0.9, 0.1], [2.65, 1.6, -0.15]] as const) p.oval([x, y, z], [0.17, 0.21, 0.3]); });
    tufosEmVolta(e, ['#c9b257', '#8a9a45'], 18, 4, 0.55);
    // Tamanduá-mirim em pé, de braços abertos: o jeito dele de chamar para a briga.
    const claro = '#efd9a4';
    const colete = '#2b2023';
    const pelo: Pintura = ([x, y, z], _, q) => (onda(x * 9, y * 2.4, z * 9) > 0.42 ? (q === claro ? '#d9b978' : q === colete ? '#443437' : undefined) : undefined);
    const t = e.peca(claro, { funde: 0.3, cel: 0.075, pinta: pelo });
    t.oval([0.55, 1.35, 0.2], [0.85, 0.95, 0.75]).oval([0.55, 2.35, 0.2], [0.78, 0.95, 0.66], colete).oval([0.55, 2.2, 0.62], [0.36, 0.9, 0.34]);
    for (const k of [-1, 1]) {
      t.osso([0.55 + k * 0.45, 0.95, 0.4], [0.55 + k * 0.62, 0.45, 0.75], 0.42, 0.3);
      t.oval([0.55 + k * 0.65, 0.36, 0.95], [0.27, 0.17, 0.38]);
      t.osso([0.55 + k * 0.5, 2.95, 0.2], [0.55 + k * 1.35, 3.2, 0.45], 0.34, 0.28, colete).osso([0.55 + k * 1.35, 3.2, 0.45], [0.55 + k * 1.75, 3.85, 0.7], 0.29, 0.23);
      const g = e.peca('#4b3a33', { cel: 0.05, funde: 0.02 });
      for (const j of [-1, 0, 1]) g.tubo([[0.55 + k * 1.78 + j * 0.13, 3.95, 0.75], [0.55 + k * 1.85 + j * 0.18, 4.2, 0.95], [0.55 + k * 1.72 + j * 0.17, 4.28, 1.15]], [0.09, 0.07, 0.015], undefined, 4);
      t.oval([0.55 + k * 0.36, 4.22, 0.2], [0.17, 0.26, 0.1], colete, [0, 0, -k * 0.5]);
    }
    t.osso([0.55, 3.2, 0.2], [0.5, 3.75, 0.4], 0.48, 0.37);
    t.tubo([[0.5, 3.75, 0.45], [0.35, 3.68, 0.9], [0.1, 3.42, 1.35], [-0.12, 3.12, 1.62]], [0.38, 0.29, 0.19, 0.13]);
    e.peca(PRETO, { cel: 0.045 }).oval([-0.16, 3.06, 1.68], [0.11, 0.09, 0.09]);
    e.fio('#e8587a', [[-0.18, 3, 1.68], [-0.3, 2.65, 1.8], [-0.75, 2.45, 1.7], [-1.1, 2.62, 1.4]], 0.045, 14, 0.5);
    for (const k of [-1, 1]) olho(e, [0.42 + k * 0.33, 3.95, 0.82], 0.14, [k * 0.5, 0.1, 1], '#3a2417', { pupila: 0.7, palpebra: claro, fecha: 0.3, brava: k * 0.3 });
    t.tubo([[0.9, 0.8, -0.2], [1.8, 0.6, 0], [2.4, 0.5, 0.6], [2.2, 0.45, 1.25]], [0.35, 0.26, 0.18, 0.08]);
    // Formigas em fila.
    for (let i = 0; i < 6; i++) {
      const [x, z] = [-2.6 + i * 0.5, 1.35 + Math.sin(i * 1.3) * 0.22];
      const f = e.peca('#7a1f1a', { cel: 0.045, funde: 0.02 });
      f.oval([x, 0.5, z], [0.15, 0.11, 0.11]).oval([x + 0.18, 0.5, z], 0.075).oval([x + 0.32, 0.53, z], 0.095);
      for (const d of [-1, 1]) for (const j of [0.1, 0.18, 0.26]) e.fio('#4a1210', [[x + j, 0.5, z], [x + j, 0.6, z + d * 0.13], [x + j, 0.36, z + d * 0.22]], 0.018, 4);
    }
  },
  PRE: (e) => {
    terreno(e, '#5f8a3f', '#4a6f31');
    tufosEmVolta(e, ['#8fb552', '#4f7a38'], 20);
    const m = e.peca('#7d5535', { funde: 0.25, cel: 0.12, relevo: casca, pinta: nervura('#9d7048', '#5a3a24') });
    m.tubo([[-2.7, 0, -0.6], [-2.55, 2.2, -0.6], [-2.85, 5, -0.6]], [0.75, 0.5, 0.42]);
    for (const [x, z] of [[-3.1, 0.2], [-2.1, 0.2], [-2, -1]] as const) m.osso([-2.65, 0.6, -0.6], [x, 0.1, z], 0.35, 0.16);
    m.tubo([[-2.7, 4, -0.5], [-1.2, 4.55, -0.15], [0.8, 4.5, 0.05], [2.4, 4.85, -0.1], [3.1, 5.3, -0.2]], [0.42, 0.34, 0.3, 0.23, 0.12], undefined, 12);
    m.osso([1.9, 4.75, 0], [2.4, 4.1, 0.35], 0.17, 0.08);
    folhagem(e, '#4b8a3d', '#85bb52', [[-2.8, 5.3, -0.6, 1], [-1.9, 5.25, -0.7, 0.7], [2.7, 5.35, -0.3, 0.8], [2.5, 4.05, 0.4, 0.42], [3.05, 4.7, -0.2, 0.5]]);
    for (const x of [-2, 1.55, 2.95]) e.fio('#5e9444', [[x, 4.7, 0.1], [x + 0.1, 3.9, 0.15], [x - 0.08, 3.1, 0.2], [x + 0.05, 2.5, 0.2]], 0.05, 10, 0.4);
    // A preguiça, pendurada pelas quatro garras e sorrindo de olho fechado.
    const pelo = '#a48c64';
    const p = e.peca(pelo, { funde: 0.32, cel: 0.075, relevo: (x, y, z) => Math.abs(onda(x * 6, y * 1.8, z * 6)) * 0.05, pinta: ([x, y, z], n, q) => (q !== pelo ? undefined : onda(x * 7, y * 2, z * 7) > 0.32 ? '#826b48' : n[1] > 0.5 && onda(x * 2, y, z * 2) > 0 ? '#93a05e' : undefined) });
    p.oval([0.6, 2.35, 0.2], [1.25, 0.82, 0.78], undefined, [0, 0, 0.12]).oval([-0.35, 2.5, 0.25], [0.7, 0.72, 0.65]);
    for (const [x0, x1, z] of [[-0.55, -0.75, 0.45], [-0.15, -0.1, -0.1], [1.2, 1.05, 0.5], [1.5, 1.6, -0.05]] as const) {
      p.tubo([[x0, 2.6, z], [x0 * 0.6 + x1 * 0.4 + 0.12, 3.5, z + 0.12], [x1, 4.25, z * 0.7 + 0.15]], [0.31, 0.24, 0.2], undefined, 5);
      const g = e.peca('#efe4c6', { cel: 0.045, funde: 0.02 });
      for (const j of [-1, 0, 1]) g.tubo([[x1 + j * 0.12, 4.3, 0.32], [x1 + j * 0.13, 4.75, 0.42], [x1 + j * 0.13, 4.98, 0.12]], [0.07, 0.065, 0.02], undefined, 4);
    }
    const [X, Y, Z] = [-1.05, 2.45, 0.75];
    p.oval([X, Y, Z - 0.15], [0.72, 0.68, 0.6]);
    const f = e.peca('#f0dfb6', { funde: 0.12, cel: 0.055 });
    f.oval([X - 0.03, Y - 0.02, Z + 0.2], [0.56, 0.5, 0.35]);
    for (const k of [-1, 1]) {
      f.oval([X + k * 0.28 - 0.03, Y + 0.02, Z + 0.45], [0.27, 0.12, 0.12], '#5f452f', [0, k * 0.3, -k * 0.35]);
      e.fio(PRETO, [[X + k * 0.12 - 0.03, Y + 0.05, Z + 0.6], [X + k * 0.23 - 0.03, Y - 0.02, Z + 0.62], [X + k * 0.34 - 0.03, Y + 0.02, Z + 0.55]], 0.025, 6);
    }
    f.oval([X - 0.03, Y - 0.07, Z + 0.56], [0.15, 0.11, 0.1], '#3a2820');
    e.fio('#4a2c20', [[X - 0.31, Y - 0.17, Z + 0.5], [X - 0.17, Y - 0.29, Z + 0.55], [X + 0.1, Y - 0.29, Z + 0.55], [X + 0.25, Y - 0.17, Z + 0.5]], 0.026, 10);
  },
  SAG: (e) => {
    terreno(e, '#4f7d42', '#3d6533');
    tufosEmVolta(e, ['#86b552', '#4a7a3c'], 20, 6);
    const m = e.peca('#74502f', { funde: 0.25, cel: 0.13, relevo: casca, pinta: nervura('#94693f', '#523620') });
    for (const k of [-1, 1]) {
      m.tubo([[k * 2.8, 0, -0.6], [k * 2.6, 2.4, -0.6], [k * 2.95, 4.7, -0.6]], [0.6, 0.4, 0.33]);
      m.osso([k * 2.65, 3.4, -0.6], [k * 1.75, 4.6, -0.4], 0.25, 0.14);
      m.osso([k * 2.7, 0.5, -0.5], [k * 2.2, 0.1, 0.3], 0.3, 0.12);
    }
    folhagem(e, '#3f8440', '#79b850', [[-2.9, 5, -0.6, 0.95], [2.9, 5, -0.6, 0.95], [-1.8, 5, -0.5, 0.65], [1.8, 5, -0.5, 0.65]]);
    const v = e.peca('#7fa744', { funde: 0.03, cel: 0.06, relevo: (x, y, z) => Math.sin((x + y) * 14 + z * 6) * 0.018 });
    v.tubo([[-2.6, 4.3, -0.4], [-1.3, 3.35, 0.1], [0, 3.05, 0.3], [1.3, 3.35, 0.1], [2.6, 4.3, -0.4]], [0.1, 0.11, 0.1]);
    v.tubo([[-2.5, 3, -0.4], [-1.4, 1.75, 0.3], [-0.2, 1.55, 0.45], [1.2, 1.9, 0.3], [2.5, 3.2, -0.4]], [0.09, 0.1, 0.09]);
    // Saguis: tufos brancos na orelha e rabo de anéis.
    const cor = '#7a5aa8';
    const sagui = (x: number, y: number, z: number, t: number, pendurado: boolean, k: number) => {
      const P = (u: number, w: number, q: number): V3 => [x + u * t * k, y + w * t, z + q * t];
      const b = e.peca(cor, { funde: 0.16 * t, cel: 0.062 * t, pinta: ([a, c, d], _, q) => (q === cor && Math.sin(c * 19 + onda(a * 5, c * 5, d * 5) * 2) > 0.62 ? '#5c3f86' : undefined) });
      b.oval(P(0, 0.05, 0), [0.42 * t, 0.58 * t, 0.38 * t]).oval(P(0, 0.02, 0.2), [0.27 * t, 0.42 * t, 0.24 * t], '#e6d8f2').oval(P(0.02, 0.85, 0.12), [0.44 * t, 0.42 * t, 0.4 * t]);
      const mao = pendurado ? 1.65 : -0.2;
      for (const s of [-1, 1]) {
        b.tubo([P(s * 0.32, 0.4, 0.05), P(s * (pendurado ? 1.02 : 0.62), pendurado ? 0.85 : 0.15, 0.12), P(s * (pendurado ? 0.85 : 0.42), mao, 0.12)], [0.14 * t, 0.115 * t, 0.12 * t], undefined, 5);
        b.tubo([P(s * 0.25, -0.35, 0.05), P(s * 0.55, pendurado ? -0.55 : -0.3, 0.45), P(s * 0.32, pendurado ? -1 : -0.6, 0.3)], [0.17 * t, 0.13 * t, 0.12 * t], undefined, 5);
        const o = e.peca('#fffaf2', { funde: 0.04, cel: 0.05 * t });
        for (let j = 0; j < 6; j++) { const a = -0.5 + j * 0.42; o.osso(P(s * 0.4, 0.92, 0.1), P(s * (0.4 + Math.cos(a) * 0.36), 0.92 + Math.sin(a) * 0.36, 0.02), 0.11 * t, 0.025 * t); }
        olho(e, P(s * 0.16, 0.92, 0.48), 0.115 * t, [0.1, 0, 1], '#b5651d', { pupila: 0.78 });
      }
      const f = e.peca('#f6e3cf', { funde: 0.08 * t, cel: 0.05 * t });
      f.oval(P(0, 0.76, 0.42), [0.25 * t, 0.2 * t, 0.17 * t]).oval(P(0, 1.1, 0.42), [0.14 * t, 0.1 * t, 0.1 * t], '#ffffff').oval(P(0, 0.83, 0.58), [0.06 * t, 0.04 * t, 0.035 * t], '#4a2f2a');
      e.fio('#6b3a34', [P(-0.13, 0.7, 0.57), P(0, 0.64, 0.6), P(0.13, 0.7, 0.57)], 0.018 * t, 6);
      const r = e.peca('#d9cdea', { funde: 0.05, cel: 0.06 * t, pinta: ([a, c]) => (Math.sin((c + a * 0.6) * 15) > 0 ? '#5c3f86' : undefined) });
      r.tubo([P(0.1, -0.4, -0.15), P(0.75, -0.75, -0.2), P(0.95, -1.35, -0.1), P(0.6, -1.8, 0.05), P(0.3, -1.6, 0.1)], [0.11 * t, 0.12 * t, 0.12 * t, 0.1 * t, 0.06 * t], undefined, 12);
    };
    sagui(-1.45, 2.05, 0.35, 0.92, true, -1);
    sagui(1.5, 1.95, 0.4, 0.92, true, 1);
    sagui(-0.05, 3.75, 0.45, 1.05, false, 1);
    const bananas = e.peca('#ffd23f', { funde: 0.03, cel: 0.055, pinta: ([, y], n) => (n[1] < -0.55 ? '#c99a1e' : undefined) });
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; bananas.tubo([[0.25 + a * 0.3, 1.5, 0.55], [0.25 + a * 0.62, 1.15, 0.75], [0.25 + a * 0.6, 0.75, 0.72]], [0.06, 0.13, 0.04], undefined, 5); }
    bananas.osso([0.25, 1.65, 0.5], [0.25, 1.48, 0.55], 0.09, 0.15, '#6b8a35');
  },
  TUC: (e) => {
    terreno(e, '#5f8a42', '#4a7034');
    tufosEmVolta(e, ['#95bd55', '#4f7c39'], 22, 9);
    const m = e.peca('#7a5232', { funde: 0.25, cel: 0.11, relevo: casca, pinta: nervura('#9a6d44', '#563822') });
    m.tubo([[-0.6, 0, -0.4], [-0.5, 0.9, -0.3], [-0.7, 1.55, -0.1]], [0.75, 0.55, 0.5]).tubo([[-2.7, 1.75, 0.1], [-0.7, 1.45, 0.05], [1.3, 1.6, 0], [2.7, 2, -0.2]], [0.17, 0.36, 0.28, 0.1], undefined, 9);
    folhagem(e, '#46853d', '#80b851', [[-2.85, 1.95, 0, 0.55], [2.8, 2.15, -0.2, 0.55], [2.2, 0.55, -0.6, 0.65], [-2.5, 0.5, -0.5, 0.65]]);
    const preto = '#25232d';
    const c = e.peca(preto, { funde: 0.35, cel: 0.08, pinta: ([x, y, z], n, q) => (q === preto && Math.sin(y * 9 + Math.sin(x * 7 + z * 5) * 0.8) > 0.86 ? '#474358' : undefined) });
    c.oval([-1.15, 2.7, -0.05], [0.92, 1.2, 0.85], undefined, [0, 0, -0.22]).oval([-0.85, 3.95, 0.15], [0.78, 0.74, 0.7]);
    c.osso([-1.6, 1.9, -0.25], [-2.35, 0.75, -0.3], 0.42, 0.24).oval([-1.45, 1.75, 0], [0.5, 0.3, 0.55], '#e23b34');
    c.oval([-0.5, 3.35, 0.4], [0.62, 0.68, 0.55], '#fff6e0');
    const asa = e.peca('#1a1921', { funde: 0.05, cel: 0.07, pinta: (_, n) => (n[1] > 0.5 ? '#474358' : undefined) });
    for (let i = 0; i < 5; i++) asa.oval([-1.35 - i * 0.12, 2.6 - i * 0.26, 0.72 - i * 0.03], [0.32 - i * 0.02, 0.72, 0.13], undefined, [0, -0.2, -0.45]);
    // Bico aberto, de dentro vermelho, com faixa e ponta preta.
    const bico: Pintura = ([x, y]) => (x > 2.15 ? '#1f1c24' : x < -0.18 ? '#1f1c24' : y > 4.45 - Math.max(0, x - 0.6) * 0.3 ? '#ffd257' : Math.sin(x * 6) > 0.86 ? '#d9641a' : undefined);
    e.peca('#f7902a', { funde: 0.14, cel: 0.07, pinta: bico }).tubo([[-0.3, 4.12, 0.3], [0.7, 4.4, 0.5], [1.7, 4.25, 0.65], [2.45, 3.7, 0.72]], [0.46, 0.45, 0.33, 0.1], undefined, 14);
    e.peca('#e87a22', { funde: 0.14, cel: 0.07, pinta: ([x]) => (x > 1.75 ? '#1f1c24' : x < -0.18 ? '#1f1c24' : undefined) }).tubo([[-0.3, 3.68, 0.35], [0.6, 3.38, 0.55], [1.4, 3.08, 0.68], [2, 2.98, 0.72]], [0.32, 0.25, 0.17, 0.05], undefined, 12);
    e.peca('#d13a4a', { cel: 0.06, funde: 0.1 }).tubo([[-0.2, 3.82, 0.35], [0.7, 3.72, 0.58], [1.4, 3.6, 0.7]], [0.19, 0.12, 0.04], undefined, 6);
    e.peca('#2f9be0', { cel: 0.05, funde: 0.08 }).oval([-0.6, 4.18, 0.72], [0.35, 0.34, 0.16], undefined, [0, 0.35, 0]);
    olho(e, [-0.55, 4.2, 0.82], 0.19, [0.4, 0, 1], '#fff6e0', { pupila: 0.72, palpebra: '#1f7ab8', fecha: 0.18 });
    const pe = e.peca('#5b8fc0', { cel: 0.05, funde: 0.04 });
    for (const x of [-1.35, -0.85]) for (const j of [-1, 0, 1]) pe.tubo([[x + j * 0.1, 1.8, 0.2], [x + j * 0.15, 1.78, 0.45], [x + j * 0.16, 1.5, 0.5]], [0.1, 0.09, 0.03], undefined, 4);
  },
  ARA: (e) => {
    terreno(e, '#b8623c', '#7f9a45', { relevo: 0.14 });
    // Paredão de arenito, em camadas.
    const cor = '#cf7146';
    const w = e.peca(cor, {
      funde: 0.12, cel: 0.12,
      relevo: (x, y, z) => Math.sin(y * 8 + onda(x, y, z) * 2) * 0.05 + onda(x * 1.6, y * 0.8, z * 1.6) * 0.17,
      pinta: ([x, y, z], n) => { if (n[1] > 0.7 && y > 3) return '#6f9a45'; const s = Math.sin(y * 4.1 + onda(x * 0.8, y, z) * 1.6); return s > 0.72 ? '#eba06c' : s < -0.62 ? '#a34c30' : undefined; },
    });
    w.caixa([-2.1, 1.9, -0.9], [1.05, 1.95, 0.75], 0.3).caixa([-0.4, 2.35, -1], [1.15, 2.4, 0.75], 0.3).caixa([1.3, 2, -0.9], [1, 2.05, 0.75], 0.3).caixa([2.6, 1.4, -0.8], [0.75, 1.45, 0.7], 0.3);
    w.corta((p) => p.oval([2.3, 1.5, 0], [0.56, 0.62, 0.7]).oval([-2.3, 1.55, 0], [0.5, 0.56, 0.6]));
    const escuro = e.peca('#3a1a1a', { cel: 0.12, semContorno: true });
    escuro.oval([2.3, 1.5, -0.6], [0.6, 0.66, 0.15]).oval([-2.3, 1.55, -0.55], [0.54, 0.6, 0.15]);
    capim(e, ['#8fb84c', '#5c8a3a'], 22, 11, (i) => [-2.7 + ruido(i, 1, 11) * 4.6, i % 2 ? 3.9 : 4.4, -0.8 + ruido(i, 3, 11) * 0.3], 0.55);
    for (const [x, y] of [[-1.4, 3.9], [0.85, 4.1], [2.9, 2.8]] as const) e.fio('#5c9040', [[x, y, -0.1], [x + 0.1, y - 0.7, 0], [x - 0.05, y - 1.5, 0.02]], 0.07, 8, 0.3);
    const [azul, amarelo] = ['#2563dd', '#ffc928'];
    const cabeca = (x: number, y: number, z: number, k: number, t = 1) => {
      e.peca(azul, { funde: 0.15, cel: 0.06 * t, pinta: (p, _, q) => (q === azul && p[1] > y + 0.27 * t ? '#4d8cf5' : undefined) }).oval([x, y, z], [0.42 * t, 0.42 * t, 0.42 * t]).osso([x, y - 0.1 * t, z - 0.05], [x - k * 0.1 * t, y - 0.7 * t, z - 0.15 * t], 0.36 * t, 0.36 * t);
      e.peca('#fff3d0', { cel: 0.045 * t }).oval([x + k * 0.16 * t, y - 0.02, z + 0.26 * t], [0.25 * t, 0.26 * t, 0.17 * t]);
      e.peca('#23202a', { funde: 0.06, cel: 0.045 * t }).tubo([[x + k * 0.32 * t, y + 0.08 * t, z + 0.28 * t], [x + k * 0.62 * t, y + 0.02 * t, z + 0.36 * t], [x + k * 0.66 * t, y - 0.32 * t, z + 0.36 * t]], [0.2 * t, 0.16 * t, 0.03], undefined, 6).osso([x + k * 0.35 * t, y - 0.16 * t, z + 0.28 * t], [x + k * 0.5 * t, y - 0.24 * t, z + 0.32 * t], 0.12 * t, 0.06 * t);
      olho(e, [x + k * 0.13 * t, y + 0.07 * t, z + 0.4 * t], 0.095 * t, [k * 0.3, 0, 1], '#ffd23f', { pupila: 0.72 });
    };
    // A do meio chega voando, de asa aberta.
    const c = e.peca(azul, { funde: 0.25, cel: 0.075, pinta: ([x, y, z], _, q) => (Math.sin(y * 12 + Math.sin(x * 9) * 0.7) > 0.82 ? (q === azul ? '#1b48ad' : '#e39a14') : undefined) });
    c.oval([-0.2, 2.6, 0.75], [0.5, 0.88, 0.48]).oval([-0.18, 2.5, 0.98], [0.37, 0.75, 0.34], amarelo);
    for (const k of [-1, 1]) {
      const asa = e.peca(azul, { funde: 0.05, cel: 0.07 });
      asa.tubo([[-0.2 + k * 0.35, 3, 0.65], [-0.2 + k * 1.05, 3.5, 0.75], [-0.2 + k * 1.75, 3.55, 0.7]], [0.24, 0.2, 0.14], '#4d8cf5', 7);
      for (let i = 0; i < 8; i++) { const u = i / 7; const [x, y] = [-0.2 + k * (0.5 + u * 1.35), 3.12 + Math.sin(u * 2.2) * 0.42]; asa.osso([x, y, 0.68], [x + k * (0.1 + u * 0.75), y - 1.12 + u * 0.55, 0.62], 0.16, 0.07, i % 2 ? azul : '#1b48ad'); asa.osso([x, y - 0.02, 0.76], [x + k * (0.05 + u * 0.32), y - 0.55 + u * 0.18, 0.76], 0.13, 0.07, amarelo); }
    }
    const r = e.peca('#1b48ad', { funde: 0.05, cel: 0.06 });
    for (let i = -2; i < 3; i++) r.osso([-0.2 + i * 0.09, 1.9, 0.65], [-0.2 + i * 0.22, 0.62 + Math.abs(i) * 0.17, 0.55], 0.12, 0.05, i % 2 ? amarelo : azul);
    cabeca(-0.2, 3.62, 0.95, 1, 1.12);
    cabeca(2.35, 1.58, 0.05, -1, 0.92);
    cabeca(-2.35, 1.6, 0.05, 1, 0.82);
  },
  SUC: (e) => {
    terreno(e, '#5f7f3a', '#4a662d');
    tufosEmVolta(e, ['#95ad4c', '#566f33'], 22, 12);
    const m = e.peca('#6f4b30', { funde: 0.35, cel: 0.13, relevo: casca, pinta: nervura('#8f6642', '#4c321f') });
    m.tubo([[0.3, 0, -0.5], [0.35, 2.4, -0.45], [0.1, 4.4, -0.5]], [0.95, 0.72, 0.6]);
    for (const [x, z] of [[-1, 0.3], [1.5, 0.4], [1.7, -0.9], [-0.9, -1]] as const) m.osso([0.3, 0.7, -0.45], [x, 0.1, z], 0.45, 0.17);
    m.tubo([[0.1, 4.1, -0.5], [-0.9, 4.7, -0.5], [-1.8, 5.2, -0.6]], [0.45, 0.3, 0.14]).tubo([[0.2, 4, -0.5], [1.2, 4.7, -0.5], [2.1, 5, -0.5]], [0.45, 0.3, 0.14]);
    folhagem(e, '#4a7f3a', '#86b04c', [[-2, 5.2, -0.6, 0.95], [2.2, 5.1, -0.6, 0.95], [0.1, 5.3, -0.8, 0.9]]);
    const cor = '#8a9a3c';
    const pele: Pintura = ([x, y, z], n, q) => {
      if (q !== cor) return undefined;
      const [a, b] = celulas(x * 1.75, y * 1.75, z * 1.75);
      if (a < 0.24) return '#e0b545';
      if (a < 0.37) return '#2a2a1c';
      return n[1] < -0.45 ? '#d8cf86' : b - a < 0.06 ? '#6d7c30' : undefined;
    };
    const s = e.peca(cor, { funde: 0.06, cel: 0.085, pinta: pele });
    const voltas: V3[] = [];
    voltas.push([2.6, 0.45, 1.3], [1.7, 0.5, 1.5], [0.6, 0.62, 1.2]);
    for (let i = 0; i < 17; i++) { const a = 1.9 + i * 0.785; const k = 1.12 - i * 0.012; voltas.push([0.3 + Math.cos(a) * k, 0.75 + i * 0.185, -0.45 + Math.sin(a) * k]); }
    voltas.push([-1.15, 4.05, 0.35], [-1.55, 3.85, 0.95]);
    s.tubo(voltas, [0.08, 0.27, 0.36, 0.4, 0.42, 0.42, 0.4, 0.36, 0.3], undefined, 84);
    // Cabeça triangular, encarando o campo.
    const [X, Y, Z] = [-1.6, 3.8, 1.25];
    const h = e.peca(cor, { funde: 0.16, cel: 0.055, pinta: ([x, y, z], n, q) => (q !== cor ? undefined : n[1] > 0.45 && Math.abs(x - X) < 0.14 ? '#2f321e' : Math.abs(y - Y + 0.02) < 0.05 && Math.abs(x - X) > 0.3 ? '#2f321e' : y < Y - 0.16 ? '#e6db96' : undefined) });
    h.oval([X, Y + 0.03, Z - 0.05], [0.52, 0.32, 0.5]).oval([X, Y - 0.02, Z + 0.45], [0.36, 0.23, 0.36]);
    h.corta((p) => p.osso([X - 0.5, Y - 0.13, Z + 0.55], [X + 0.5, Y - 0.13, Z + 0.55], 0.03, 0.03));
    for (const k of [-1, 1]) {
      h.oval([X + k * 0.3, Y + 0.23, Z + 0.12], [0.17, 0.14, 0.22]);
      olho(e, [X + k * 0.33, Y + 0.2, Z + 0.24], 0.13, [k * 0.4, 0, 1], '#ffc928', { fenda: true, palpebra: '#6d7c30', fecha: 0.32, brava: k * 0.45 });
      e.peca(PRETO, { cel: 0.03, semContorno: true }).oval([X + k * 0.12, Y + 0.05, Z + 0.79], 0.035);
      e.fio('#e0384a', [[X, Y - 0.12, Z + 0.75], [X, Y - 0.2, Z + 1.1], [X + k * 0.14, Y - 0.22, Z + 1.32]], 0.03, 8, 0.4);
    }
  },
  LOB: (e) => {
    const morro = e.peca('#d3a83f', { cel: 0.15, funde: 0.4, relevo: (x, y, z) => onda(x * 1.5, y, z * 1.5) * 0.14, pinta: ([x, y, z], n) => (onda(x * 2.2, y, z * 2.2) > 0.25 ? '#b98a2e' : n[1] < 0.4 ? '#a87738' : undefined) });
    morro.caixa([0, 0, 0], [3.35, 0.35, 1.95], 0.3).oval([0.1, 0.2, -0.2], [2.7, 1.25, 1.6]);
    pedras(e, '#a8997c', [[-2.5, 0.5, 0.9, 0.4], [2.6, 0.5, 0.8, 0.35], [2.2, 0.45, 1.2, 0.22]]);
    capim(e, ['#f2d878', '#c9973a', '#e6bf55'], 90, 13, (i) => { const [x, z] = [(ruido(i, 1, 13) - 0.5) * 5.8, (ruido(i, 2, 13) - 0.5) * 3]; const q = 1 - ((x - 0.1) / 2.7) ** 2 - ((z + 0.2) / 1.6) ** 2; return [x, Math.max(0.3, 0.12 + 1.25 * Math.sqrt(Math.max(0, q))), z]; }, 0.7);
    // Lobo-guará: pernas compridas de meia preta, crina e orelhões.
    const [ruivo, preto] = ['#df7426', '#2a1c1a'];
    const b = e.peca(ruivo, { funde: 0.3, cel: 0.072, pinta: ([x, y, z], n, q) => (q === ruivo ? (onda(x * 8, y * 3, z * 8) > 0.42 ? '#c25c1a' : n[1] < -0.5 ? '#f6d2a0' : undefined) : undefined) });
    b.oval([0.95, 3.1, -0.25], [0.68, 0.56, 0.5]).oval([0.1, 3.1, -0.15], [0.85, 0.48, 0.44]).oval([-0.6, 3.2, 0], [0.6, 0.66, 0.5]);
    for (const [x, z, d] of [[-0.75, 0.3, -0.12], [-0.45, -0.28, 0.1], [0.95, 0.12, 0.12], [1.3, -0.5, 0.18]] as const) {
      const pt = x > 0;
      b.osso([x, 2.9, z], [x + d, 2.2, z + (pt ? -0.08 : 0.05)], pt ? 0.34 : 0.27, 0.16);
      b.osso([x + d, 2.2, z + (pt ? -0.08 : 0.05)], [x + d * 0.4, 1.32, z + 0.06], 0.15, 0.115, preto).oval([x + d * 0.4 - 0.03, 1.25, z + 0.16], [0.16, 0.11, 0.24], preto);
    }
    b.osso([-0.75, 3.5, 0.05], [-1.15, 4.3, 0.35], 0.42, 0.31).oval([-0.98, 3.68, 0.42], [0.27, 0.42, 0.2], '#fff4df');
    const crina = e.peca(preto, { funde: 0.08, cel: 0.06 });
    for (let i = 0; i < 9; i++) { const u = i / 8; crina.osso([-0.98 + u * 0.98, 4.5 - u * 0.98, 0.02 - u * 0.12], [-0.72 + u * 0.98, 4.72 - u * 0.9, -0.12 - u * 0.12], 0.19, 0.04); }
    b.tubo([[1.5, 3.2, -0.35], [2.1, 3, -0.35], [2.5, 2.3, -0.2], [2.6, 1.75, -0.1]], [0.2, 0.27, 0.3, 0.1]).oval([2.62, 1.75, -0.1], [0.2, 0.3, 0.2], '#fff8ea');
    const [X, Y, Z] = [-1.25, 4.5, 0.55];
    const f = e.peca(ruivo, { funde: 0.16, cel: 0.052 });
    f.oval([X, Y, Z], [0.47, 0.42, 0.44]).osso([X - 0.15, Y - 0.06, Z + 0.25], [X - 0.72, Y - 0.24, Z + 0.68], 0.25, 0.11).osso([X - 0.2, Y - 0.2, Z + 0.3], [X - 0.66, Y - 0.34, Z + 0.62], 0.18, 0.08, '#fff4df');
    for (const k of [-1, 1]) {
      f.oval([X + k * 0.29, Y - 0.14, Z + 0.17], [0.22, 0.2, 0.2], '#fbe3bd');
      f.oval([X + k * 0.4, Y + 0.65, Z - 0.05], [0.23, 0.44, 0.12], undefined, [0, k * 0.2, -k * 0.38]);
      f.oval([X + k * 0.41, Y + 0.63, Z + 0.05], [0.14, 0.31, 0.08], '#ffeeda', [0, k * 0.2, -k * 0.38]);
      olho(e, [X - 0.06 + k * 0.22, Y + 0.08, Z + 0.38 - (k < 0 ? 0.04 : 0)], 0.135, [-0.3, 0, 1], '#e0a021', { pupila: 0.82, palpebra: '#8f4214', fecha: 0.34, brava: k * 0.28 });
    }
    f.oval([X - 0.79, Y - 0.19, Z + 0.75], [0.11, 0.1, 0.1], PRETO);
    e.fio('#4a2418', [[X - 0.74, Y - 0.3, Z + 0.76], [X - 0.5, Y - 0.27, Z + 0.68], [X - 0.24, Y - 0.2, Z + 0.55]], 0.02, 6);
  },
  LEA: (e) => {
    terreno(e, '#c3a052', '#a3823e');
    const pedra = e.peca('#b3a890', { funde: 0.04, cel: 0.11, relevo: (x, y, z) => onda(x * 3, y * 3, z * 3) * 0.05 + (Math.abs(Math.sin(y * 3.6)) < 0.09 ? 0.03 : 0), pinta: ([x, y, z], n) => (Math.abs(Math.sin(y * 3.6)) < 0.12 ? '#867c69' : onda(x * 1.7, y * 1.7, z * 1.7) > 0.4 ? '#93a064' : n[1] > 0.7 ? '#cfc4a8' : undefined) });
    pedra.caixa([0, 0.5, 0], [2.5, 0.35, 1.75], 0.1).caixa([0, 0.95, -0.15], [2, 0.3, 1.4], 0.1).caixa([0, 2.9, -1.15], [1.65, 2.1, 0.35], 0.15);
    pedra.osso([-1.35, 5.1, -1.15], [-1.35, 5.45, -1.15], 0.25, 0.08).osso([1.35, 5.1, -1.15], [1.35, 5.45, -1.15], 0.25, 0.08).disco([0, 4.9, -1.15], 0.85, 0.33, 0.1, undefined, [PI / 2, 0, 0]);
    for (const k of [-1, 1]) pedra.caixa([k * 1.6, 1.65, -0.15], [0.32, 0.6, 1.2], 0.12).disco([k * 1.6, 2.28, 0.95], 0.36, 0.33, 0.1, undefined, [0, 0, PI / 2]);
    const [cor, juba] = ['#e6a83c', '#93481a'];
    const b = e.peca(cor, { funde: 0.32, cel: 0.08, pinta: ([x, y, z], n, q) => (q === cor && n[1] > 0.6 && onda(x * 3, y, z * 3) > 0.2 ? '#f3be5a' : undefined) });
    b.oval([0, 1.95, -0.25], [0.95, 0.95, 0.75]).oval([0, 2.7, -0.1], [0.85, 0.75, 0.68]).oval([0, 2.1, 0.32], [0.55, 0.75, 0.3], '#fae0a4');
    for (const k of [-1, 1]) {
      b.oval([k * 0.72, 1.6, 0.35], [0.46, 0.42, 0.75]);
      pata(b, [k * 0.85, 1.4, 1.1], 0.33);
      b.tubo([[k * 0.72, 2.85, -0.05], [k * 1.3, 2.55, 0.3], [k * 1.55, 2.72, 0.85]], [0.36, 0.28, 0.24], undefined, 6);
      pata(b, [k * 1.58, 2.72, 1.05], 0.28);
    }
    // Juba em mechas, em duas voltas.
    const j = e.peca(juba, { funde: 0.09, cel: 0.075, relevo: (x, y, z) => Math.sin(Math.atan2(y - 3.75, x) * 34 + z * 4) * 0.022, pinta: ([x, y, z]) => (Math.sin(Math.atan2(y - 3.75, x) * 17 + Math.hypot(x, y - 3.75) * 5) > 0.35 ? (Math.hypot(x, y - 3.75) < 1 ? '#c9742a' : '#74340f') : undefined) });
    j.oval([0, 3.75, 0], [1.25, 1.22, 0.58]);
    for (let q = 0; q < 2; q++) for (let i = 0; i < 16; i++) { const a = ((i + q * 0.5) / 16) * 2 * PI; const R = q ? 0.98 : 1.18; const L = (q ? 1.4 : 1.85) * (Math.sin(a) < -0.4 ? 1.18 : 1); const f = q * 0.38 + (Math.sin(a) < -0.4 ? 0.35 : 0); j.osso([Math.cos(a) * R * 0.85, 3.75 + Math.sin(a) * R * 0.85, f - 0.05], [Math.cos(a) * L, 3.72 + Math.sin(a) * L, f - 0.12], 0.32, 0.05); }
    const [Y, Z] = [3.75, 0.45];
    const f = e.peca(cor, { funde: 0.18, cel: 0.055 });
    f.oval([0, Y + 0.02, Z], [0.74, 0.74, 0.5]).osso([0, Y + 0.25, Z + 0.4], [0, Y - 0.12, Z + 0.62], 0.21, 0.19);
    for (const k of [-1, 1]) {
      f.oval([k * 0.2, Y - 0.32, Z + 0.52], [0.27, 0.22, 0.24], '#fdeccb').osso([k * 0.15, Y + 0.36, Z + 0.42], [k * 0.48, Y + 0.42, Z + 0.32], 0.12, 0.09);
      f.oval([k * 0.72, Y + 0.72, Z - 0.05], [0.25, 0.25, 0.13]).oval([k * 0.71, Y + 0.7, Z + 0.05], [0.15, 0.15, 0.09], '#8a4a22');
      olho(e, [k * 0.31, Y + 0.17, Z + 0.42], 0.145, [k * 0.08, -0.08, 1], '#b9701a', { palpebra: '#b37a22', fecha: 0.33, brava: k * 0.25, pupila: 0.84 });
    }
    f.oval([0, Y - 0.58, Z + 0.42], [0.25, 0.2, 0.22], '#fdeccb').oval([0, Y - 0.17, Z + 0.78], [0.19, 0.13, 0.1], '#5a2a20');
    f.corta((p) => p.osso([-0.27, Y - 0.49, Z + 0.72], [0.27, Y - 0.49, Z + 0.72], 0.035, 0.035).osso([0, Y - 0.28, Z + 0.82], [0, Y - 0.47, Z + 0.78], 0.025, 0.025));
    const c = e.peca('#ffcf33', { funde: 0.05, cel: 0.055, pinta: (_, n) => (n[1] > 0.5 ? '#fff0a0' : undefined) });
    c.disco([0, Y + 0.98, Z - 0.1], 0.62, 0.13, 0.05);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * PI + 0.39; c.osso([Math.cos(a) * 0.55, Y + 1, Z - 0.1 + Math.sin(a) * 0.55], [Math.cos(a) * 0.68, Y + 1.5, Z - 0.1 + Math.sin(a) * 0.68], 0.16, 0.05).oval([Math.cos(a) * 0.69, Y + 1.53, Z - 0.1 + Math.sin(a) * 0.69], 0.085, '#e23b4a'); }
    for (const x of [-2.75, 2.75]) {
      e.peca('#7a4e2d', { cel: 0.08, funde: 0.05 }).osso([x, 0.2, 0.7], [x, 2.3, 0.7], 0.12, 0.1).disco([x, 2.4, 0.7], 0.3, 0.16, 0.06, '#8d8577');
      e.peca('#ff8a1f', { cel: 0.065, funde: 0.14, semContorno: true, pinta: ([, y], n) => (n[2] > 0.72 && y < 3.1 ? '#ffe36b' : y > 3.25 ? '#ff5a1f' : undefined) }).osso([x, 2.65, 0.7], [x + 0.06, 3.55, 0.7], 0.3, 0.03).osso([x - 0.15, 2.6, 0.7], [x - 0.24, 3.15, 0.75], 0.17, 0.02).osso([x + 0.16, 2.6, 0.7], [x + 0.28, 3.05, 0.7], 0.16, 0.02);
    }
  },
  BOT: (e) => {
    terreno(e, '#7f9a4a', '#a37c4c', { alto: 0.7, corta: (p) => p.oval([0.1, 0.95, 0.2], [3, 0.6, 1.7]) });
    e.peca('#2f7fb0', { cel: 0.12, semContorno: true, relevo: (x, _, z) => Math.sin(Math.hypot(x - 1.5, (z - 0.2) * 1.3) * 6) * 0.03, pinta: ([x, , z]) => { const s = Math.sin(Math.hypot(x - 1.5, (z - 0.2) * 1.3) * 6 + onda(x * 2, 0, z * 2)); return s > 0.72 ? '#a8e0f2' : s < -0.65 ? '#22648f' : undefined; } }).oval([0.1, 0.52, 0.2], [2.95, 0.17, 1.65]);
    // Trapiche.
    const m = e.peca('#96683f', { funde: 0.02, cel: 0.085, relevo: (x, y, z) => Math.abs(onda(x * 1.2, y * 6, z * 6)) * 0.03, pinta: ([x, y, z]) => (onda(x * 1.2, y * 7, z * 7) > 0.35 ? '#7a512f' : undefined) });
    for (let i = 0; i < 6; i++) m.caixa([-2.35, 1.35, -1.35 + i * 0.45], [0.95, 0.075, 0.2], 0.035, i % 2 ? '#a87a4c' : undefined, [0, (ruido(i, 1, 1) - 0.5) * 0.1, 0]);
    for (const [x, z, h] of [[-3.1, 0.95, 1.75], [-1.6, 0.95, 1.75], [-1.6, -1.3, 1.75], [-3.1, -1.2, 3.1]] as const) m.osso([x, 0.1, z], [x, h, z], 0.14, 0.125);
    const corda = e.peca('#e6cf9c', { cel: 0.05, funde: 0.02 });
    corda.tubo([[-3.1, 1.65, 0.95], [-2.35, 1.35, 1.05], [-1.6, 1.65, 0.95]], [0.055, 0.055], undefined, 8);
    // Boto no salto. O corpo todo numa curva só, de chapéu.
    const rosa = '#ee8fac';
    const b = e.peca(rosa, { funde: 0.24, cel: 0.075, pinta: ([x, y, z], n) => (n[1] > 0.55 ? '#d96f92' : n[1] < -0.35 ? '#fde0e6' : onda(x * 3, y * 3, z * 3) > 0.5 ? '#f7adc2' : undefined) });
    b.tubo([[2.2, 0.55, 0.05], [2, 1.7, 0.1], [1.25, 2.85, 0.25], [0.15, 3.35, 0.45], [-0.75, 3, 0.7]], [0.26, 0.45, 0.72, 0.76, 0.52], undefined, 16);
    b.oval([-0.8, 3.12, 0.72], [0.56, 0.56, 0.52]).tubo([[-1.05, 2.85, 0.9], [-1.6, 2.42, 1.12], [-1.95, 2.08, 1.25]], [0.27, 0.16, 0.11], undefined, 6);
    b.corta((p) => p.tubo([[-2.1, 2.02, 1.42], [-1.6, 2.38, 1.32], [-1.1, 2.72, 1.28]], [0.03, 0.035, 0.04], undefined, 6));
    b.osso([0.75, 3.75, 0.3], [1.35, 4.3, 0.2], 0.3, 0.06).osso([1.05, 3.55, 0.28], [1.3, 4.2, 0.2], 0.24, 0.05);
    b.tubo([[-0.05, 2.75, 0.95], [0.1, 2.1, 1.45], [0.5, 1.65, 1.6]], [0.27, 0.22, 0.07], undefined, 5);
    olho(e, [-0.98, 3.12, 1.16], 0.12, [-0.3, 0, 1], '#3a2a3a', { pupila: 0.66, palpebra: '#e07f9e', fecha: 0.22 });
    const c = e.peca('#fffdf5', { cel: 0.055, funde: 0.04, pinta: ([x, y, z], _, q) => (q !== '#1c2e5a' && Math.sin(Math.atan2(z - 0.6, x + 0.62) * 24) > 0.93 ? '#e3d6b8' : undefined) });
    c.disco([-0.62, 3.72, 0.6], 0.74, 0.045, 0.04, undefined, [0.12, 0, 0.32]).disco([-0.72, 3.98, 0.6], 0.42, 0.24, 0.1, undefined, [0.12, 0, 0.32]).disco([-0.66, 3.83, 0.6], 0.445, 0.07, 0.03, '#1c2e5a', [0.12, 0, 0.32]);
    const agua = e.peca('#e9f8ff', { funde: 0.14, cel: 0.08, pinta: (_, n) => (n[1] < 0 ? '#9fd6ee' : undefined) });
    for (let i = 0; i < 11; i++) { const a = (i / 11) * 2 * PI; const h = 0.9 + ruido(i, 1, 6) * 0.9; agua.osso([2.15 + Math.cos(a) * 0.45, 0.65, 0.1 + Math.sin(a) * 0.45], [2.15 + Math.cos(a) * 0.95, 0.65 + h, 0.1 + Math.sin(a) * 0.9], 0.2, 0.05).oval([2.15 + Math.cos(a) * 1.05, 0.95 + h, 0.1 + Math.sin(a)], 0.085); }
    capim(e, ['#8fb54c', '#5f8a3a'], 20, 14, (i) => [i % 2 ? 3 - ruido(i, 1, 14) * 0.3 : -3 + ruido(i, 1, 14) * 1.2, 0.6, -1.5 + ruido(i, 2, 14) * 0.3], 1);
  },
  TAR: (e) => {
    const areia = e.peca('#ecd49a', { cel: 0.15, funde: 0.3, relevo: (x, y, z) => onda(x * 1.2, y, z * 1.2) * 0.1 + Math.sin(x * 5 + z * 9 + onda(x, 0, z) * 3) * 0.018, pinta: ([x, y, z], n) => (n[1] < 0.4 ? '#cfae6c' : z > 1.25 + onda(x, 0, 1) * 0.2 ? '#c9a868' : onda(x * 9, y, z * 9) > 0.55 ? '#dbbd7c' : undefined) });
    areia.caixa([0, 0.1, 0], [3.35, 0.35, 1.95], 0.25).oval([0.4, 0.25, -0.5], [2.6, 0.5, 1.3]);
    e.peca('#3fa8b8', { cel: 0.12, semContorno: true, funde: 0.2, pinta: ([x, y, z]) => (z < 1.62 + onda(x * 1.4, 0, 2) * 0.16 ? '#f4fdff' : onda(x * 3, 0, z * 6) > 0.4 ? '#8fdbe2' : undefined) }).caixa([0, 0.2, 2], [3.3, 0.24, 0.55], 0.15);
    // A tartaruga saindo da areia, de casco em gomos.
    const cor = '#2f8a72';
    const gomo = (x: number, y: number, z: number) => { const [a, b, q] = celulas(x * 1.25 + 0.4, y * 1.25, z * 1.25); return [b - a, a, q] as const; };
    const c = e.peca(cor, { funde: 0.1, cel: 0.085, relevo: (x, y, z) => Math.max(0, 0.16 - gomo(x, y, z)[0]) * 0.55, pinta: ([x, y, z], n, q) => { if (q !== cor) return undefined; const [b, a] = gomo(x, y, z); return b < 0.1 ? '#17513f' : a < 0.2 ? '#e8c95e' : a < 0.31 ? '#7fb85c' : n[1] > 0.75 ? '#46a888' : undefined; } });
    c.oval([0.6, 1.25, -0.25], [1.85, 1.65, 1.4]).disco([0.6, 0.95, -0.25], 1.72, 0.16, 0.14, '#d8b74c').corta((p) => p.caixa([0.6, -0.3, 0], [4, 1.05, 4], 0.1));
    const pele = '#8fbf6a';
    const pinta: Pintura = ([x, y, z], n, q) => (q !== pele ? undefined : celulas(x * 3.6, y * 3.6, z * 3.6)[0] < 0.25 ? '#4f8a48' : n[1] < -0.4 ? '#e9e6ac' : undefined);
    const b = e.peca(pele, { funde: 0.25, cel: 0.068, pinta });
    b.tubo([[-0.7, 1.05, 0.3], [-1.45, 1.4, 0.55], [-1.75, 2.05, 0.75]], [0.5, 0.42, 0.38], undefined, 7);
    b.oval([-1.85, 2.35, 0.85], [0.62, 0.52, 0.56]).oval([-2.08, 2.2, 1.18], [0.4, 0.33, 0.33]);
    b.corta((p) => p.tubo([[-2.52, 2.2, 1.15], [-2.2, 2.05, 1.53], [-1.7, 2.12, 1.45]], [0.03, 0.035, 0.03], undefined, 8));
    for (const [x, z, k] of [[-0.75, 1.05, -1], [1.85, 0.95, 1]] as const) {
      b.tubo([[x - k * 0.3, 0.85, z - 0.5], [x, 0.68, z], [x + k * 0.55, 0.52, z + 0.4]], [0.4, 0.35, 0.2], undefined, 6);
      const u = e.peca('#fbf3d6', { cel: 0.045, funde: 0.01 });
      for (const j of [-1, 0, 1]) u.osso([x + k * 0.6 + j * 0.15, 0.5, z + 0.5], [x + k * 0.66 + j * 0.19, 0.44, z + 0.68], 0.07, 0.02);
    }
    olho(e, [-2.17, 2.48, 1.24], 0.17, [-0.25, 0, 1], '#e8b53c', { pupila: 0.8, palpebra: '#6aa352', fecha: 0.3 });
    olho(e, [-2.42, 2.45, 0.83], 0.15, [-1, 0, 0.4], '#e8b53c', { pupila: 0.8, palpebra: '#6aa352', fecha: 0.3 });
    // Ninho, com um filhote saindo.
    const o = e.peca('#fffaf0', { cel: 0.06, funde: 0.02, pinta: ([x, y, z]) => (onda(x * 9, y * 9, z * 9) > 0.55 ? '#e6d6b8' : undefined) });
    for (const [x, y, z] of [[2.55, 0.6, 1], [2.9, 0.6, 0.75], [2.75, 0.62, 1.3]] as const) o.oval([x, y, z], [0.2, 0.25, 0.2]);
    const f = e.peca(pele, { cel: 0.045, funde: 0.06 });
    f.oval([-2.35, 0.62, 1.05], [0.3, 0.2, 0.25], cor).oval([-2.7, 0.65, 1.2], [0.15, 0.14, 0.14]);
    for (const k of [-1, 1]) f.osso([-2.45, 0.55, 1.05 + k * 0.15], [-2.6, 0.47, 1.05 + k * 0.38], 0.08, 0.04);
    e.peca(PRETO, { cel: 0.03, semContorno: true }).oval([-2.75, 0.7, 1.32], 0.035);
    // Coqueiro.
    const t = e.peca('#a87a4c', { cel: 0.085, funde: 0.05, relevo: (_, y) => Math.sin(y * 13) * 0.03, pinta: ([, y]) => (Math.sin(y * 13) > 0.5 ? '#7f5836' : undefined) });
    t.tubo([[2.4, 0.2, -1.2], [2.1, 2, -1.2], [2.3, 3.6, -1.1], [2.65, 4.6, -1]], [0.27, 0.19, 0.17, 0.16]);
    const p = e.peca('#4f9a42', { cel: 0.075, funde: 0.02, pinta: ([, , ], n) => (n[1] > 0.5 ? '#86c552' : undefined) });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 2 * PI + 0.3;
      const em = (d: number, lado = 0, cai = 0): V3 => [2.65 + Math.cos(a) * d - Math.sin(a) * lado, 4.75 + Math.sin(d * 2.1) * 0.35 - d * d * 0.32 - cai, -1 + Math.sin(a) * d + Math.cos(a) * lado];
      p.tubo([em(0), em(0.5), em(1), em(1.45)], [0.09, 0.1, 0.08, 0.03], undefined, 6);
      for (let q = 0; q < 5; q++) for (const k of [-1, 1]) p.osso(em(0.25 + q * 0.24), em(0.42 + q * 0.24, k * (0.36 - q * 0.04), 0.2), 0.1, 0.035);
    }
    for (const [x, z] of [[2.5, -0.8], [2.85, -0.85], [2.65, -1.2]] as const) e.peca('#7a4a2a', { cel: 0.06 }).oval([x, 4.5, z], 0.18);
  },
  BES: (e) => {
    terreno(e, '#5d6b3c', '#4a4238');
    tufosEmVolta(e, ['#8fa850', '#55703a'], 20, 15);
    // Tronco caído, de cerne à mostra e cintas de aço.
    const eixo = (y: number, z: number) => Math.hypot(y - 1.15, z + 0.25);
    e.peca('#6d4a30', { cel: 0.11, funde: 0.1, relevo: (x, y, z) => (Math.abs(x) < 2.85 ? Math.abs(onda(x * 0.7, y * 3.6, z * 3.6)) * 0.15 - 0.05 : 0), pinta: ([x, y, z], n) => (Math.abs(n[0]) > 0.75 && Math.abs(x) > 2.7 ? (Math.sin(eixo(y, z) * 26) > 0.2 ? '#e0b27a' : '#c08c56') : n[1] > 0.7 && onda(x * 1.4, 0, z * 1.4) > 0.1 ? '#7d9a48' : Math.abs(onda(x * 0.7, y * 3.6, z * 3.6)) > 0.34 ? '#4b3120' : undefined) })
      .disco([0, 1.15, -0.25], 1.05, 3.05, 0.08, undefined, [0, 0, PI / 2]).osso([1.9, 1.9, -0.5], [2.3, 2.75, -0.7], 0.3, 0.2);
    const aco = e.peca('#8fc4cc', { cel: 0.075, funde: 0.02, pinta: ([, y, z], n) => (n[1] > 0.75 || Math.sin(Math.atan2(y - 1.15, z) * 9) > 0.92 ? '#dff6f6' : n[1] < 0 ? '#5a8a94' : undefined) });
    for (const x of [-2.25, 2.35]) { aco.disco([x, 1.15, -0.25], 1.14, 0.24, 0.04, undefined, [0, 0, PI / 2]); for (let i = 0; i < 6; i++) { const a = -0.3 + i * 0.5; for (const d of [-0.14, 0.14]) aco.oval([x + d, 1.15 + Math.sin(a) * 1.15, -0.25 + Math.cos(a) * 1.15], 0.065, '#2f4a54'); } }
    // Besouro-rinoceronte de carapaça furta-cor.
    const roxo = '#4a2b78';
    const metal: Pintura = ([x, y, z], n) => (Math.abs(z - 0.12) < 0.035 && x > -0.35 && y > 2.6 ? '#120a1c' : n[1] > 0.82 ? '#7ff0e0' : n[1] > 0.6 ? '#38b6b4' : n[1] > 0.35 ? '#3b5aa8' : onda(x * 6, y * 6, z * 6) > 0.6 ? '#6a45a0' : undefined);
    const b = e.peca(roxo, { funde: 0.05, cel: 0.07, pinta: metal, relevo: (x, y, z) => (x > -0.35 ? Math.max(0, 0.05 - Math.abs(z - 0.12)) * 0.9 + Math.sin(Math.atan2(y - 2.4, z - 0.12) * 16) * 0.012 : 0) });
    b.oval([0.65, 2.75, 0.12], [1.45, 1.05, 1.02]).oval([-0.75, 2.72, 0.15], [0.62, 0.82, 0.85]);
    const h = e.peca('#2c1a48', { funde: 0.16, cel: 0.06, pinta: (_, n) => (n[1] > 0.6 ? '#5a7fc0' : undefined) });
    h.oval([-1.45, 2.5, 0.3], [0.48, 0.42, 0.45]).tubo([[-1.7, 2.65, 0.35], [-2.45, 2.95, 0.45], [-2.8, 3.7, 0.45], [-2.6, 4.35, 0.42]], [0.24, 0.2, 0.15, 0.05], undefined, 10).osso([-2.78, 3.6, 0.45], [-3.15, 4.05, 0.45], 0.12, 0.03);
    h.tubo([[-0.85, 3.4, 0.15], [-1.25, 3.95, 0.2], [-1.75, 4.1, 0.25]], [0.24, 0.16, 0.04], undefined, 6);
    olho(e, [-1.65, 2.6, 0.68], 0.15, [-0.3, 0.1, 1], '#4fd1c5', { pupila: 0.8, palpebra: '#2c1a48', fecha: 0.25, brava: 0.25 });
    const p = e.peca('#22133a', { funde: 0.04, cel: 0.055, pinta: (_, n) => (n[1] > 0.7 ? '#5a4a90' : undefined) });
    for (const [x, d] of [[-0.9, -0.55], [0.2, -0.1], [1.2, 0.5]] as const) { p.tubo([[x, 2.3, 0.75], [x + d * 0.5, 2.75, 1.35], [x + d, 1.75, 1.3]], [0.17, 0.14, 0.09], undefined, 7).osso([x + d, 1.75, 1.3], [x + d * 1.35, 1.55, 1.25], 0.08, 0.03); for (const j of [0.35, 0.6, 0.85]) p.osso([x + d * (0.5 + j / 2), 2.75 - j, 1.33], [x + d * (0.5 + j / 2) - 0.12, 2.72 - j, 1.47], 0.05, 0.01); }
    for (const [x, y, z] of [[2.9, 0.75, 1], [2.65, 0.6, 1.25]] as const) e.peca('#e2503c', { cel: 0.055, funde: 0.02, pinta: ([a, c, d], n) => (n[1] > 0 && celulas(a * 6, c * 6, d * 6)[0] < 0.27 ? '#fff6e6' : undefined) }).oval([x, y, z], [0.3, 0.19, 0.3]).corta((q) => q.caixa([x, y - 0.27, z], [0.5, 0.2, 0.5], 0.02)).osso([x, y - 0.45, z], [x, y - 0.05, z], 0.1, 0.08, '#f5e6c8');
  },
  GAT: (e) => {
    terreno(e, '#76706f', '#5c5759', { relevo: 0.07 });
    // Muro de tijolo gasto.
    const junta = (x: number, y: number): number => { const f = Math.floor(y / 0.36); const u = x / 0.86 + (f % 2 ? 0.5 : 0); return Math.min(Math.abs(y / 0.36 - Math.round(y / 0.36)) * 0.36, Math.abs(u - Math.round(u)) * 0.86); };
    e.peca('#a4513d', {
      cel: 0.07, funde: 0,
      relevo: (x, y, z) => (y < 3.2 ? (junta(x, y) < 0.045 ? 0.06 : 0) : 0) + onda(x * 4, y * 4, z * 4) * 0.02,
      pinta: ([x, y]) => { if (y > 3.18) return undefined; if (junta(x, y) < 0.05) return '#cbb8a4'; const f = Math.floor(y / 0.36); const q = ruido(Math.floor(x / 0.86 + (f % 2 ? 0.5 : 0)) + 20, f, 4); return q < 0.25 ? '#86402f' : q > 0.8 ? '#c26a4e' : undefined; },
    }).caixa([-0.1, 1.7, -0.75], [2.85, 1.55, 0.36], 0.05).caixa([-0.1, 3.32, -0.75], [3, 0.13, 0.5], 0.06, '#c9b8a6');
    const lata = e.peca('#8fa3a8', { cel: 0.07, funde: 0.02, relevo: (x, _, z) => Math.sin(Math.atan2(x + 2, z - 0.7) * 20) * 0.022, pinta: ([x, y, z], n) => (Math.sin(Math.atan2(x + 2, z - 0.7) * 20) > 0.6 ? '#6b7f86' : onda(x * 3, y * 3, z * 3) > 0.45 ? '#a8764e' : n[1] > 0.8 ? '#c3d2d4' : undefined) });
    lata.osso([-2, 0.75, 0.7], [-2, 1.35, 0.7], 0.6, 0.67).disco([-2, 1.95, 0.7], 0.75, 0.07, 0.04).corta((p) => p.disco([-2, 2, 0.7], 0.6, 0.5, 0.02));
    lata.disco([-1.05, 0.95, 1.1], 0.72, 0.06, 0.04, undefined, [0, 0, 1.15]).disco([-0.98, 0.98, 1.1], 0.18, 0.12, 0.05, undefined, [0, 0, 1.15]);
    e.peca('#fff', { cel: 0.05, funde: 0.02 }).osso([-2.25, 2, 0.85], [-1.75, 2.55, 1], 0.055, 0.05).oval([-1.68, 2.65, 1.02], [0.2, 0.18, 0.1]).osso([-2.2, 2.25, 0.9], [-1.95, 2.05, 0.95], 0.04, 0.03).osso([-2.05, 2.42, 0.95], [-1.8, 2.22, 1], 0.04, 0.03);
    // O gato, sentado no muro.
    const preto = '#2a2438';
    const b = e.peca(preto, { funde: 0.3, cel: 0.07, pinta: ([x, y, z], n) => (n[1] > 0.55 && onda(x * 5, y * 2, z * 5) > -0.1 ? '#4c4465' : undefined) });
    b.oval([0.9, 3.95, -0.7], [0.72, 0.62, 0.52]).oval([0.35, 4.2, -0.62], [0.55, 0.72, 0.46]);
    for (const k of [-1, 1]) { b.osso([0.2 + k * 0.17, 4.1, -0.4], [0.12 + k * 0.17, 3.6, -0.32], 0.2, 0.14); b.oval([0.12 + k * 0.17, 3.53, -0.24], [0.16, 0.11, 0.2]); }
    b.oval([1.05, 3.62, -0.35], [0.4, 0.2, 0.25]);
    b.tubo([[1.5, 3.75, -0.7], [2.05, 3.65, -0.35], [2.15, 2.9, -0.15], [1.9, 2.25, -0.12], [2.2, 1.8, -0.1], [2.55, 2, -0.1]], [0.17, 0.15, 0.14, 0.13, 0.12, 0.08], undefined, 14);
    const [X, Y, Z] = [0.15, 4.88, -0.35];
    const f = e.peca(preto, { funde: 0.14, cel: 0.05, pinta: (_, n) => (n[1] > 0.75 ? '#4c4465' : undefined) });
    f.oval([X, Y, Z], [0.62, 0.52, 0.5]);
    for (const k of [-1, 1]) {
      f.osso([X + k * 0.36, Y + 0.32, Z - 0.02], [X + k * 0.52, Y + 0.82, Z - 0.05], 0.22, 0.03).osso([X + k * 0.37, Y + 0.38, Z + 0.12], [X + k * 0.48, Y + 0.66, Z + 0.06], 0.12, 0.02, '#c98aa8');
      f.oval([X + k * 0.13, Y - 0.19, Z + 0.44], [0.17, 0.12, 0.12], '#433b5a');
      olho(e, [X + k * 0.25, Y + 0.05, Z + 0.4], 0.17, [k * 0.08, -0.05, 1], '#a8ee5a', { fenda: true, palpebra: preto, fecha: 0.16, brava: k * 0.28, branco: '#c8f58a' });
      for (const j of [0, 1]) e.fio('#e8e4f0', [[X + k * 0.2, Y - 0.17 - j * 0.05, Z + 0.52], [X + k * 0.55, Y - 0.13 - j * 0.12, Z + 0.55], [X + k * 0.85, Y - 0.15 - j * 0.2, Z + 0.42]], 0.013, 5, 0.3);
    }
    f.oval([X, Y - 0.09, Z + 0.54], [0.075, 0.05, 0.05], '#f0a0b8');
    e.peca('#4fae46', { cel: 0.045 }).tubo([[X - 0.4, Y - 0.45, Z + 0.1], [X, Y - 0.57, Z + 0.35], [X + 0.4, Y - 0.45, Z + 0.1]], [0.065, 0.065], undefined, 7).oval([X, Y - 0.66, Z + 0.4], 0.11, '#ffcf33');
    // Poste.
    const m = e.peca('#3f4350', { cel: 0.07, funde: 0.08 });
    m.osso([2.85, 0.2, 0.2], [2.85, 4.6, 0.2], 0.12, 0.09).disco([2.85, 0.4, 0.2], 0.28, 0.2, 0.08).tubo([[2.85, 4.5, 0.2], [2.8, 5, 0.25], [2.45, 5.15, 0.35], [2.2, 4.95, 0.4]], [0.08, 0.07, 0.07], undefined, 8).disco([2.2, 4.88, 0.4], 0.33, 0.07, 0.05);
    e.peca('#fff0a8', { cel: 0.06, semContorno: true }).oval([2.2, 4.75, 0.4], [0.24, 0.24, 0.24]);
  },
  RAT: (e) => {
    terreno(e, '#8b7a63', '#6f614f', { relevo: 0.07 });
    // Cunha de queijo: um bloco cortado na diagonal, com furos de verdade.
    const furos = [[1.9, 2.6, 0.95, 0.5], [0.6, 1.5, 1.05, 0.55], [2.3, 1.15, 1, 0.42], [-0.75, 1.15, 1.05, 0.34], [1.4, 0.75, 1.05, 0.22], [1.15, 2.25, 1.02, 0.22], [2.75, 1.95, 1, 0.24], [-1.7, 0.75, 1.05, 0.24], [0.9, 3, 0.3, 0.42], [2.3, 3.75, -0.35, 0.4], [-0.4, 2.25, -0.4, 0.33]] as const;
    e.peca('#ffcd3a', { cel: 0.085, funde: 0, pinta: ([x, y, z], n) => (furos.some(([a, b, c, r]) => Math.hypot(x - a, y - b, z - c) < r + 0.03) ? '#d98f1a' : n[0] < -0.2 && n[1] > 0.5 ? '#ffe58a' : n[1] < -0.3 || onda(x * 2.5, y * 2.5, z * 2.5) > 0.55 ? '#f2b626' : undefined) })
      .caixa([0.3, 2.1, -0.3], [2.75, 1.95, 1.3], 0.12)
      .corta((p) => { p.caixa([-1.35, 4.15, -0.3], [4.2, 1.42, 3], 0.02, undefined, [0, 0, 0.56]); for (const [x, y, z, r] of furos) p.oval([x, y, z], r); });
    // Ratos: um grande no alto, outro na toca do queijo e um fugindo com um pedaço.
    const rato = (x: number, y: number, z: number, t: number, cor: string, corpo: boolean, k: number) => {
      const P = (u: number, v: number, w: number): V3 => [x + u * t * k, y + v * t, z + w * t];
      const b = e.peca(cor, { funde: 0.2 * t, cel: 0.065 * t, pinta: ([a, c, d], n, q) => (q === cor && (n[1] > 0.6 ? onda(a * 6, c * 3, d * 6) > 0 : onda(a * 8, c * 3, d * 8) > 0.5) ? '#c4c7cc' : undefined) });
      if (corpo) {
        b.oval(P(0, 0.1, 0), [0.62 * t, 0.68 * t, 0.56 * t]).oval(P(0.05, 0.08, 0.32), [0.4 * t, 0.5 * t, 0.3 * t], '#f3eee6');
        for (const s of [-1, 1]) { b.tubo([P(s * 0.45, 0.45, 0.15), P(s * 0.55, 0.12, 0.45), P(s * 0.2, 0.2, 0.68)], [0.15 * t, 0.12 * t, 0.1 * t], undefined, 5); b.oval(P(s * 0.38, -0.5, 0.45), [0.2 * t, 0.12 * t, 0.33 * t], '#f5a3b4'); }
        e.peca('#f28aa0', { cel: 0.05 * t, funde: 0.03 }).tubo([P(-0.4, -0.35, -0.3), P(-1.1, -0.45, -0.1), P(-1.5, -0.1, 0.2), P(-1.35, 0.45, 0.3), P(-1.7, 0.7, 0.3)], [0.12 * t, 0.1 * t, 0.085 * t, 0.07 * t, 0.03 * t], undefined, 14);
      }
      b.oval(P(0.05, 1, 0.12), [0.54 * t, 0.46 * t, 0.48 * t]).osso(P(0.08, 0.92, 0.45), P(0.14, 0.82, 0.85), 0.3 * t, 0.13 * t);
      e.peca('#f0708c', { cel: 0.045 * t }).oval(P(0.15, 0.85, 0.99), 0.11 * t);
      e.peca('#fffdf0', { cel: 0.04 * t, funde: 0 }).caixa(P(0.1, 0.62, 0.8), [0.045 * t, 0.09 * t, 0.03 * t], 0.01).caixa(P(0.2, 0.62, 0.8), [0.045 * t, 0.09 * t, 0.03 * t], 0.01);
      for (const s of [-1, 1]) {
        const o = e.peca(cor, { funde: 0.05, cel: 0.055 * t });
        o.oval(P(0.02 + s * 0.52, 1.5, -0.02), [0.4 * t, 0.42 * t, 0.11 * t]).oval(P(0.02 + s * 0.52, 1.49, 0.07), [0.28 * t, 0.3 * t, 0.07 * t], '#f8a8b8');
        olho(e, P(0.06 + s * 0.22, 1.1, 0.52), 0.13 * t, [0.1 * k, 0, 1], '#2a1c1c', { pupila: 0.6 });
        for (const j of [0, 1]) e.fio('#f8f6f2', [P(0.12 + s * 0.12, 0.8 - j * 0.05, 0.82), P(0.12 + s * 0.5, 0.86 - j * 0.12, 0.85), P(0.12 + s * 0.8, 0.8 - j * 0.2, 0.7)], 0.013 * t, 5, 0.3);
      }
      return P;
    };
    rato(-0.55, 3.15, -0.15, 1.12, '#a3a7ad', true, 1);
    rato(0.6, 0.72, 0.55, 0.62, '#8b8f97', false, 1);
    rato(-2.35, 0.8, 0.95, 0.72, '#b7a28c', true, 1);
    e.peca('#ffcd3a', { cel: 0.055, pinta: (_, n) => (n[1] > 0.6 ? '#ffe58a' : undefined) }).caixa([-2.3, 1, 1.6], [0.3, 0.17, 0.16], 0.05, undefined, [0, 0.3, 0.2]).corta((p) => p.oval([-2.4, 1.05, 1.78], 0.1).oval([-2.15, 0.95, 1.75], 0.075));
  },
  ESC: (e) => {
    const areia = e.peca('#e6b566', { cel: 0.14, funde: 0.5, relevo: (x, y, z) => Math.sin(x * 3.2 + z * 5.5 + onda(x, 0, z) * 2.4) * 0.035, pinta: ([x, y, z], n) => (n[1] < 0.35 ? '#bd8640' : Math.sin(x * 3.2 + z * 5.5 + onda(x, 0, z) * 2.4) > 0.45 ? '#f3cd86' : undefined) });
    areia.caixa([0, 0.1, 0], [3.35, 0.35, 1.95], 0.3).oval([-2, 0.3, -1], [1.7, 1, 0.9]).oval([2.1, 0.3, -1], [1.5, 0.8, 0.9]);
    const verde = '#4f9150';
    const cacto = (x: number, z: number, h: number, r: number) => {
      const c = e.peca(verde, { funde: 0.12, cel: 0.075, relevo: (a, _, b) => Math.sin(Math.atan2(a - x, b - z) * 11) * 0.03, pinta: ([a, y, b], n) => (Math.sin(Math.atan2(a - x, b - z) * 11) > 0.55 ? '#32683c' : n[1] > 0.6 ? '#86c26a' : Math.sin(Math.atan2(a - x, b - z) * 11) < -0.9 && Math.sin(y * 16) > 0.5 ? '#f6f0d0' : undefined) });
      c.osso([x, 0.3, z], [x, h, z], r, r * 0.92);
      for (const [k, y] of [[-1, h * 0.42], [1, h * 0.55]] as const) c.tubo([[x, y, z], [x + k * r * 2.1, y + 0.05, z + 0.05], [x + k * r * 2.25, y + 0.95, z + 0.05]], [r * 0.6, r * 0.62, r * 0.58], undefined, 7);
      const f = e.peca('#f2557a', { funde: 0.02, cel: 0.045 });
      for (let i = 0; i < 6; i++) f.oval([x + Math.cos(i * 1.05) * 0.12, h + r + 0.05, z + Math.sin(i * 1.05) * 0.12], [0.13, 0.055, 0.075], undefined, [0, -i * 1.05, 0.5]);
      f.oval([x, h + r + 0.07, z], 0.07, '#ffd23f');
    };
    cacto(-2.55, -0.9, 3.4, 0.33);
    cacto(2.75, -1, 2.7, 0.3);
    pedras(e, '#b0926a', [[2.8, 0.5, 1, 0.3], [2.45, 0.45, 1.35, 0.2], [-2.95, 0.5, 0.6, 0.3]]);
    // Escorpião, de casca em anéis e pinças abertas.
    const cor = '#b5601f';
    const anel: Pintura = ([x, y, z], n) => (Math.sin((x + 0.1) * 11) > 0.82 ? '#6b3310' : n[1] > 0.6 ? '#e0893a' : onda(x * 6, y * 6, z * 6) > 0.55 ? '#96490f' : undefined);
    const b = e.peca(cor, { funde: 0.12, cel: 0.065, pinta: anel, relevo: (x) => (Math.sin((x + 0.1) * 11) > 0.75 ? 0.035 : 0) });
    b.oval([0.55, 1.25, 0.35], [1.2, 0.5, 0.72]).oval([-0.6, 1.25, 0.5], [0.72, 0.46, 0.66]);
    const r = e.peca(cor, { funde: 0.05, cel: 0.06, pinta: (_, n) => (n[1] > 0.55 ? '#e0893a' : undefined) });
    const rabo = new THREE.CatmullRomCurve3([[1.5, 1.35, 0.25], [2.2, 1.85, 0.1], [2.45, 2.9, 0], [2, 3.95, 0.05], [1.05, 4.45, 0.25], [0.2, 4.25, 0.5]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    for (let i = 0; i < 7; i++) { const [p, q] = [rabo.getPointAt(i / 7), rabo.getPointAt((i + 0.8) / 7)]; r.osso([p.x, p.y, p.z], [q.x, q.y, q.z], 0.35 - i * 0.014, 0.41 - i * 0.02, i % 2 ? '#c97428' : cor); }
    r.oval([0.02, 4.12, 0.58], [0.42, 0.36, 0.34], '#8a3f12');
    e.peca('#2b1a14', { funde: 0.05, cel: 0.045 }).tubo([[-0.25, 4.02, 0.65], [-0.62, 3.75, 0.75], [-0.68, 3.3, 0.8]], [0.19, 0.12, 0.012], undefined, 7);
    for (const [k, z, x, d] of [[1, 1.35, -1.95, -0.75], [-1, -0.1, -2.1, 0.35]] as const) {
      r.tubo([[-0.95, 1.2, 0.5 + k * 0.35], [-1.35, 1.5 + d * 0.5, 0.5 + k * 0.75], [x + 0.2, 1.75 + d, z]], [0.2, 0.19, 0.17], undefined, 7);
      const g = e.peca('#c97428', { funde: 0.1, cel: 0.055, pinta: ([a], n) => (a < x - 0.55 ? '#5a2a10' : n[1] > 0.6 ? '#eda050' : undefined) });
      g.oval([x - 0.1, 1.95 + d, z], [0.44, 0.4, 0.3]).tubo([[x - 0.3, 2.15 + d, z], [x - 0.7, 2.45 + d, z + 0.05], [x - 1.05, 2.25 + d, z + 0.08]], [0.24, 0.17, 0.03], undefined, 6).tubo([[x - 0.35, 1.8 + d, z], [x - 0.75, 1.72 + d, z + 0.05], [x - 1.02, 1.98 + d, z + 0.08]], [0.18, 0.13, 0.03], undefined, 6);
    }
    const p = e.peca('#96490f', { funde: 0.04, cel: 0.055 });
    for (let i = 0; i < 4; i++) { const x = -0.5 + i * 0.52; const d = (i - 1.5) * 0.28; p.tubo([[x, 1.2, 0.85], [x + d * 0.5, 1.6, 1.3], [x + d, 0.9, 1.6], [x + d * 1.3, 0.42, 1.72]], [0.15, 0.13, 0.09, 0.03], undefined, 9); }
    for (const z of [0.72, 1.02]) olho(e, [-0.92, 1.72, z - 0.1], 0.18, [-0.5, 0, 1], '#ffcf33', { pupila: 0.76, palpebra: '#96490f', fecha: 0.33, brava: 0.3 });
  },
  ARN: (e) => {
    terreno(e, '#4f5a3c', '#3f3a3a');
    tufosEmVolta(e, ['#7a8f4a', '#4c5f38'], 18, 17);
    const m = e.peca('#5f4330', { funde: 0.3, cel: 0.12, relevo: casca, pinta: nervura('#7d5c42', '#3e2a1e') });
    for (const k of [-1, 1]) {
      m.tubo([[k * 2.95, 0, -0.6], [k * 2.75, 1.8, -0.55], [k * 3, 3.6, -0.6], [k * 2.5, 5.1, -0.5]], [0.62, 0.4, 0.35, 0.18]);
      m.tubo([[k * 2.75, 4.5, -0.55], [k * 1.8, 5.2, -0.5], [k * 0.9, 5.35, -0.5]], [0.2, 0.14, 0.06], undefined, 6).osso([k * 2.95, 3.4, -0.6], [k * 3.25, 4.4, -0.4], 0.18, 0.06).osso([k * 2.85, 0.6, -0.5], [k * 2.2, 0.15, 0.3], 0.32, 0.12);
    }
    const [cy, z] = [2.75, -0.35];
    const R = (a: number, q: number): V3 => [Math.cos(a) * 2.75 * q, cy + Math.sin(a) * 2.45 * q, z - (1 - q) * 0.25];
    const raios = Array.from({ length: 14 }, (_, i) => (i / 7) * PI + 0.1);
    for (const a of raios) e.fio('#f4f7fa', [R(a, 0.05), R(a, 0.55), R(a, 1)], 0.022, 4);
    for (const q of [0.24, 0.4, 0.56, 0.72, 0.88]) raios.forEach((a, i) => { const b = raios[(i + 1) % 14]! + (i === 13 ? 2 * PI : 0); const c = R((a + b) / 2, q * 0.9); e.fio('#ffffff', [R(a, q), c, R(b, q)], 0.019, 4); });
    // A aranha, peluda, de patas em gomos.
    const [vermelho, preto] = ['#c0262f', '#2a2226'];
    const b = e.peca(vermelho, { cel: 0.07, funde: 0.12, relevo: (x, y, w) => onda(x * 9, y * 5, w * 9) * 0.035, pinta: ([x, y], n) => { const [u, v] = [Math.abs(x), y - 2.05]; if (n[2] > 0.1 && (u < 0.36 - Math.abs(Math.abs(v) - 0.27) * 1.15 || (u < 0.07 && Math.abs(v) < 0.3))) return '#2a1416'; return n[1] > 0.6 ? '#e5574f' : undefined; } });
    b.oval([0, 2.05, 0.35], [1, 1.12, 0.85]);
    const h = e.peca(preto, { funde: 0.16, cel: 0.06, relevo: (x, y, w) => onda(x * 9, y * 9, w * 9) * 0.025, pinta: (_, n) => (n[1] > 0.6 ? '#4d4148' : undefined) });
    h.oval([0, 3.35, 0.45], [0.72, 0.6, 0.6]);
    for (const k of [-1, 1]) {
      h.osso([k * 0.2, 3, 0.9], [k * 0.22, 2.78, 1.12], 0.17, 0.1);
      e.peca('#f3ead8', { cel: 0.045 }).tubo([[k * 0.22, 2.76, 1.14], [k * 0.2, 2.6, 1.2], [k * 0.1, 2.48, 1.18]], [0.09, 0.065, 0.012], undefined, 4);
      olho(e, [k * 0.25, 3.45, 0.92], 0.21, [k * 0.05, -0.1, 1], '#e8333c', { pupila: 0.82, palpebra: preto, fecha: 0.2, brava: k * 0.32 });
      olho(e, [k * 0.55, 3.55, 0.75], 0.115, [k * 0.5, 0, 1], '#e8333c', { pupila: 0.76 });
      olho(e, [k * 0.17, 3.78, 0.8], 0.09, [k * 0.1, 0.3, 1], '#e8333c', { pupila: 0.74 });
      const p = e.peca(preto, { funde: 0.05, cel: 0.062, pinta: ([x, y, w], n) => (Math.sin(Math.hypot(x, y - 3.1, w) * 9) > 0.72 ? '#c0262f' : n[1] > 0.7 ? '#4d4148' : undefined) });
      for (const [jx, jy, fx, fy] of [[1.25, 4.6, 1.75, 5], [1.65, 3.85, 2.45, 3.75], [1.6, 2.7, 2.35, 1.85], [1.2, 1.75, 1.6, 0.65]] as const) p.osso([k * 0.45, 3.25, 0.35], [k * jx * 0.62, (3.25 + jy) / 2 + 0.12, 0.75], 0.19, 0.16).osso([k * jx * 0.62, (3.25 + jy) / 2 + 0.12, 0.75], [k * jx, jy, 0.7], 0.17, 0.13).osso([k * jx, jy, 0.7], [k * fx, fy, -0.2], 0.135, 0.04);
    }
  },
  ONC: (e) => {
    terreno(e, '#6f8a3d', '#5a6f30');
    // Pedreira em lajes, com a toca embaixo.
    e.peca('#a39b88', {
      funde: 0.12,
      cel: 0.13,
      relevo: (x, y, z) => (celulas(x * 0.8, y * 1.5, z * 0.8)[0] - 0.45) * 0.3 + onda(x * 3, y * 3, z * 3) * 0.04,
      pinta: ([x, y, z], n) => (n[1] > 0.75 && onda(x * 1.5, 1, z * 1.5) > 0.25 ? '#7f9348' : n[1] > 0.6 ? '#c2baa3' : undefined),
    })
      .caixa([-1.3, 0.8, -0.1], [1.5, 0.75, 1.3], 0.35, undefined, [0, 0.3, 0.08])
      .caixa([1.5, 0.95, -0.2], [1.5, 0.95, 1.3], 0.35, '#968d7b', [0, -0.25, -0.06])
      .caixa([0.1, 1.75, -0.35], [1.9, 0.5, 1.1], 0.3, undefined, [0, 0.05, 0.03])
      .corta((p) => p.oval([1.5, 0.55, 1.25], [0.62, 0.62, 0.7]));
    for (const x of [1.32, 1.7]) e.peca('#ffd23f', { cel: 0.03, semContorno: true }).oval([x, 0.68, 0.95], [0.09, 0.06, 0.06]);
    tufosEmVolta(e, ['#8db04a', '#5f8238'], 22);
    // A onça, deitada na laje com as patas para fora e a cabeça para o campo.
    const rosetas: Pintura = ([x, y, z], n, cor) => {
      if (cor !== '#f2a81d') return undefined;
      if (n[1] < -0.45) return '#fbe9c0';
      const [a, , q] = celulas(x * 2.5, y * 2.5, z * 2.5);
      return a < 0.17 ? '#c9780f' : a < 0.34 ? (q > 0.12 ? '#3a2012' : undefined) : undefined;
    };
    const o = '#f2a81d';
    const c = e.peca(o, { funde: 0.34, cel: 0.075, pinta: rosetas });
    c.oval([1.15, 2.85, -0.35], [0.95, 0.72, 0.7]);
    c.oval([0.2, 2.82, -0.3], [1, 0.6, 0.6]);
    c.oval([-0.65, 3, -0.15], [0.75, 0.72, 0.68]);
    c.oval([1.45, 2.65, 0.25], [0.62, 0.52, 0.4]);
    c.osso([-0.85, 3.2, 0], [-1.2, 3.65, 0.35], 0.5, 0.42);
    c.osso([-1.15, 2.7, 0.2], [-1.3, 2.35, 0.75], 0.3, 0.21);
    c.osso([-0.4, 2.65, 0.25], [-0.42, 2.35, 0.8], 0.3, 0.21);
    pata(c, [-1.32, 2.28, 0.98], 0.26);
    pata(c, [-0.42, 2.28, 1.02], 0.26);
    pata(c, [1.25, 2.32, 0.72], 0.26);
    c.tubo([[1.9, 2.9, -0.5], [2.6, 2.7, -0.3], [2.85, 2.1, 0.2], [2.6, 1.6, 0.6], [2.85, 1.35, 0.95]], [0.2, 0.17, 0.16, 0.16, 0.15]);
    c.oval([2.88, 1.33, 0.98], 0.18, '#3a2012');
    // Cabeça larga: testa, bochechas, focinho e queixo.
    const [X, Y, Z] = [-1.35, 3.85, 0.55];
    const f = e.peca(o, { funde: 0.2, cel: 0.055, pinta: (p, n, cor) => (cor === o && p[1] > Y + 0.18 ? (celulas(p[0] * 5, p[1] * 5, p[2] * 5)[0] < 0.27 ? '#3a2012' : undefined) : undefined) });
    f.oval([X, Y + 0.08, Z], [0.72, 0.62, 0.6]);
    for (const k of [-1, 1]) {
      f.oval([X + k * 0.36, Y - 0.16, Z + 0.22], [0.36, 0.32, 0.36]);
      f.oval([X + k * 0.17, Y - 0.24, Z + 0.68], [0.23, 0.19, 0.2], '#fdf0d2');
      f.osso([X + k * 0.2, Y + 0.24, Z + 0.52], [X + k * 0.46, Y + 0.34, Z + 0.4], 0.1, 0.09);
      f.oval([X + k * 0.52, Y + 0.6, Z - 0.05], [0.23, 0.27, 0.15], '#3a2012', [0, 0, -k * 0.4]);
      f.oval([X + k * 0.51, Y + 0.57, Z + 0.07], [0.13, 0.16, 0.1], '#f7cf9a', [0, 0, -k * 0.4]);
      olho(e, [X + k * 0.29, Y + 0.12, Z + 0.52], 0.15, [k * 0.1, -0.1, 1], '#9ccc3c', { palpebra: '#3a2012', fecha: 0.32, brava: k * 0.35, pupila: 0.88 });
      for (const j of [0, 1, 2]) e.fio('#fffaf0', [[X + k * 0.3, Y - 0.22 - j * 0.05, Z + 0.78], [X + k * 0.65, Y - 0.17 - j * 0.12, Z + 0.85], [X + k * 0.95, Y - 0.2 - j * 0.17, Z + 0.72]], 0.013, 5, 0.3);
    }
    f.osso([X, Y + 0.12, Z + 0.5], [X, Y - 0.08, Z + 0.78], 0.17, 0.14);
    f.oval([X, Y - 0.45, Z + 0.55], [0.26, 0.15, 0.24], '#fdf0d2');
    f.oval([X, Y - 0.09, Z + 0.87], [0.15, 0.1, 0.08], '#5b2a2a');
    f.corta((p) => p.osso([X - 0.24, Y - 0.37, Z + 0.8], [X + 0.24, Y - 0.37, Z + 0.8], 0.035, 0.035));
  },
  JAC: (e) => {
    const beira = '#8a6a42';
    terreno(e, '#6d8f3f', beira, { alto: 0.7, corta: (p) => p.oval([0, 0.9, 0.15], [2.9, 0.55, 1.6]) });
    const agua = e.peca('#2f8a86', { cel: 0.12, semContorno: true, relevo: (x, _, z) => Math.sin(Math.hypot((x - 0.4) * 1, (z - 0.2) * 1.6) * 7) * 0.02, pinta: ([x, , z]) => { const s = Math.sin(Math.hypot(x - 0.4, (z - 0.2) * 1.6) * 7 + onda(x * 2, 0, z * 2) * 1.4); return s > 0.82 ? '#9fe0d0' : s < -0.6 ? '#22706f' : undefined; } });
    agua.disco([0, 0.55, 0.15], 2.85, 0.12, 0.03).corta((p) => p.caixa([0, 0.5, 2.7], [4, 1, 1], 0.1)).corta((p) => p.caixa([0, 0.5, -2.5], [4, 1, 1], 0.1));
    const v = '#3f9c56';
    const couro: Pintura = ([x, y, z], n, cor) => (cor !== v ? undefined : n[1] < -0.25 ? '#dfe3a0' : celulas(x * 4, y * 4, z * 4)[1] - celulas(x * 4, y * 4, z * 4)[0] < 0.1 ? '#2c7541' : n[1] > 0.7 ? '#58b566' : undefined);
    const b = e.peca(v, { funde: 0.3, cel: 0.075, pinta: couro, relevo: (x, y, z) => (celulas(x * 4, y * 4, z * 4)[0] - 0.4) * 0.05 });
    b.tubo([[-0.3, 1.25, 0.25], [0.7, 1.05, 0], [1.7, 0.75, -0.2], [2.5, 0.6, 0.2], [2.6, 0.55, 0.9], [2.1, 0.5, 1.25]], [0.62, 0.75, 0.6, 0.38, 0.24, 0.08], undefined, 18);
    b.osso([-0.3, 1.35, 0.25], [-0.95, 1.65, 0.45], 0.6, 0.52);
    for (const [x, z] of [[0, 0.95], [1.3, 0.72]] as const) {
      b.osso([x, 0.95, z - 0.35], [x - 0.15, 0.95, z + 0.12], 0.26, 0.17);
      b.osso([x - 0.15, 0.95, z + 0.12], [x - 0.3, 0.65, z + 0.3], 0.16, 0.13);
    }
    // Serrilha das costas.
    const s = e.peca('#2c7541', { funde: 0.04, cel: 0.055 });
    for (let i = 0; i < 9; i++) for (const k of [-1, 1]) {
      const x = -0.35 + i * 0.27;
      const y = 1.86 - Math.max(0, x + 0.1) * 0.36 - (x > 1.3 ? (x - 1.3) * 0.3 : 0);
      s.osso([x, y - 0.1, 0.18 - x * 0.17 + k * 0.17], [x + 0.06, y + 0.17, 0.18 - x * 0.17 + k * 0.2], 0.12, 0.025);
    }
    // Queixada aberta para a esquerda e para a frente.
    const g: V3 = [0, 0.42, 0];
    const [hx, hz] = [-0.95, 0.5];
    const para = (d: number, y: number, l = 0): V3 => [hx - d * Math.cos(g[1]) + l * Math.sin(g[1]), y, hz + d * Math.sin(g[1]) + l * Math.cos(g[1])];
    const boca = e.peca(v, { funde: 0.16, cel: 0.06, pinta: couro });
    for (const l of [-0.27, 0.27]) {
      boca.osso(para(0, 1.9, l), para(1.85, 2.55, l * 0.72), 0.27, 0.19);
      boca.osso(para(-0.1, 1.42, l), para(1.75, 1.12, l * 0.72), 0.24, 0.15);
      boca.oval(para(1.85, 2.7, l * 0.55), [0.16, 0.13, 0.15]);
    }
    boca.oval(para(1.86, 2.58), [0.27, 0.17, 0.3]).oval(para(0.05, 1.95), [0.5, 0.42, 0.5]);
    const carne = e.peca('#e2707a', { funde: 0.1, cel: 0.07, semContorno: true });
    carne.osso(para(0, 1.6), para(1.55, 1.24), 0.22, 0.17).osso(para(0, 1.75), para(1.65, 2.38), 0.2, 0.14, '#b94a58');
    const dentes = e.peca('#fffdf0', { funde: 0, cel: 0.035 });
    for (let i = 0; i < 7; i++) for (const l of [-1, 1]) {
      const d = 0.55 + i * 0.2;
      const w = l * (0.36 - i * 0.016);
      const h = i % 2 ? 0.2 : 0.29;
      dentes.osso(para(d, 1.8 + d * 0.35, w), para(d, 1.8 + d * 0.35 - h, w), 0.07, 0.012);
      dentes.osso(para(d, 1.52 - d * 0.16, w), para(d, 1.52 - d * 0.16 + h * 0.85, w), 0.065, 0.012);
    }
    for (const l of [-0.3, 0.3]) {
      const c = para(0, 2.38, l);
      e.peca(v, { funde: 0.15, cel: 0.06, pinta: couro }).oval([c[0] + 0.05, c[1] - 0.04, c[2] - 0.08], [0.27, 0.27, 0.25]);
      olho(e, [c[0] - 0.05, c[1] + 0.03, c[2] + 0.07], 0.2, [-0.35, 0, 1], '#ffd23f', { fenda: true, palpebra: '#2c7541', fecha: 0.3, brava: 0.2 });
    }
    for (const [x, z, r] of [[1.5, 1.35, 0.42], [-1.7, 1.35, 0.36], [2.2, -0.75, 0.4]] as const) {
      e.peca('#6fb34a', { cel: 0.06, pinta: ([px, , pz]) => (Math.hypot(px - x, pz - z) > r * 0.82 ? '#a6dc72' : undefined) }).disco([x, 0.71, z], r, 0.045, 0.03).corta((p) => p.caixa([x + r * 0.7, 0.7, z + 0.1], [r * 0.6, 0.2, 0.05], 0.01));
      const flor = e.peca('#f7a8c4', { funde: 0.02, cel: 0.045, pinta: (_, n) => (n[1] > 0.6 ? '#fde0ea' : undefined) });
      for (let i = 0; i < 6; i++) flor.oval([x + Math.cos(i * 1.05) * 0.12, 0.86, z + Math.sin(i * 1.05) * 0.12], [0.07, 0.15, 0.1], undefined, [0, -i * 1.05, 0.5]);
      flor.oval([x, 0.88, z], 0.07, '#ffd23f');
    }
    for (const [x, h] of [[-2.9, 2.4], [-2.6, 1.9], [2.75, 2.6], [3, 2]] as const) {
      e.fio('#5f8a3a', [[x, 0.5, -1.4], [x, h * 0.6, -1.4], [x + 0.08, h + 0.5, -1.4]], 0.045);
      e.peca('#7a4527', { cel: 0.06 }).osso([x + 0.04, h - 0.1, -1.4], [x + 0.07, h + 0.4, -1.4], 0.12, 0.11);
      for (const k of [-1, 1]) e.fio('#79a847', [[x, 0.5, -1.35], [x + k * 0.2, 1.3, -1.3], [x + k * 0.55, 1.75, -1.2]], 0.07, 6, 0.1);
    }
  },
  COR: (e) => {
    terreno(e, '#5c7f3c', '#486631');
    tufosEmVolta(e, ['#86a94c', '#4f7535'], 20);
    folhagem(e, '#3f7040', '#6fa352', [[-2.7, 0.7, -0.4, 0.75], [2.7, 0.75, -0.3, 0.8], [2.2, 0.45, 0.6, 0.45]]);
    // A torre de vigia.
    const m = e.peca('#8a5a36', { funde: 0.03, cel: 0.08, relevo: casca, pinta: nervura('#a87448', '#6b4226') });
    for (const x of [-1, 1]) for (const z of [-0.85, 0.75]) m.osso([x * 1.45, 0.1, z * 1.15], [x * 1.05, 2.2, z], 0.15, 0.12);
    for (const k of [-1, 1]) m.osso([k * 1.35, 0.6, 0.85], [-k * 1.12, 1.95, 0.78], 0.13, 0.13, '#a87448');
    for (let i = 0; i < 7; i++) m.caixa([-1.44 + i * 0.48, 2.3, -0.05], [0.22, 0.1, 1.25], 0.04, i % 2 ? '#9c6a40' : '#8a5a36', [0, 0, (ruido(i, 1, 2) - 0.5) * 0.06]);
    // A coruja.
    const t = '#9a744d';
    const pena: Pintura = ([x, y, z], n, cor) => {
      const a = Math.atan2(x, z + 0.1) * 5;
      const fila = y * 3.6 + (Math.floor(a) % 2 ? 0.5 : 0);
      const borda = fila - Math.floor(fila) - Math.abs(a - Math.floor(a) - 0.5) * 0.6;
      if (cor === '#f3dcae') return borda < 0.12 && borda > -0.1 ? '#a87a48' : undefined;
      if (cor === t) return borda < 0.1 && borda > -0.12 ? '#6b4a2f' : n[1] > 0.8 ? '#b58c60' : undefined;
      return undefined;
    };
    const b = e.peca(t, { funde: 0.3, cel: 0.075, pinta: pena });
    b.oval([0, 3.3, -0.05], [1.02, 1.05, 0.85]).oval([0, 3.25, 0.32], [0.72, 0.85, 0.6], '#f3dcae');
    b.oval([0, 4.45, 0], [1.08, 0.78, 0.8]);
    for (const k of [-1, 1]) b.osso([k * 0.6, 4.85, 0.1], [k * 1.02, 5.55, 0], 0.26, 0.05, '#6b4a2f');
    const asa = e.peca('#7d5a3a', { funde: 0.06, cel: 0.07, pinta: ([x, y], _, __) => (Math.sin(y * 13 + Math.abs(x) * 3) > 0.72 ? '#c9a16c' : undefined) });
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) asa.oval([k * (0.98 - i * 0.03), 3.35 - i * 0.2, 0.3 - i * 0.2], [0.17, 0.85 - i * 0.08, 0.27], undefined, [0.25, 0, k * 0.14]);
    // Discos do rosto, com raios.
    for (const k of [-1, 1]) {
      const [x, y, z] = [k * 0.46, 4.42, 0.68];
      e.peca('#f6e4bf', { cel: 0.05, funde: 0.1, pinta: ([px, py]) => { const r = Math.hypot(px - x, py - y); return r > 0.52 ? '#6b4a2f' : r > 0.38 && Math.sin(Math.atan2(py - y, px - x) * 14) > 0.3 ? '#d1a870' : undefined; } }).oval([x, y, z], [0.58, 0.58, 0.18], undefined, [0, k * 0.25, 0]);
      olho(e, [x + k * 0.02, y, z + 0.08], 0.3, [k * 0.06, -0.12, 1], '#ffb81f', { palpebra: '#7d5a3a', fecha: 0.12, brava: k * 0.3, pupila: 0.84 });
    }
    e.peca('#e88a24', { cel: 0.045 }).osso([0, 4.32, 0.88], [0, 4.02, 1.06], 0.14, 0.03);
    const pe = e.peca('#e8a33a', { cel: 0.05, funde: 0.05 });
    for (const k of [-1, 1]) for (const j of [-1, 0, 1]) pe.osso([k * 0.4 + j * 0.05, 2.5, 0.55], [k * 0.4 + j * 0.17, 2.45, 0.95], 0.09, 0.05);
  },
};

/** A Marca do Time num grupo, para pôr atrás de cada gol. null se o Time ainda não tem desenho. */
export function marcaDoEstadio(time: TimeId): THREE.Group | null {
  const desenho = DESENHO[time];
  if (!desenho) return null;
  const e = new Escultura(GRAO);
  desenho(e);
  return e.fechar();
}
