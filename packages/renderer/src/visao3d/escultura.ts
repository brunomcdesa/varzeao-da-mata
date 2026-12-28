/**
 * Escultura para o cenário da Visão 3D (ADR-0231): em vez de bolas encostadas, volumes que se fundem
 * como massinha (distância com união suave), com relevo, pintura por ponto, sombra nas dobras e
 * contorno de desenho. A malha é feita uma vez, ao montar o Estádio.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEGRAUS } from './boneco.js';

export type V3 = readonly [number, number, number];
/** Pintura de um ponto: recebe a posição, a normal e a cor que já está ali; devolve outra ou nada. */
export type Pintura = (p: V3, n: V3, cor: string) => string | undefined | void;

interface Forma {
  d: (x: number, y: number, z: number) => number;
  /** Esfera que contém a forma. */
  c: V3;
  r: number;
  cor: THREE.Color;
  hex: string;
}

export interface OpcoesDaPeca {
  /** Quanto as formas se fundem. */
  funde?: number;
  /** Tamanho da célula da malha: menor = mais detalhe. */
  cel?: number;
  /** Relevo somado à distância (positivo afunda). */
  relevo?: (x: number, y: number, z: number) => number;
  pinta?: Pintura;
  semContorno?: boolean;
}

const girar = (giro: V3) => {
  const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...giro)).elements;
  // A inversa (transposta): do mundo para a forma.
  return (x: number, y: number, z: number): V3 => [e[0]! * x + e[1]! * y + e[2]! * z, e[4]! * x + e[5]! * y + e[6]! * z, e[8]! * x + e[9]! * y + e[10]! * z];
};

export class Peca {
  readonly formas: Forma[] = [];
  readonly cortes: Forma[] = [];
  private alvo: Forma[] = this.formas;
  constructor(readonly cor: string, readonly o: OpcoesDaPeca) {}

