/**
 * Os objetos das Comemorações da Loja na Visão 3D: a onda e a prancha, o presente, o arco, a fantasia
 * de cada bicho… `pecasDaComemoracao` só faz conta (tudo sai do tempo desde o gol) e `Aderecos` desenha:
 * cada forma é uma malha só, repetida, e as que não aparecem não custam nada.
 */
import { IDENTIDADE, type TimeId } from '@liga/shared';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CENTRO_DA_CABECA, DEGRAUS, type Boneco, type Preso } from './boneco.js';
import { BANDEIRA_DEVOLVE, CAI_O_TROVAO, COMEMORA, ROBO_EM_CURTO, VIRA_LATA, poseDaComemoracao, type ComemoracaoEm3D } from './comemoracoes.js';
import { limitar, suave } from './medidas.js';

type V3 = readonly [number, number, number];
export type Forma = 'ESFERA' | 'CAIXA' | 'CONE' | 'CILINDRO' | 'ANEL' | 'ARCO' | 'CORACAO' | 'ONDA' | 'CASCO' | 'ESTRELA' | 'FLOCO' | 'NOTA' | 'LUA' | 'RAIO';
/** CHAO: x para a direita da tela, z para a câmera, a partir do pé. Nos outros, a partir do osso. */
export interface Peca {
  forma: Forma;
  em: 'CHAO' | Preso;
  cor: string;
  p: V3;
  e: V3;
  g?: V3;
  semContorno?: true;
}