  /** As formas criadas dentro de `f` são tiradas do volume. */
  corta(f: (p: Peca) => void): this {
    this.alvo = this.cortes;
    f(this);
    this.alvo = this.formas;
    return this;
  }
  private junta(d: Forma['d'], c: V3, r: number, cor = this.cor): this {
    this.alvo.push({ d, c, r, cor: new THREE.Color(cor), hex: cor });
    return this;
  }
  oval(c: V3, r: V3 | number, cor?: string, giro?: V3): this {
    const [a, b, e] = typeof r === 'number' ? [r, r, r] : r;
    const g = giro ? girar(giro) : null;
    return this.junta(
      (x, y, z) => {
        let [u, v, w] = [x - c[0], y - c[1], z - c[2]];
        if (g) [u, v, w] = g(u, v, w);
        const k = Math.hypot(u / a, v / b, w / e);
        if (k < 1e-4) return -Math.min(a, b, e);
        return (k * (k - 1)) / Math.hypot(u / (a * a), v / (b * b), w / (e * e));
      },
      c,
      Math.max(a, b, e),
      cor,
    );
  }
  /** Osso: cápsula que afina de `ra` para `rb`. */
  osso(a: V3, b: V3, ra: number, rb: number, cor?: string): this {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const q = dx * dx + dy * dy + dz * dz || 1e-6;
    return this.junta(
      (x, y, z) => {
        const [u, v, w] = [x - a[0], y - a[1], z - a[2]];
        const t = Math.min(1, Math.max(0, (u * dx + v * dy + w * dz) / q));
        return Math.hypot(u - dx * t, v - dy * t, w - dz * t) - (ra + (rb - ra) * t);
      },
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      Math.sqrt(q) / 2 + Math.max(ra, rb),
      cor,
    );
  }
  /** Tubo por uma curva; o raio vai de um número a outro da lista, por igual. */
  tubo(pontos: readonly V3[], raios: readonly number[], cor?: string, n = pontos.length * 3): this {
    const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
    const raio = (t: number) => {
      const k = Math.min(raios.length - 1, t * (raios.length - 1));
      const i = Math.min(raios.length - 1, Math.floor(k));
      return raios[i]! + ((raios[i + 1] ?? raios[i]!) - raios[i]!) * (k - i);
    };
    const ps = curva.getPoints(n);
    for (let i = 0; i < n; i++) this.osso([ps[i]!.x, ps[i]!.y, ps[i]!.z], [ps[i + 1]!.x, ps[i + 1]!.y, ps[i + 1]!.z], raio(i / n), raio((i + 1) / n), cor);
    return this;
  }
  /** Caixa de meias medidas `m`, com a quina arredondada. */
  caixa(c: V3, m: V3, quina = 0.05, cor?: string, giro?: V3): this {
    const g = giro ? girar(giro) : null;
    return this.junta(
      (x, y, z) => {
        let [u, v, w] = [x - c[0], y - c[1], z - c[2]];
        if (g) [u, v, w] = g(u, v, w);
        const [a, b, e] = [Math.abs(u) - m[0] + quina, Math.abs(v) - m[1] + quina, Math.abs(w) - m[2] + quina];
        return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(e, 0)) + Math.min(Math.max(a, b, e), 0) - quina;
      },
      c,
      Math.hypot(...m),
      cor,
    );
  }
  /** Disco (cilindro de pé) de quina arredondada. */
  disco(c: V3, raio: number, meia: number, quina = 0.04, cor?: string, giro?: V3): this {
    const g = giro ? girar(giro) : null;
    return this.junta(
      (x, y, z) => {
        let [u, v, w] = [x - c[0], y - c[1], z - c[2]];
        if (g) [u, v, w] = g(u, v, w);
        const [a, b] = [Math.hypot(u, w) - raio + quina, Math.abs(v) - meia + quina];
        return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - quina;
      },
      c,
      Math.hypot(raio, meia),
      cor,
    );
  }

  private junto(formas: readonly Forma[], x: number, y: number, z: number): number {
    const k = this.o.funde ?? 0.2;
    let m = 1e3;
    for (const f of formas) {
      const d = f.d(x, y, z);
      const h = Math.max(k - Math.abs(m - d), 0);
      m = Math.min(m, d) - (k ? (h * h) / (4 * k) : 0);
    }
    return m;
  }
  distancia(x: number, y: number, z: number, formas: readonly Forma[] = this.formas): number {
    let d = this.junto(formas, x, y, z);
    for (const c of this.cortes) {
      const q = -c.d(x, y, z);
      const h = Math.max(0.06 - Math.abs(d - q), 0);
      d = Math.max(d, q) + (h * h) / 0.24;
    }
    return this.o.relevo ? d + this.o.relevo(x, y, z) : d;
  }
  caixaEnvolvente(folga: number): [V3, V3] {
    const [a, b] = [[1e3, 1e3, 1e3], [-1e3, -1e3, -1e3]];
    for (const f of this.formas) for (const i of [0, 1, 2] as const) [a[i], b[i]] = [Math.min(a[i]!, f.c[i] - f.r - folga), Math.max(b[i]!, f.c[i] + f.r + folga)];
    return [a as unknown as V3, b as unknown as V3];
  }

  private corEm(x: number, y: number, z: number, formas: readonly Forma[]): [THREE.Color, string] {
    let [perto, menor] = [formas[0]!, 1e3];
    const ds = formas.map((f) => {
      const d = f.d(x, y, z);
      if (d < menor) [menor, perto] = [d, f];
      return d;
    });
    const c = new THREE.Color(0, 0, 0);
    let soma = 0;
    formas.forEach((f, i) => {
      const w = Math.max(0, 1 - (ds[i]! - menor) / 0.07) ** 2;
      soma += w;
      c.r += f.cor.r * w;
      c.g += f.cor.g * w;
      c.b += f.cor.b * w;
    });
    return [c.multiplyScalar(1 / soma), perto.hex];
  }

  /** A malha da peça: uma célula com mudança de sinal vira um vértice; `escuro` diz quanto a dobra escurece. */
  malha(escuro: (p: V3, n: V3) => number): THREE.BufferGeometry {
    const cel = this.o.cel ?? 0.1;
    const [a, b] = this.caixaEnvolvente(cel * 2);
    const B = 4;
    const n = [0, 1, 2].map((i) => Math.ceil((b[i]! - a[i]!) / cel / B) * B + 1) as [number, number, number];
    const v = new Float32Array(n[0] * n[1] * n[2]);
    const id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
    // Por bloco: longe da superfície nada se calcula; perto, só com as formas que alcançam o bloco.
    const meio = (B * cel) / 2;
    const alcance = meio * 1.74;
    const blocos = new Map<number, Forma[]>();
    const [bx, by] = [(n[0] - 1) / B, (n[1] - 1) / B];
    const feito = new Uint8Array(v.length);
    v.fill(1);
    for (let k = 0; k < n[2] - 1; k += B)
      for (let j = 0; j < n[1] - 1; j += B)
        for (let i = 0; i < n[0] - 1; i += B) {
          const [x, y, z] = [a[0] + i * cel + meio, a[1] + j * cel + meio, a[2] + k * cel + meio];
          const d = this.distancia(x, y, z);
          const longe = Math.abs(d) > alcance * 1.7 + 0.12;
          let perto: Forma[] = [];
          if (!longe) {
            const ds = this.formas.map((f) => f.d(x, y, z));
            const lim = Math.min(...ds) + alcance * 2.6 + (this.o.funde ?? 0.2);
            perto = this.formas.filter((_, q) => ds[q]! < lim);
            blocos.set(i / B + bx * (j / B + by * (k / B)), perto);
          }
          for (let kk = k; kk <= k + B; kk++)
            for (let jj = j; jj <= j + B; jj++)
              for (let ii = i; ii <= i + B; ii++) {
                const q = id(ii, jj, kk);
                if (feito[q]) continue;
                if (longe) {
                  if (d < 0) v[q] = -1;
                  continue;
                }
                feito[q] = 1;
                v[q] = this.distancia(a[0] + ii * cel, a[1] + jj * cel, a[2] + kk * cel, perto);
              }
        }
    const pos: number[] = [];
    const nor: number[] = [];
    const cor: number[] = [];
    const vert = new Int32Array(v.length).fill(-1);
    const CANTOS = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => [q & 1, (q >> 1) & 1, q >> 2] as const);
    const ARESTAS = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
    const [c, e] = [new THREE.Color(), new THREE.Color()];
    for (let k = 0; k < n[2] - 1; k++)
      for (let j = 0; j < n[1] - 1; j++)
        for (let i = 0; i < n[0] - 1; i++) {
          const w = CANTOS.map(([x, y, z]) => v[id(i + x, j + y, k + z)]!);
          const dentro = w.filter((x) => x < 0).length;
          if (dentro === 0 || dentro === 8) continue;
          let [x, y, z, m] = [0, 0, 0, 0];
          for (const [p, q] of ARESTAS) {
            if (w[p]! < 0 === w[q]! < 0) continue;
            const t = w[p]! / (w[p]! - w[q]!);
            const [P, Q] = [CANTOS[p]!, CANTOS[q]!];
            x += P[0] + (Q[0] - P[0]) * t;
            y += P[1] + (Q[1] - P[1]) * t;
            z += P[2] + (Q[2] - P[2]) * t;
            m++;
          }
          [x, y, z] = [a[0] + (i + x / m) * cel, a[1] + (j + y / m) * cel, a[2] + (k + z / m) * cel];
          const formas = blocos.get(Math.floor(i / B) + bx * (Math.floor(j / B) + by * Math.floor(k / B))) ?? this.formas;
          const h = cel * 0.35;
          const D = (u: number, s: number, r: number) => this.distancia(x + u * h, y + s * h, z + r * h, formas);
          const [d1, d2, d3, d4] = [D(1, -1, -1), D(-1, -1, 1), D(-1, 1, -1), D(1, 1, 1)];
          let [nx, ny, nz] = [d1 - d2 - d3 + d4, -d1 - d2 + d3 + d4, -d1 + d2 - d3 + d4];
          const l = Math.hypot(nx, ny, nz) || 1;
          [nx, ny, nz] = [nx / l, ny / l, nz / l];
          vert[id(i, j, k)] = pos.length / 3;
          pos.push(x, y, z);
          nor.push(nx, ny, nz);
          const [base, hex] = this.corEm(x, y, z, formas);
          const outra = this.o.pinta?.([x, y, z], [nx, ny, nz], hex);
          c.copy(outra ? e.set(outra) : base);
          sombrear(c, escuro([x, y, z], [nx, ny, nz]), ny);
          cor.push(c.r, c.g, c.b);
        }
    const idx: number[] = [];
    const quadro = (p: number, q: number, r: number, s: number, vira: boolean) => {
      if (p < 0 || q < 0 || r < 0 || s < 0) return;
      if (vira) idx.push(p, r, q, p, s, r);
      else idx.push(p, q, r, p, r, s);
    };
    for (let k = 1; k < n[2] - 1; k++)
      for (let j = 1; j < n[1] - 1; j++)
        for (let i = 1; i < n[0] - 1; i++) {
          const w = v[id(i, j, k)]! < 0;
          if (w !== v[id(i + 1, j, k)]! < 0) quadro(vert[id(i, j - 1, k - 1)]!, vert[id(i, j, k - 1)]!, vert[id(i, j, k)]!, vert[id(i, j - 1, k)]!, !w);
          if (w !== v[id(i, j + 1, k)]! < 0) quadro(vert[id(i - 1, j, k - 1)]!, vert[id(i - 1, j, k)]!, vert[id(i, j, k)]!, vert[id(i, j, k - 1)]!, !w);
          if (w !== v[id(i, j, k + 1)]! < 0) quadro(vert[id(i - 1, j - 1, k)]!, vert[id(i, j - 1, k)]!, vert[id(i, j, k)]!, vert[id(i - 1, j, k)]!, !w);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    g.setAttribute('contorno', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(this.o.semContorno ? 0 : 1), 1));
    g.setIndex(idx);
    return g;
  }
}

/** Dobra escura puxa para o roxo; de cima vem uma luz quente. */
function sombrear(c: THREE.Color, escuro: number, ny: number): void {
  const k = 1 - escuro;
  const topo = 0.94 + 0.1 * ny;
  c.setRGB(c.r * k * topo, c.g * (k - escuro * 0.06) * topo, c.b * (k + escuro * 0.12) * topo);
}

const GROSSURA = 0.034;

export class Escultura {
  private readonly pecas: Peca[] = [];
  private readonly soltas: THREE.BufferGeometry[] = [];

  /** `grao` engrossa a malha de todas as peças (1 = como desenhada). */
  constructor(private readonly grao = 1) {}

  peca(cor: string, o: OpcoesDaPeca = {}): Peca {
    const p = new Peca(cor, { ...o, cel: (o.cel ?? 0.1) * this.grao });
    this.pecas.push(p);
    return p;
  }
  /** Fio fino (teia, capim, bigode): fino demais para a massinha. */
  fio(cor: string, pontos: readonly V3[], raio: number, n = 10, ponta = 1): void {
    const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curva, n, raio, 5);
    if (ponta < 1) {
      const p = g.getAttribute('position');
      for (let i = 0; i <= n; i++) {
        const c = curva.getPointAt(i / n);
        const k = 1 + (ponta - 1) * (i / n);
        for (let j = 0; j <= 5; j++) {
          const q = i * 6 + j;
          p.setXYZ(q, c.x + (p.getX(q) - c.x) * k, c.y + (p.getY(q) - c.y) * k, c.z + (p.getZ(q) - c.z) * k);
        }
      }
    }
    g.deleteAttribute('uv');
    const total = g.getAttribute('position').count;
    const c = new THREE.Color(cor);
    const cores = new Float32Array(total * 3);
    for (let i = 0; i < total; i++) {
      const x = c.clone();
      sombrear(x, 0, g.getAttribute('normal').getY(i));
      cores.set([x.r, x.g, x.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    g.setAttribute('contorno', new THREE.BufferAttribute(new Float32Array(total), 1));
    this.soltas.push(g);
  }

  private escuro = (p: V3, n: V3): number => {
    let s = 0;
    for (const [h, peso] of [[0.1, 1.5], [0.28, 0.8], [0.6, 0.38]] as const) {
      const [x, y, z] = [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h];
      let d: number = h;
      for (const q of this.pecas) {
        const [a, b] = this.caixas.get(q)!;
        if (x < a[0] || y < a[1] || z < a[2] || x > b[0] || y > b[1] || z > b[2]) continue;
        d = Math.min(d, q.distancia(x, y, z));
      }
      s += ((h - Math.max(0, d)) / h) * peso;
    }
    return Math.min(0.55, s * 0.24);
  };
  private readonly caixas = new Map<Peca, [V3, V3]>();

  /** A escultura pronta: a malha e o contorno. */
  fechar(): THREE.Group {
    for (const p of this.pecas) this.caixas.set(p, p.caixaEnvolvente(0.1));
    const g = mergeGeometries([...this.pecas.map((p) => p.malha(this.escuro)), ...this.soltas])!;
    const grupo = new THREE.Group();
    const borda = new THREE.MeshBasicMaterial({ color: '#17100a', side: THREE.BackSide });
    borda.customProgramCacheKey = () => 'contorno-escultura';
    borda.onBeforeCompile = (s) => {
      s.vertexShader = `attribute float contorno;\n${s.vertexShader}`.replace('#include <project_vertex>', `transformed += normal * ${GROSSURA} * contorno;\n#include <project_vertex>`);
    };
    grupo.add(new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: DEGRAUS })), new THREE.Mesh(g, borda));
    return grupo;
  }
}

// ------------------------------------------------------------ relevos e pinturas
const acaso = (x: number, y: number, z: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Ruído liso de -1 a 1. */
export function onda(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  let r = 0;
  for (let q = 0; q < 8; q++) {
    const [a, b, c] = [q & 1, (q >> 1) & 1, q >> 2];
    r += acaso(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return r * 2 - 1;
}
/** Células: distância ao centro mais perto, ao segundo, e um número da célula. */
export function celulas(x: number, y: number, z: number): [number, number, number] {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let [a, b, qual] = [9, 9, 0];
  for (let u = -1; u < 2; u++)
    for (let v = -1; v < 2; v++)
      for (let w = -1; w < 2; w++) {
        const [p, q, r] = [i + u, j + v, k + w];
        const d = Math.hypot(p + 0.2 + acaso(p, q, r) * 0.6 - x, q + 0.2 + acaso(q, r, p + 7) * 0.6 - y, r + 0.2 + acaso(r, p, q + 13) * 0.6 - z);
        if (d < a) [b, a, qual] = [a, d, acaso(p + 3, q, r)];
        else if (d < b) b = d;
      }
  return [a, b, qual];
}