const { PI, sin, cos, abs } = Math;
const rampa = (f: number, de: number, ate: number) => suave((f - de) / (ate - de));
const lados = [-1, 1] as const;
const ate = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Número fixo de 0 a 1 para cada `i`: espalha sem sortear. */
const acaso = (i: number, k = 1) => (((sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1) + 1) % 1;

class Lista {
  readonly pecas: Peca[] = [];
  em: Peca['em'] = 'CHAO';
  /** Tamanho de tudo que entra a seguir (para aparecer e sumir crescendo). */
  k = 1;
  por(forma: Forma, cor: string, p: V3, e: number | V3, g?: V3, semContorno?: true): void {
    const [a, b, c] = typeof e === 'number' ? [e, e, e] : e;
    if (this.k * Math.min(a, b, c) <= 0.001) return;
    this.pecas.push({ forma, em: this.em, cor, p, e: [a * this.k, b * this.k, c * this.k], ...(g ? { g } : {}), ...(semContorno ? { semContorno } : {}) });
  }
  /** Vareta de `a` a `b`, no plano da tela. */
  vara(a: V3, b: V3, r: number, cor: string): void {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    this.por('CILINDRO', cor, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [r, Math.hypot(dx, dy), r], [0, 0, -Math.atan2(dx, dy)]);
  }
}

// ---------------------------------------------------------------- bichos
const Y = CENTRO_DA_CABECA;
type Orelha = 'REDONDA' | 'GRANDE' | 'PONTUDA' | 'TUFO';

function orelhas(l: Lista, tipo: Orelha, cor: string, dentro: string): void {
  l.em = 'CABECA';
  for (const x of lados) {
    if (tipo === 'PONTUDA') {
      l.por('CONE', cor, [x * 0.25, Y + 0.49, -0.02], [0.15, 0.32, 0.09], [0, 0, -x * 0.28]);
      l.por('CONE', dentro, [x * 0.25, Y + 0.46, 0.04], [0.09, 0.22, 0.06], [0, 0, -x * 0.28], true);
    } else if (tipo === 'TUFO') {
      for (const k of ate(5)) l.por('CONE', cor, [x * 0.5, Y + 0.02 + k * 0.07, -0.03], [0.07, 0.34, 0.06], [0, 0, -x * (1.95 - k * 0.33)]);
    } else {
      const r = tipo === 'GRANDE' ? 0.24 : 0.13;
      const [ox, oy] = [x * (tipo === 'GRANDE' ? 0.38 : 0.29), Y + (tipo === 'GRANDE' ? 0.43 : 0.4)];
      l.por('ESFERA', cor, [ox, oy, -0.02], [r, r, r * 0.45]);
      l.por('ESFERA', dentro, [ox, oy, 0.04], [r * 0.62, r * 0.62, r * 0.35], undefined, true);
    }
  }
}

/** Rabo que sai das costas e balança do lado do corpo, para aparecer de frente. */
function rabo(l: Lista, s: number, cores: readonly string[], grosso: number, o: { n?: number; alto?: number; ponta?: number; pontaCor?: string } = {}): void {
  l.em = 'QUADRIL';
  const n = o.n ?? 9;
  for (const k of ate(n)) {
    const f = k / (n - 1);
    const p: V3 = [0.1 + f * 0.62 + sin(s * 7 - f * 3) * 0.1 * f, -0.04 + (o.alto ?? 0.5) * f * f, -0.24 - 0.22 * sin(f * PI * 0.8)];
    const fim = k === n - 1 && o.ponta;
    l.por('ESFERA', fim ? (o.pontaCor ?? cores[0]!) : cores[k % cores.length]!, p, fim ? o.ponta! : grosso * (1 - f * 0.35));
  }
}

/** Focinho ou bico em duas metades; `abre` em radianos. */
function boca(l: Lista, cima: string, baixo: string, longo: number, largo: number, abre: number, ponta?: string): void {
  l.em = 'CABECA';
  for (const x of lados) {
    // x: 1 é a metade de cima e -1 a de baixo; as duas giram em volta do rosto.
    const g = x > 0 ? -abre * 0.45 : abre * 0.55;
    const de: V3 = [0, Y - 0.1 + x * 0.045, 0.3];
    const em = (z: number): V3 => [0, de[1] - sin(g) * z, de[2] + cos(g) * z];
    l.por('ESFERA', x > 0 ? cima : baixo, em(longo * 0.45), [largo, x > 0 ? 0.095 : 0.065, longo * 0.62], [g, 0, 0]);
    if (ponta) l.por('ESFERA', ponta, em(longo * 0.93), [largo * 0.55, 0.065, longo * 0.16], [g, 0, 0]);
  }
}

function bigodes(l: Lista, cor: string): void {
  l.em = 'CABECA';
  for (const x of lados) for (const k of [-1, 0, 1]) l.por('CILINDRO', cor, [x * 0.3, Y - 0.13 + k * 0.045, 0.34], [0.008, 0.3, 0.008], [0, x * 0.5, PI / 2 + x * k * 0.2], true);
  l.por('ESFERA', '#e58fa8', [0, Y - 0.06, 0.42], [0.06, 0.045, 0.045], undefined, true);
}

/** Penas presas nos braços: viram asa quando eles abrem. */
function asas(l: Lista, cores: readonly string[]): void {
  for (const x of lados) {
    l.em = x < 0 ? 'BRACO_E' : 'BRACO_D';
    // O braço aponta para baixo no osso: a pena pende para dentro, que vira para baixo de braço aberto.
    for (const k of ate(6)) l.por('ESFERA', cores[k % cores.length]!, [-x * (0.2 + k * 0.012), -0.08 - k * 0.085, -0.06], [0.25 + k * 0.03, 0.062, 0.03], [0, 0, x * (0.12 + k * 0.05)]);
  }
}

function casco(l: Lista, cor: string, placa: string, borda: string): void {
  l.em = 'TRONCO';
  l.por('CASCO', cor, [0, 0.24, -0.12], [0.44, 0.34, 0.5], [-PI / 2, 0, 0]);
  l.por('ANEL', borda, [0, 0.24, -0.13], [0.45, 0.52, 0.6]);
  for (const [x, y] of [[0, 0], [0, 0.27], [0, -0.27], [-0.22, 0.13], [0.22, 0.13], [-0.22, -0.13], [0.22, -0.13]] as const) l.por('ESFERA', placa, [x, 0.24 + y, -0.12 - 0.33 * Math.sqrt(Math.max(0, 1 - (x / 0.44) ** 2 - (y / 0.5) ** 2))], [0.1, 0.11, 0.035], [y * 1.3, x * 1.6, 0], true);
}

function gotas(l: Lista, s: number, cor: string): void {
  l.em = 'CHAO';
  for (const k of ate(3)) l.por('ANEL', '#d6f1fb', [0, 0.05, 0], [0.6 + ((s * 0.8 + k / 3) % 1) * 0.9, 0.6 + ((s * 0.8 + k / 3) % 1) * 0.9, 0.25], [PI / 2, 0, 0], true);
  l.por('ESFERA', cor, [0, 0.02, 0], [1.25, 0.03, 1], undefined, true);
  for (const k of ate(12)) {
    const [f, a] = [(s * 1.3 + acaso(k)) % 1, acaso(k, 2) * PI * 2];
    l.por('ESFERA', k % 3 ? cor : '#d6f1fb', [cos(a) * (0.5 + f * 0.8), 4 * f * (1 - f) * (0.7 + acaso(k, 3) * 0.7), sin(a) * (0.4 + f * 0.6)], 0.075 * (1.1 - f));
  }
}

function fantasia(l: Lista, time: TimeId, s: number, e: number): void {
  const { primaria: cor, secundaria: outra } = IDENTIDADE[time];
  const abre = 0.35 + 0.35 * sin(s * 11);
  const PRETO = '#1c1816';
  l.k = e;
  switch (time) {
    case 'CAP':
      orelhas(l, 'REDONDA', cor, '#7a4c22');
      l.por('ESFERA', '#f08a1c', [0, Y + 0.6, 0], 0.17);
      l.por('ESFERA', '#3f9b4a', [0.09, Y + 0.78, 0], [0.1, 0.03, 0.05], [0, 0, 0.4]);
      return;
    case 'ONC':
      orelhas(l, 'REDONDA', cor, PRETO);
      rabo(l, s, [cor, cor, PRETO], 0.085, { ponta: 0.1, pontaCor: PRETO });
      for (const m of ['MAO_E', 'MAO_D'] as const) {
        l.em = m;
        for (const k of [-1, 0, 1]) l.por('CONE', '#fff6e0', [0, -0.18, k * 0.05], [0.03, 0.17, 0.03], [PI, 0, 0]);
      }
      return;
    case 'LEA':
      l.em = 'CABECA';
      for (const k of ate(16)) {
        const a = (k / 16) * PI * 2;
        const r = 0.47 + 0.03 * sin(s * 9 + k * 2);
        l.por('ESFERA', k % 2 ? outra : '#8a4a16', [cos(a) * r, Y + sin(a) * r, 0.02], [0.2, 0.115, 0.12], [0, 0, a]);
      }
      orelhas(l, 'REDONDA', cor, outra);
      rabo(l, s, [cor], 0.06, { ponta: 0.13, pontaCor: outra });
      return;
    case 'LOB':
      orelhas(l, 'PONTUDA', cor, PRETO);
      rabo(l, s, [cor, cor, cor, outra], 0.12, { ponta: 0.13, pontaCor: '#fff6e0' });
      l.em = 'CHAO';
      l.por('LUA', '#fff0b8', [1.25, 2.75, -1.2], 0.55, [0, 0, -0.35]);
      return;
    case 'TAT':
      casco(l, cor, '#6d747e', outra);
      return orelhas(l, 'PONTUDA', '#6d747e', '#d9a58f');
    case 'TAR':
      casco(l, cor, '#57ad8f', outra);
      return;
    case 'JAB':
      casco(l, outra, cor, '#7a5a34');
      return;
    case 'TAM':
      l.em = 'CABECA';
      l.por('CONE', cor, [0, Y - 0.16, 0.62], [0.13, 0.62, 0.12], [PI / 2 + 0.25, 0, 0]);
      l.por('ESFERA', PRETO, [0, Y - 0.24, 0.92], 0.04, undefined, true);
      orelhas(l, 'REDONDA', cor, outra);
      rabo(l, s, [cor, cor, PRETO], 0.17, { alto: 0.75 });
      return;
    case 'PRE':
      l.em = 'CHAO';
      for (const k of ate(3)) {
        const f = (s * 0.55 + k / 3) % 1;
        const [x, y, z, t] = [0.55 + f * 0.7, 2.1 + f * 0.9, 0.2, (0.1 + f * 0.16) * sin(Math.min(1, (1 - f) * 4) * PI * 0.5)];
        for (const c of lados) l.por('CAIXA', '#ffffff', [x, y + c * t, z], [t * 1.8, t * 0.45, t * 0.45]);
        l.por('CAIXA', '#ffffff', [x, y, z], [t * 2.3, t * 0.45, t * 0.45], [0, 0, 0.82]);
      }
      for (const m of ['MAO_E', 'MAO_D'] as const) {
        l.em = m;
        for (const k of [-1, 0, 1]) l.por('CONE', '#e2d3b0', [0, -0.2, k * 0.05], [0.026, 0.24, 0.026], [PI, 0, 0]);
      }
      return;
    case 'SAG':
      orelhas(l, 'TUFO', '#ffffff', outra);
      return rabo(l, s, ['#6b5a4c', '#e9dfd0'], 0.085, { n: 11, alto: 0.8 });
    case 'TUC':
      return boca(l, '#f28c1c', '#f2b01c', 0.75, 0.15, abre, PRETO);
    case 'ARA':
      asas(l, [cor, cor, outra]);
      boca(l, PRETO, '#3a3a3a', 0.24, 0.1, 0.15);
      l.em = 'CABECA';
      for (const k of [-1, 0, 1]) l.por('ESFERA', cor, [k * 0.09, Y + 0.52, -0.02], [0.05, 0.2, 0.04], [-0.3, 0, -k * 0.4]);
      return;
    case 'COR':
      asas(l, [cor, '#6f5238', '#c9a878']);
      orelhas(l, 'PONTUDA', cor, '#6f5238');
      l.em = 'CABECA';
      for (const x of lados) {
        const r = 0.15 + 0.015 * sin(s * 8);
        l.por('ESFERA', outra, [x * 0.16, Y + 0.02, 0.35], [r, r, 0.06], [0, x * 0.35, 0]);
        l.por('ESFERA', PRETO, [x * 0.175, Y + 0.02, 0.4], [0.075, 0.075, 0.035], [0, x * 0.35, 0], true);
      }
      l.por('CONE', '#e8952a', [0, Y - 0.1, 0.44], [0.055, 0.13, 0.07], [PI, 0, 0]);
      return;
    case 'JAC': {
      boca(l, cor, '#4fae78', 0.72, 0.19, abre);
      for (const x of lados) {
        for (const k of ate(4)) l.por('CONE', '#fff6e0', [x * 0.13, Y - 0.1 - 0.02 + sin(abre * 0.45) * (0.25 + k * 0.13), 0.46 + k * 0.13], [0.026, 0.075, 0.026], [PI, 0, 0], true);
        l.por('ESFERA', cor, [x * 0.17, Y + 0.47, 0.1], 0.1);
        l.por('ESFERA', '#ffe27a', [x * 0.17, Y + 0.48, 0.18], 0.05, undefined, true);
      }
      return rabo(l, s, [cor, '#256f46'], 0.12, { alto: 0.25 });
    }
    case 'SUC': {
      l.em = 'CHAO';
      // Dá a volta em Jogador, com a cabeça levantada do lado.
      for (const k of ate(34)) {
        const f = k / 33;
        const a = f * PI * 3.1 - 0.6 + s * 1.2;
        const r = 0.98 - f * 0.12;
        l.por('ESFERA', k % 4 < 2 ? cor : '#3f5222', [cos(a) * r, 0.14 + f * 0.75 + sin(s * 6 + k * 0.5) * 0.03, sin(a) * r * 0.85], 0.07 + 0.085 * suave(f * 6));
      }
      const a = PI * 3.1 - 0.6 + s * 1.2;
      const [x, z] = [cos(a) * 0.88, sin(a) * 0.75];
      l.por('ESFERA', cor, [x, 1.08, z], [0.2, 0.15, 0.2]);
      for (const c of lados) l.por('ESFERA', outra, [x + c * 0.1, 1.17, z + 0.12], 0.045);
      l.por('CAIXA', '#d8322f', [x, 1.03, z + 0.28], [0.03, 0.012, 0.2 + 0.1 * sin(s * 20)], undefined, true);
      return;
    }
    case 'BOT':
      boca(l, cor, '#f3b7c6', 0.42, 0.13, 0.15 + abre * 0.4);
      l.em = 'TRONCO';
      l.por('CONE', cor, [0, 0.32, -0.32], [0.05, 0.42, 0.2], [-0.75, 0, 0]);
      l.em = 'QUADRIL';
      for (const x of lados) l.por('ESFERA', cor, [x * 0.24, -0.28, -0.36], [0.27, 0.05, 0.13], [0, x * 0.5, x * 0.2]);
      return gotas(l, s, '#5bb8e0');
    case 'BES': {
      l.em = 'TRONCO';
      const v = 0.35 + 0.3 * abs(sin(s * 26));
      for (const x of lados) {
        l.por('ESFERA', '#c9f5f0', [x * 0.52, 0.32, -0.26], [0.46, 0.17, 0.02], [0, x * v, x * 0.45], true);
        l.por('ESFERA', cor, [x * 0.33, 0.24, -0.27], [0.17, 0.44, 0.1], [0, x * 0.5, x * 0.5]);
      }
      l.em = 'CABECA';
      l.por('CONE', cor, [0, Y + 0.55, 0.2], [0.085, 0.46, 0.085], [0.55, 0, 0]);
      for (const x of lados) {
        l.por('CILINDRO', cor, [x * 0.24, Y + 0.55, 0.05], [0.018, 0.36, 0.018], [0.2, 0, -x * 0.5]);
        l.por('ESFERA', outra, [x * 0.33, Y + 0.73, 0.09], 0.055);
      }
      return;
    }
    case 'QUA':
      boca(l, '#8a5a3a', '#e8cfa8', 0.3, 0.1, 0.1, PRETO);
      orelhas(l, 'REDONDA', '#8a5a3a', '#e8cfa8');
      return rabo(l, s, ['#8a5a3a', '#8a5a3a', '#e8cfa8'], 0.1, { n: 12, alto: 1.25 });
    case 'GAM':
      orelhas(l, 'REDONDA', cor, '#f3b7c6');
      rabo(l, s, [cor, outra], 0.1, { alto: 0.8 });
      l.em = 'CHAO';
      for (const k of ate(9)) {
        const f = (s * 0.6 + k / 9) % 1;
        l.por('ESFERA', k % 2 ? '#a9d468' : '#c4e58a', [(acaso(k) - 0.5) * 2.6, 0.4 + f * 1.8, -0.55 - acaso(k, 2) * 0.4], 0.24 * sin(f * PI));
      }
      return;
    case 'TEI':
      boca(l, cor, '#0f6d63', 0.42, 0.16, abre * 0.5);
      l.por('CAIXA', '#d8322f', [0, Y - 0.12, 0.75 + 0.12 * sin(s * 16)], [0.04, 0.014, 0.4]);
      return rabo(l, s, [cor, cor, outra], 0.12, { n: 12, alto: 0.3 });
    case 'ARI':
      boca(l, cor, '#c9a27e', 0.2, 0.16, 0.12, PRETO);
      orelhas(l, 'REDONDA', cor, '#c9a27e');
      rabo(l, s, [cor], 0.12, { alto: 0.2 });
      return gotas(l, s, outra);
    case 'ANT':
      l.em = 'CABECA';
      for (const k of ate(5)) l.por('ESFERA', '#4b5a5e', [0, Y - 0.08 - k * k * 0.014 + sin(s * 6) * 0.01 * k, 0.4 + k * 0.075], [0.125 - k * 0.012, 0.11 - k * 0.008, 0.09]);
      return orelhas(l, 'REDONDA', '#4b5a5e', '#f2ece0');
    case 'SER':
      boca(l, outra, '#e2574a', 0.42, 0.085, abre * 0.7);
      for (const k of ate(5)) l.por('ESFERA', k % 2 ? cor : '#a89468', [0, Y + 0.5 + k * 0.035, 0.26 - k * 0.09], [0.03, 0.24, 0.045], [0.75 - k * 0.32, 0, 0]);
      return asas(l, [cor, '#a89468']);
    case 'BUG':
      l.em = 'CABECA';
      for (const k of ate(9)) {
        const a = PI + (k / 8) * PI;
        l.por('ESFERA', k % 2 ? cor : '#8f3413', [cos(a) * 0.38, Y - 0.06 + sin(a) * 0.36, 0.14], [0.13, 0.15, 0.12]);
      }
      for (const k of ate(3)) {
        const f = (s * 1.4 + k / 3) % 1;
        l.por('ANEL', '#ffffff', [0, Y - 0.12 + f * 0.05, 0.5 + f * 0.7], [0.12 + f * 0.42, 0.12 + f * 0.42, 0.3 * (1 - f)], undefined, true);
      }
      return rabo(l, s, [cor], 0.08, { n: 11, alto: 1 });
    case 'GAT':
      orelhas(l, 'PONTUDA', cor, '#e58fa8');
      bigodes(l, '#ffffff');
      return rabo(l, s, [cor], 0.075, { n: 11, alto: 1 });
    case 'RAT':
      orelhas(l, 'GRANDE', cor, outra);
      bigodes(l, '#ffffff');
      return rabo(l, s, [outra], 0.045, { n: 13, alto: 0.6 });
    case 'ESC':
      l.em = 'QUADRIL';
      for (const k of ate(9)) {
        const a = (k / 8) * PI * 0.95;
        l.por('ESFERA', k % 2 ? cor : '#a86a1e', [0.08 * sin(s * 6), 0.05 + (1 - cos(a)) * 0.88, -0.3 - sin(a) * 0.5], 0.15 - k * 0.006);
      }
      l.por('CONE', outra, [0.08 * sin(s * 6), 1.72, -0.12 + 0.1 * sin(s * 9)], [0.085, 0.3, 0.085], [2.2, 0, 0]);
      for (const m of ['MAO_E', 'MAO_D'] as const) {
        l.em = m;
        l.por('ESFERA', cor, [0, -0.13, 0], [0.12, 0.13, 0.12]);
        for (const x of lados) l.por('CONE', cor, [0, -0.32, x * (0.075 + 0.03 * sin(s * 14))], [0.055, 0.28, 0.055], [PI + x * 0.2, 0, 0]);
      }
      return;
    case 'ARN':
      l.em = 'TRONCO';
      for (const x of lados) for (const k of ate(4)) {
        const sobe = 0.28 + k * 0.17 + 0.07 * sin(s * 10 + k * 1.7 + x);
        const joelho: V3 = [x * 0.75, 0.05 + sobe, -0.25];
        l.vara([x * 0.12, 0.2 + k * 0.07, -0.2], joelho, 0.045, outra);
        l.vara(joelho, [x * (1.12 - k * 0.05), joelho[1] - 0.42 + k * 0.05, -0.25], 0.035, cor);
      }
      l.em = 'CHAO';
      for (const r of [0.55, 1, 1.45]) l.por('ANEL', '#ffffff', [0, 1.5, -0.75], [r, r, 0.35], undefined, true);
      for (const k of ate(4)) l.por('CILINDRO', '#ffffff', [0, 1.5, -0.75], [0.016, 3.1, 0.016], [0, 0, (k * PI) / 4], true);
  }
}

// ---------------------------------------------------------------- as outras
const FESTA = ['#f2c705', '#e5484d', '#3fb8a8', '#8a5cf0', '#ff8fb1'] as const;

/** Nuvenzinhas de poeira que abrem a partir de `x`, `z`, `f` de 0 a 1. */
function poeira(l: Lista, f: number, x: number, z: number, cor = '#d9b48c'): void {
  if (f <= 0 || f >= 1) return;
  for (const k of ate(8)) {
    const a = (k / 8) * PI * 2;
    l.por('ESFERA', cor, [x + cos(a) * (0.3 + f * 0.8), 0.1 + f * 0.22, z + sin(a) * (0.2 + f * 0.5)], 0.17 * (1 - f), undefined, true);
  }
}

/** Tudo que aparece em volta de quem marcou, `s` segundos de Ao Vivo depois do gol. */
export function pecasDaComemoracao(c: ComemoracaoEm3D | undefined, s0: number, time: TimeId, quando = COMEMORA): Peca[] {
  const f = (s0 - quando.de) / (quando.ate - quando.de);
  if (!c || f <= 0.02 || f >= 1) return [];
  const s = s0 - quando.de;
  const l = new Lista();
  // Aparece com um saltinho e some encolhendo.
  const e = rampa(f, 0.02, 0.14) * (1 + 0.14 * sin(limitar((f - 0.02) / 0.2) * PI)) * (1 - rampa(f, 0.93, 1));
  l.k = e;
  const pose = poseDaComemoracao(c, f, s, time);
  switch (c) {
    case 'SURFE': {
      const y = pose.y ?? 0;
      l.por('ONDA', '#2f86d6', [-0.55, 0, -0.75], [1, 1 + 0.04 * sin(s * 5), 1]);
      l.por('ONDA', '#6cc3ee', [-0.42, 0, -0.55], [0.86, 0.86 + 0.04 * sin(s * 5), 0.8], undefined, true);
      // Espuma na crista e na água.
      for (const k of ate(12)) {
        const [a, r] = [2.75 - (k / 11) * 2.55, 0.17 + 0.05 * sin(s * 8 + k * 2)];
        l.por('ESFERA', k % 3 ? '#ffffff' : '#d6f1fb', [-0.5 + cos(a) * 1.05, 1.62 + sin(a) * 1.12, -0.42], r);
      }
      for (const k of ate(12)) {
        const g = (s * 1.6 + k / 12) % 1;
        l.por('ESFERA', '#ffffff', [1.25 - g * 2.6, 0.1 + 0.1 * sin(g * PI), 0.25 + 0.4 * (acaso(k) - 0.3)], 0.15 * sin(g * PI));
      }
      l.por('ESFERA', '#4fa9e2', [0, 0.05, 0.05], [1.75, 0.09, 0.8], undefined, true);
      const g: V3 = [0, 0.75, (pose.rz ?? 0) * 0.6];
      l.por('ESFERA', '#f2b01c', [0, y - 0.03, 0], [1.05, 0.055, 0.3], g);
      l.por('ESFERA', '#e5484d', [0, y - 0.012, 0], [1.0, 0.052, 0.09], g, true);
      break;
    }
    case 'PRESENTE': {
      const [abre, treme] = [rampa(f, 0.5, 0.6), f < 0.5 ? sin(s * 38) * 0.05 * rampa(f, 0.15, 0.45) : 0];
      const z = 0.72;
      l.por('CAIXA', '#d8322f', [0, 0.33, z], [0.86, 0.62, 0.7], [0, 0, treme]);
      l.por('CAIXA', '#f2c705', [0, 0.33, z], [0.17, 0.64, 0.72], [0, 0, treme], true);
      l.por('CAIXA', '#f2c705', [0, 0.33, z], [0.88, 0.64, 0.15], [0, 0, treme], true);
      // A tampa voa rodando para trás.
      const [tx, ty, tz, tg] = [abre * 1.05 + (f > 0.5 ? (f - 0.5) * 0.9 : 0), 0.71 + sin(limitar((f - 0.5) / 0.3) * PI) * 1.3 - rampa(f, 0.62, 0.8) * 0.62, z - abre * 0.7, treme + rampa(f, 0.5, 0.8) * PI * 2];
      l.por('CAIXA', '#b92522', [tx, ty, tz], [0.96, 0.17, 0.8], [0, 0, tg]);
      l.por('CAIXA', '#f2c705', [tx, ty, tz], [0.18, 0.185, 0.82], [0, 0, tg], true);
      for (const x of lados) l.por('ANEL', '#f2c705', [tx + (x * 0.13 * cos(tg) - 0.17 * sin(tg)), ty + (x * 0.13 * sin(tg) + 0.17 * cos(tg)), tz], [0.13, 0.09, 0.4], [0, 0, tg + x * 0.5]);
      if (f > 0.5) {
        // A taça sai da caixa e para acima da cabeça, com brilho em volta.
        const y = 0.6 + rampa(f, 0.5, 0.66) * 1.9 + (pose.y ?? 0);
        const pz = z - rampa(f, 0.5, 0.66) * 0.6;
        l.por('CILINDRO', '#7a4c22', [0, y, pz], [0.17, 0.12, 0.17]);
        l.por('CILINDRO', '#f2c705', [0, y + 0.15, pz], [0.05, 0.22, 0.05]);
        l.por('CASCO', '#f2c705', [0, y + 0.5, pz], [0.25, 0.32, 0.25], [PI, 0, 0]);
        l.por('CILINDRO', '#fff0a0', [0, y + 0.51, pz], [0.265, 0.05, 0.265]);
        for (const x of lados) l.por('ANEL', '#f2c705', [x * 0.27, y + 0.38, pz], [0.11, 0.13, 0.5]);
        for (const k of ate(10)) {
          const [a, r] = [(k / 10) * PI * 2 + s, 0.55 + 0.7 * rampa(f, 0.55, 0.95)];
          l.por('ESTRELA', FESTA[k % 5]!, [cos(a) * r, y + 0.35 + sin(a) * r * 0.75, pz - 0.1], 0.1 + 0.03 * sin(s * 9 + k), [0, 0, a + s * 2]);
        }
      }
      break;
    }
    case 'CORACAO':
      for (const k of ate(7)) {
        const g = (s * 0.62 + k / 7) % 1;
        l.por('CORACAO', k % 3 === 1 ? '#ff8fb1' : '#e5354b', [(k % 2 ? 1 : -1) * (0.08 + 0.75 * suave(g * 2.2) + 0.12 * sin(k * 2.4 + g * 6)), 1.42 + g * 1.4, 0.55 - g * 0.3], (0.09 + g * 0.2) * sin(Math.min(1, (1 - g) * 3.5) * PI * 0.5), [0, 0.5 * sin(s * 3 + k), 0.2 * sin(k * 2)]);
      }
      break;
    case 'CONTINENCIA':
      // Medalha no peito.
      l.em = 'TRONCO';
      l.por('CAIXA', '#2f5fd0', [-0.12, 0.38, 0.18], [0.075, 0.12, 0.02], [-0.12, 0, 0], true);
      l.por('CILINDRO', '#f2c705', [-0.12, 0.29, 0.195], [0.07, 0.03, 0.07], [PI / 2, 0, 0]);
      l.por('ESTRELA', '#fff0a0', [-0.12, 0.29, 0.215], [0.045, 0.045, 0.03], undefined, true);
      break;
    case 'ARQUEIRO': {
      l.em = 'QUADRIL';
      const [puxa, y, z, x] = [f > 0.72 ? 0 : rampa(f, 0.15, 0.5), 0.475, 0.12, 0.62];
      l.por('ARCO', '#7a4c22', [x, y, z], [0.3, 0.68, 1]);
      l.por('CAIXA', '#e5484d', [x + 0.3, y, z], [0.07, 0.2, 0.08]);
      const corda: V3 = [x - puxa * 0.52 + (f > 0.72 ? 0.03 * sin(s * 60) * (1 - rampa(f, 0.72, 0.85)) : 0), y, z];
      for (const v of lados) l.vara([x, y + v * 0.68, z], corda, 0.012, '#fff6e0');
      const voo = f > 0.72 ? (f - 0.72) * 26 : 0;
      if (voo < 5) {
        const a = corda[0] + voo;
        l.vara([a, y, z], [a + 0.95, y, z], 0.022, '#d9a566');
        l.por('CONE', '#b9c2c9', [a + 1.02, y, z], [0.06, 0.18, 0.06], [0, 0, -PI / 2]);
        for (const v of lados) l.por('CAIXA', '#e5484d', [a + 0.08, y + v * 0.05, z], [0.18, 0.06, 0.015], [0, 0, v * 0.35]);
      }
      break;
    }
    case 'SELFIE': {
      l.em = 'MAO_D';
      l.por('CAIXA', '#23262e', [0, -0.2, 0.06], [0.27, 0.46, 0.05]);
      l.por('CAIXA', '#9fe0ff', [0, -0.2, 0.034], [0.22, 0.38, 0.012], undefined, true);
      l.por('ESFERA', '#8a93a6', [0.07, -0.34, 0.09], [0.035, 0.035, 0.02], undefined, true);
      // Dois cliques.
      for (const quando of [0.42, 0.72]) {
        const b = 1 - abs(f - quando) / 0.035;
        if (b > 0) l.por('ESTRELA', '#ffffff', [0, -0.2, 0.14], [0.55 * b, 0.55 * b, 0.1], [0, 0, 0.4], true);
      }
      break;
    }
    case 'FRIO':
      for (const k of ate(16)) {
        const g = (s * (0.35 + acaso(k) * 0.2) + acaso(k, 2)) % 1;
        const a = acaso(k, 3) * PI * 2;
        const r = 0.65 + acaso(k, 4) * 0.75;
        l.por('FLOCO', k % 2 ? '#ffffff' : '#c9ecff', [cos(a) * r + 0.12 * sin(s * 3 + k), 2.9 * (1 - g) + 0.1, sin(a) * r * 0.7], (0.1 + acaso(k, 5) * 0.07) * Math.min(1, sin(g * PI) * 4), [s * 1.5 + k, s + k, 0]);
      }
      for (const k of ate(9)) {
        const a = (k / 9) * PI * 2;
        l.por('ESFERA', k % 3 ? '#ffffff' : '#dff3ff', [cos(a) * 0.55, 0.04, sin(a) * 0.42], [0.34, 0.16 * rampa(f, 0.05, 0.6), 0.28], undefined, true);
      }
      l.em = 'CABECA';
      for (const k of ate(3)) {
        const g = (s * 0.9 + k / 3) % 1;
        l.por('ESFERA', '#eef8ff', [0.05 + g * 0.25, Y - 0.15 + g * 0.12, 0.48 + g * 0.45], 0.12 * sin(g * PI), undefined, true);
      }
      break;
    case 'MEDITACAO': {
      const y = 0.72 + (pose.y! < 0 ? pose.y! * 1.2 : pose.y!);
      for (const v of [0, 1]) for (const k of ate(10)) {
        const a = ((k + v * 0.5) / 10) * PI * 2;
        const r = 0.66 - v * 0.2;
        l.por('ESFERA', v ? '#ffc4d8' : '#f07ba6', [cos(a) * r, y - 0.02 + v * 0.06, sin(a) * r], [0.27, 0.055, 0.15], [0, -a, 0.5 + v * 0.25]);
      }
      l.por('ANEL', '#ffd84a', [0, y + 1.25, -0.42], 0.95 + 0.03 * sin(s * 4));
      for (const k of ate(12)) l.por('CONE', '#ffe98a', [cos((k / 12) * PI * 2 + s * 0.5) * 1.17, y + 1.25 + sin((k / 12) * PI * 2 + s * 0.5) * 1.17, -0.42], [0.075, 0.2, 0.05], [0, 0, (k / 12) * PI * 2 + s * 0.5 - PI / 2]);
      for (const k of ate(6)) l.por('ESFERA', '#fff3b0', [cos(s * 1.8 + k * 1.047) * 1.05, y + 0.45 + 0.18 * sin(s * 3 + k * 2), sin(s * 1.8 + k * 1.047) * 0.85], 0.07);
      break;
    }
    case 'DANCINHA':
      // Pista acesa e notas subindo.
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) l.por('CAIXA', FESTA[(((i + 1) * 3 + j + 1 + Math.floor(s * 4.4)) * 2) % 5]!, [i * 0.72, 0.025, j * 0.72], [0.68, 0.05, 0.68], undefined, true);
      for (const k of ate(6)) {
        const g = (s * 0.55 + k / 6) % 1;
        const x = k % 2 ? 1 : -1;
        l.por('NOTA', FESTA[k % 5]!, [x * (0.85 + 0.2 * sin(s * 4 + k)), 0.9 + g * 1.9, 0.1], 0.36 * sin(g * PI), [0, 0.3 * x, 0.25 * sin(s * 5 + k)]);
      }
      break;
    case 'AVIAOZINHO':
      // Fumaça saindo das pontas das asas.
      for (const k of ate(9)) {
        const x = -cos(Math.max(0, s - k * 0.06) * PI * 1.1) * 0.75 + 0.75;
        for (const v of lados) l.por('ESFERA', '#ffffff', [x + v * 0.95, 1.42 + 0.03 * sin(k + s * 6), -0.12 - k * 0.27], 0.075 + 0.09 * sin((k / 9) * PI), undefined, true);
      }
      break;
    case 'MORTAL':
      poeira(l, (f - 0.15) / 0.2, 0, 0);
      poeira(l, (f - 0.55) / 0.25, 0, 0);
      if (f > 0.68) for (const k of ate(8)) {
        const [a, r] = [(k / 8) * PI * 2, 0.7 + rampa(f, 0.68, 0.9) * 0.7];
        l.por('ESTRELA', FESTA[k % 5]!, [cos(a) * r, 1.6 + sin(a) * r, -0.35], 0.15 * sin(limitar((f - 0.68) / 0.3) * PI), [0, 0, a + s * 3]);
      }
      break;
    case 'JOELHADA': {
      const [d, z] = [rampa(f, 0.14, 0.7), pose.dz ?? 0];
      if (f < 0.14) break;
      // As marcas dos joelhos no gramado e a grama que voa.
      for (const x of lados) l.por('CAIXA', '#8a5a34', [x * 0.2, 0.03, (z - 1.7) / 2], [0.17, 0.02, Math.max(0.02, z + 1.7)], undefined, true);
      if (d < 1) for (const k of ate(16)) {
        const g = (s * 2.2 + acaso(k)) % 1;
        const x = k % 2 ? 1 : -1;
        l.por(k % 3 ? 'CAIXA' : 'ESFERA', k % 3 ? (k % 2 ? '#4f9b3c' : '#2f6e2a') : '#8a5a34', [x * (0.25 + g * (0.4 + acaso(k, 2) * 0.6)), 4 * g * (1 - g) * (0.35 + acaso(k, 3) * 0.4), z + 0.2 - g * 0.5], (k % 3 ? 0.1 : 0.07) * (1 - d * 0.6), [g * 7, k, 0], true);
      }
      break;
    }
    case 'TROVAO': {
      const g = (f - CAI_O_TROVAO) / (1 - CAI_O_TROVAO);
      if (g <= 0) break;
      // O gramado racha a partir dos pés, a terra voa e descem dois raios.
      for (const k of ate(8)) {
        const abre = suave(g * 6);
        let [a, x, z] = [(k / 8) * PI * 2 + 0.3, 0, 0];
        for (const n of ate(3)) {
          const [t, a2] = [(0.62 - n * 0.12) * abre, a + (n ? (acaso(k * 3 + n) - 0.5) * 1.5 : 0)];
          const [x2, z2] = [x + cos(a2) * t, z + sin(a2) * t * 0.8];
          l.por('CAIXA', n ? '#241509' : '#e8842a', [(x + x2) / 2, 0.025, (z + z2) / 2], [t * 1.12, 0.03, 0.14 - n * 0.035], [0, -Math.atan2(z2 - z, x2 - x), 0], true);
          [a, x, z] = [a2, x2, z2];
        }
      }
      for (const k of ate(14)) {
        const h = limitar(g * 2.4 - acaso(k) * 0.2);
        const a = acaso(k, 2) * PI * 2;
        if (h > 0 && h < 1) l.por('CAIXA', k % 3 ? '#8a5a34' : '#3f8a35', [cos(a) * (0.4 + h * 1.1), 4 * h * (1 - h) * (0.8 + acaso(k, 3)), sin(a) * (0.3 + h * 0.6)], 0.15 * (1 - h * 0.5), [h * 9, k, h * 5]);
      }
      poeira(l, g * 2.2, 0, 0);
      for (const x of lados) {
        // Os dois caem quase juntos e ficam até o fim, um espelho do outro (girado: tamanho negativo sumiria com a face).
        const h = g - (x > 0 ? 0.1 : 0.04);
        if (h > 0 && (h > 0.3 || sin(h * 70) > -0.5)) l.por('RAIO', '#ffe14a', [x * 1.12, 1.75, -0.35], [0.62, 1.75, 0.7], [0, x > 0 ? 0 : PI, 0]);
      }
      break;
    }
    case 'ROBO': {
      const lata = rampa(f, VIRA_LATA, VIRA_LATA + 0.07);
      if (lata <= 0) break;
      l.k = lata * e;
      const [CINZA, ESCURO] = ['#aeb9c4', '#6f7c89'];
      // A cabeça de lata salta numa mola no curto-circuito.
      const pula = f > ROBO_EM_CURTO ? 0.75 * rampa(f, ROBO_EM_CURTO, ROBO_EM_CURTO + 0.05) + 0.12 * sin(s * 22) * (1 - rampa(f, ROBO_EM_CURTO, 0.95)) : 0;
      l.em = 'CABECA';
      l.por('CAIXA', CINZA, [0, Y + 0.02 + pula, 0], [0.92, 0.86, 0.94]);
      for (const x of lados) {
        l.por('CILINDRO', f > ROBO_EM_CURTO && sin(s * 40 + x) > 0 ? '#e5484d' : '#7df0ff', [x * 0.2, Y + 0.1 + pula, 0.48], [0.12, 0.06, 0.12], [PI / 2, 0, 0]);
        l.por('CILINDRO', ESCURO, [x * 0.49, Y + pula, 0], [0.12, 0.1, 0.12], [0, 0, PI / 2]);
      }
      for (const k of ate(4)) l.por('CAIXA', '#23262e', [(k - 1.5) * 0.12, Y - 0.2 + pula, 0.475], [0.07, 0.13, 0.03], undefined, true);
      l.por('CILINDRO', ESCURO, [0, Y + 0.55 + pula, 0], [0.025, 0.24, 0.025]);
      l.por('ESFERA', '#e5484d', [0, Y + 0.7 + pula, 0], 0.07);
      if (pula > 0.1) for (const k of ate(6)) l.por('ANEL', '#d7dee5', [0, -0.05 + (k / 5) * pula * 0.95, 0], [0.17, 0.17, 0.6], [PI / 2 + 0.18, 0, 0]);
      l.em = 'TRONCO';
      l.por('CAIXA', CINZA, [0, 0.24, 0], [0.66, 0.68, 0.48]);
      l.por('CAIXA', ESCURO, [0, 0.3, 0.245], [0.42, 0.3, 0.02], undefined, true);
      for (const k of [0, 1, 2]) l.por('CILINDRO', sin(s * 9 + k * 2) > 0 ? FESTA[k]! : '#3a434d', [(k - 1) * 0.12, 0.36, 0.26], [0.04, 0.03, 0.04], [PI / 2, 0, 0], true);
      for (const m of ['BRACO_E', 'BRACO_D'] as const) {
        l.em = m;
        l.por('CILINDRO', CINZA, [0, -0.13, 0], [0.135, 0.25, 0.135]);
      }
      if (f > ROBO_EM_CURTO) {
        l.em = 'CHAO';
        for (const k of ate(9)) {
          const [h, a] = [(s * 3 + acaso(k)) % 1, acaso(k, 2) * PI * 2];
          l.por('ESTRELA', k % 2 ? '#ffe14a' : '#ffffff', [cos(a) * (0.3 + h * 0.9), 1.75 + sin(a) * h * 0.7, 0.35], 0.13 * (1 - h), [0, 0, a]);
        }
      }
      break;
    }
    case 'BOXE': {
      // As luvas dele, nas duas mãos.
      for (const m of ['MAO_E', 'MAO_D'] as const) {
        l.em = m;
        l.por('ESFERA', '#d8322f', [0, -0.05, 0.02], [0.17, 0.18, 0.18]);
        l.por('CILINDRO', '#ffffff', [0, 0.1, 0], [0.12, 0.07, 0.12]);
      }
      l.em = 'CHAO';
      // A bandeirinha balança a cada soco; no fim volta com uma luva e derruba.
      const devolve = rampa(f, BANDEIRA_DEVOLVE - 0.09, BANDEIRA_DEVOLVE + 0.02) * (1 - rampa(f, BANDEIRA_DEVOLVE + 0.08, BANDEIRA_DEVOLVE + 0.3));
      const soco = f < BANDEIRA_DEVOLVE - 0.09 ? 0.32 * abs(sin(s * 2.1 * PI * 2)) : 0;
      const a = -soco - rampa(f, BANDEIRA_DEVOLVE - 0.16, BANDEIRA_DEVOLVE - 0.09) * (1 - rampa(f, BANDEIRA_DEVOLVE - 0.09, BANDEIRA_DEVOLVE)) * 0.7 + devolve * 0.62 + (f > 0.75 ? 0.06 * sin(s * 12) : 0);
      const [bx, bz] = [0.95, 0.62];
      const em = (h: number, d = 0): V3 => [bx - sin(a) * h + cos(a) * d, cos(a) * h + sin(a) * d, bz];
      l.por('CILINDRO', '#fff6e0', em(0.85), [0.035, 1.7, 0.035], [0, 0, a]);
      l.por('ESFERA', '#f2c705', em(1.73), 0.06);
      for (const k of ate(4)) l.por('CAIXA', k % 2 ? '#f2c705' : '#e5484d', em(1.48 + 0.03 * sin(s * 8 - k), 0.08 + k * 0.12), [0.125, 0.36 - k * 0.055, 0.03], [0, 0, a]);
      if (f > BANDEIRA_DEVOLVE - 0.13) {
        l.por('ESFERA', '#d8322f', em(1.42, -0.24), [0.24, 0.21, 0.21], [0, 0, a]);
        l.por('ESFERA', '#d8322f', em(1.55, -0.13), [0.12, 0.09, 0.1], [0, 0, a]);
        l.por('CAIXA', '#ffffff', em(1.42, -0.03), [0.1, 0.26, 0.26], [0, 0, a]);
      }
      if (f > BANDEIRA_DEVOLVE + 0.12) for (const k of ate(5)) {
        const g = s * 4 + (k / 5) * PI * 2;
        l.em = 'CABECA';
        l.por('ESTRELA', '#ffe14a', [cos(g) * 0.55, Y + 0.25 + sin(g) * 0.55, 0.45], 0.13, [0, 0, g]);
      }
      break;
    }
    case 'PEIXINHO': {
      // O gramado vira água: anéis, respingo na entrada e na saída, e o peixe na cabeça.
      l.por('ESFERA', '#2f86d6', [0, 0.02, 0.1], [1.5, 0.035, 1.05], undefined, true);
      l.por('ESFERA', '#5bb8e0', [0, 0.03, 0.1], [1.2, 0.035, 0.8], undefined, true);
      for (const k of ate(3)) {
        const g = (s * 0.9 + k / 3) % 1;
        l.por('ANEL', '#d6f1fb', [0, 0.08, 0.1], [0.4 + g * 1.05, 0.28 + g * 0.72, 0.4 * (1 - g)], [PI / 2, 0, 0], true);
      }
      for (const quando of [0.36, 0.57]) {
        const g = (f - quando) / 0.24;
        if (g > 0 && g < 1) for (const k of ate(16)) {
          const a = (k / 16) * PI * 2;
          l.por('ESFERA', k % 3 ? '#5bb8e0' : '#ffffff', [cos(a) * (0.3 + g * 1), 4 * g * (1 - g) * (0.7 + acaso(k) * 0.7), 0.1 + sin(a) * (0.25 + g * 0.6)], 0.12 * (1.1 - g));
        }
      }
      if (f > 0.55) {
        l.em = 'CABECA';
        const bate = 0.35 * sin(s * 20);
        l.por('ESFERA', '#f08a1c', [0, Y + 0.56, 0.02], [0.34, 0.17, 0.12], [0, 0, 0.1 + bate * 0.15]);
        l.por('CONE', '#f08a1c', [0.4, Y + 0.6 + bate * 0.08, 0.02], [0.17, 0.24, 0.05], [0, bate, PI / 2 + 0.1]);
        l.por('CONE', '#d96f12', [-0.02, Y + 0.75, 0.02], [0.11, 0.15, 0.03]);
        l.por('ESFERA', '#ffffff', [-0.2, Y + 0.59, 0.12], [0.055, 0.055, 0.03], undefined, true);
        l.por('ESFERA', '#1c1816', [-0.21, Y + 0.59, 0.145], 0.026, undefined, true);
      }
      break;
    }
    case 'BICHO':
      fantasia(l, time, s, e);
      break;
    case 'SILENCIO':
      break;
  }
  return l.pecas;
}

// ---------------------------------------------------------------- desenho
const extrudar = (s: THREE.Shape, fundo: number, chanfro: number, curva = 8) => new THREE.ExtrudeGeometry(s, { depth: fundo, bevelEnabled: true, bevelSize: chanfro, bevelThickness: chanfro, bevelSegments: 2, curveSegments: curva }).translate(0, 0, -fundo / 2);

const FORMAS: Record<Forma, () => THREE.BufferGeometry> = {
  ESFERA: () => new THREE.SphereGeometry(1, 14, 10),
  CAIXA: () => new THREE.BoxGeometry(1, 1, 1),
  CONE: () => new THREE.ConeGeometry(1, 1, 10),
  CILINDRO: () => new THREE.CylinderGeometry(1, 1, 1, 12),
  ANEL: () => new THREE.TorusGeometry(1, 0.045, 6, 32),
  ARCO: () => new THREE.TorusGeometry(1, 0.045, 6, 20, PI).rotateZ(-PI / 2),
  CASCO: () => new THREE.SphereGeometry(1, 18, 8, 0, PI * 2, 0, PI / 2),
  CORACAO: () => extrudar(new THREE.Shape().moveTo(0, -0.95).bezierCurveTo(-0.35, -0.55, -1, -0.15, -1, 0.35).bezierCurveTo(-1, 0.95, -0.25, 1.05, 0, 0.45).bezierCurveTo(0.25, 1.05, 1, 0.95, 1, 0.35).bezierCurveTo(1, -0.15, 0.35, -0.55, 0, -0.95), 0.25, 0.16),
  ONDA: () => extrudar(new THREE.Shape().moveTo(-1.55, 0).bezierCurveTo(-1.5, 1.2, -1.2, 2.5, -0.1, 2.6).bezierCurveTo(0.6, 2.62, 0.95, 2.2, 0.9, 1.6).bezierCurveTo(0.7, 2.05, 0.05, 2.1, -0.12, 1.5).bezierCurveTo(-0.3, 0.8, 0.4, 0.35, 2.1, 0.12).lineTo(2.1, 0).lineTo(-1.55, 0), 0.45, 0.07, 14),
  ESTRELA: () => {
    const s = new THREE.Shape();
    for (const k of ate(10)) {
      const [a, r] = [PI / 2 + (k / 10) * PI * 2, k % 2 ? 0.48 : 1];
      if (k) s.lineTo(cos(a) * r, sin(a) * r);
      else s.moveTo(cos(a) * r, sin(a) * r);
    }
    return extrudar(s.closePath(), 0.2, 0.08);
  },
  FLOCO: () => mergeGeometries([0, 1, 2].map((k) => new THREE.BoxGeometry(2, 0.28, 0.28).rotateZ((k * PI) / 3)))!,
  NOTA: () => mergeGeometries([
    new THREE.SphereGeometry(0.3, 10, 7).scale(1.15, 0.85, 0.7).translate(-0.42, -0.7, 0),
    new THREE.SphereGeometry(0.3, 10, 7).scale(1.15, 0.85, 0.7).translate(0.42, -0.55, 0),
    new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6).translate(-0.16, 0, 0),
    new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6).translate(0.68, 0.15, 0),
    new THREE.BoxGeometry(1, 0.3, 0.2).rotateZ(0.18).translate(0.26, 0.75, 0),
  ])!,
  RAIO: () => extrudar(new THREE.Shape().moveTo(0.35, 1).lineTo(-0.32, 0.12).lineTo(0, 0.12).lineTo(-0.3, -1).lineTo(0.38, -0.02).lineTo(0.05, -0.02).lineTo(0.62, 1).closePath(), 0.14, 0.03),
  LUA: () => extrudar(new THREE.Shape().absarc(0, 0, 1, 0.9, PI * 2 - 0.9, false).absarc(0.75, 0, 0.8, PI * 2 - 1.75, 1.75, true), 0.2, 0.08, 14),
};

/** Quantas de cada forma cabem num quadro. */
export const MAX_POR_FORMA = 64;

/** Contorno das peças: engorda sempre o mesmo tanto, por mais esticada que a peça esteja. */
function materialDoContorno(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: '#17100a', side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `mat3 im = mat3(instanceMatrix);
      vec3 paraFora = normalize(normalMatrix * (im * (normal / vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2])))));
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(transformed, 1.0);
      mvPosition.xyz += paraFora * 0.02;
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return m;
}

/** Um boneco e as peças dele. `chaoParado`: o que está no chão não gira com o corpo. */
export interface Enfeitado {
  b: Boneco;
  pecas: readonly Peca[];
  chaoParado?: true;
}

export class Aderecos {
  private readonly malhas = new Map<Forma, { cheia: THREE.InstancedMesh; contorno: THREE.InstancedMesh }>();
  private readonly cheio = new THREE.MeshToonMaterial({ gradientMap: DEGRAUS });
  private readonly borda = materialDoContorno();
  private readonly o = new THREE.Object3D();
  private readonly cor = new THREE.Color();
  private readonly base = new THREE.Matrix4();

  constructor(private readonly cena: THREE.Scene) {
    this.o.matrixAutoUpdate = false;
  }

  private malha(f: Forma): { cheia: THREE.InstancedMesh; contorno: THREE.InstancedMesh } {
    let m = this.malhas.get(f);
    if (m) return m;
    const g = FORMAS[f]();
    const lisa = new THREE.BufferGeometry();
    lisa.setAttribute('position', g.getAttribute('position'));
    if (g.index) lisa.setIndex(g.index);
    const junta = mergeVertices(lisa, 0.001);
    junta.computeVertexNormals();
    m = { cheia: new THREE.InstancedMesh(g, this.cheio, MAX_POR_FORMA), contorno: new THREE.InstancedMesh(junta, this.borda, MAX_POR_FORMA) };
    m.cheia.setColorAt(0, this.cor);
    m.cheia.castShadow = true;
    for (const x of [m.cheia, m.contorno]) {
      x.frustumCulled = false;
      this.cena.add(x);
    }
    this.malhas.set(f, m);
    return m;
  }

  /** Desenha as peças em volta de cada boneco; sem ninguém, some tudo. */
  desenhar(grupos: readonly Enfeitado[], comContorno: boolean): void {
    for (const { cheia, contorno } of this.malhas.values()) cheia.count = contorno.count = 0;
    for (const g of grupos) this.enfeitar(g, comContorno);
    for (const { cheia, contorno } of this.malhas.values()) {
      cheia.visible = cheia.count > 0;
      contorno.visible = contorno.count > 0;
      if (!cheia.count) continue;
      cheia.instanceMatrix.needsUpdate = contorno.instanceMatrix.needsUpdate = true;
      cheia.instanceColor!.needsUpdate = true;
    }
  }

  private enfeitar({ b, pecas, chaoParado }: Enfeitado, comContorno: boolean): void {
    if (pecas.length) b.raiz.updateMatrixWorld(true);
    for (const p of pecas) {
      const { cheia, contorno } = this.malha(p.forma);
      if (cheia.count >= MAX_POR_FORMA) continue;
      const { o } = this;
      o.position.set(...p.p);
      o.rotation.set(...(p.g ?? [0, 0, 0]));
      o.scale.set(...p.e);
      o.updateMatrix();
      if (p.em === 'CHAO') this.base.makeRotationY(chaoParado ? 0 : b.rumo).setPosition(b.raiz.position);
      else b.lugarDe(p.em, this.base);
      o.matrix.premultiply(this.base);
      cheia.setMatrixAt(cheia.count, o.matrix);
      cheia.setColorAt(cheia.count++, this.cor.set(p.cor));
      if (comContorno && !p.semContorno) contorno.setMatrixAt(contorno.count++, o.matrix);
    }
  }

  destruir(): void {
    for (const { cheia, contorno } of this.malhas.values()) for (const x of [cheia, contorno]) {
      x.geometry.dispose();
      x.dispose();
    }
    this.cheio.dispose();
    this.borda.dispose();
  }
}
