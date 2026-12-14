// POC: cena 3D (three.js) com o visual da Liga, lendo os mesmos EstadoQuadro do desenho 2D.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import jersey from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import pixelify from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';
import type { TimeId } from '@liga/shared';
import { cenario } from '../src/cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharTabuaDoPlacar, visualDoJogador } from '../src/desenho.js';
import { visualDoJuiz } from '../src/juiz.js';
import { COLUNAS, COR, Pincel, ruido } from '../src/pixel.js';
import { corDoNumero, pontosDoNumero, sprite, type Pose, type Visual } from '../src/sprites.js';
import type { EstadoQuadro, JogadorNoQuadro } from '../src/timeline.js';

type TimeNaCena = { id: TimeId; nomes: string[]; numeros: (number | null)[] };
export interface Cena3D { titulo: string; ataque: 'mandante' | 'visitante'; bolaParada: string | null; protagonista: string; quadros: EstadoQuadro[] }
export interface Dados {
  cenas: Cena3D[];
  redondo?: boolean;
  times: Record<'mandante' | 'visitante', TimeNaCena>;
  fps: number;
}

const L = 23.4, C = 40; // campo (mesma proporção do CAMPO 234×400): 10 px lógicos = 1 unidade
const U = 0.155; // 1 pixel do boneco
const mundo = (p: { x: number; y: number }) => new THREE.Vector3((p.x - 0.5) * L, 0, (p.y - 0.5) * C);
const basico = (cor: string) => new THREE.MeshBasicMaterial({ color: cor });
const CONTORNO = '#15110e'; // o do sprite (sprites.ts)
const VOXEL = new THREE.MeshBasicMaterial({ vertexColors: true });

/** Cores do sprite 12×16 da Liga, lidas do próprio desenho 2D. */
function pixels(pose: Pose, v: Visual): (string | null)[][] {
  const c = sprite(pose, { ...v, numero: null }) as HTMLCanvasElement;
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  const grade = Array.from({ length: 16 }, (_, y) => Array.from({ length: 12 }, (_, x) => {
    const i = (y * c.width + x) * 4;
    return d[i + 3]! < 128 ? null : `#${[d[i]!, d[i + 1]!, d[i + 2]!].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  }));
  // O contorno escuro do 2D, em volume, engoliria as cores: sai a borda (menos a linha das chuteiras).
  return grade.map((l, y) => l.map((c, x) => (y < 15 && c === CONTORNO && [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([a, b]) => !grade[b!]?.[a!]) ? null : c)));
}

let redondo = false;
type Grade = (string | null)[][];
const LUZ = new THREE.Vector3(0.35, 0.8, 0.5).normalize();

/** Peça lisa: a frente e as costas do sprite viram a textura de uma forma arredondada. */
function parteRedonda(frente: Grade, costas: Grade, linhas: [number, number], colunas: [number, number], fundo: number, pivo: [number, number], numero?: { n: number; cor: string }) {
  // Caixa só dos pixels pintados.
  let x0 = 12, x1 = -1, y0 = 16, y1 = -1;
  for (let y = linhas[0]; y <= linhas[1]; y++) for (let x = colunas[0]; x <= colunas[1]; x++) if (frente[y]![x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return new THREE.Group();
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const tela = document.createElement('canvas'); tela.width = w * 4; tela.height = h * 2; // frente | costas, 2 px por pixel do sprite
  const g = tela.getContext('2d')!;
  [frente, costas].forEach((grade, lado) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let cor = grade[y]![x] ?? frente[y]![x];
      for (let d = 1; !cor && d < 12; d++) cor = grade[y]![x - d] ?? grade[y]![x + d] ?? grade[y - d]?.[x] ?? grade[y + d]?.[x] ?? null;
      g.fillStyle = cor ?? '#000000';
      g.fillRect((lado ? w * 2 : 0) + (x - x0) * 2, (y - y0) * 2, 2, 2);
    }
  });
  if (numero) {
    g.fillStyle = numero.cor;
    // As costas são vistas por trás: a coluna é invertida na projeção, então o número entra espelhado.
    for (const p of pontosDoNumero(numero.n)) g.fillRect(w * 2 + (23 - p.x) - x0 * 2, p.y - y0 * 2, 1, 1);
  }
  const tex = new THREE.CanvasTexture(tela); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace;
  const lw = w * U, lh = h * U * 1.06, ld = fundo * U;
  const geo = new RoundedBoxGeometry(lw, lh, ld, 5, Math.min(lw, lh, ld) * 0.49).toNonIndexed();
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), uv = geo.getAttribute('uv'), cores: number[] = [];
  for (let t = 0; t < pos.count; t += 3) {
    const atras = nor.getZ(t) + nor.getZ(t + 1) + nor.getZ(t + 2) < 0;
    for (let i = t; i < t + 3; i++) {
      const u = Math.min(0.999, Math.max(0.001, pos.getX(i) / lw + 0.5));
      uv.setXY(i, (atras ? 0.5 : 0) + u / 2, pos.getY(i) / lh + 0.5);
      // Luz em dois tons, como num desenho.
      const l = nor.getX(i) * LUZ.x + nor.getY(i) * LUZ.y + nor.getZ(i) * LUZ.z;
      const tom = 0.62 + 0.42 * THREE.MathUtils.smoothstep(l, -0.35, 0.55);
      cores.push(tom, tom, tom);
    }
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, vertexColors: true }));
  m.position.set(((x0 + x1 + 1) / 2 - pivo[0]) * U, (pivo[1] - (y0 + y1 + 1) / 2) * U, 0);
  return m;
}

/** Um bloco de pixels do sprite vira cubos: a frente usa a pose de frente, o fundo a de costas. */
function parte(frente: (string | null)[][], costas: (string | null)[][], linhas: [number, number], colunas: [number, number], fundo: number, pivo: [number, number]): THREE.Object3D {
  if (redondo) return parteRedonda(frente, costas, linhas, colunas, fundo, pivo);
  const pos: number[] = [], cores: number[] = [], idx: number[] = [];
  const base = new THREE.BoxGeometry(U, U, U);
  const luz = [0.82, 0.82, 1.08, 0.6, 1, 0.92]; // +x -x +y -y +z -z
  const cor = new THREE.Color();
  for (let y = linhas[0]; y <= linhas[1]; y++) for (let x = colunas[0]; x <= colunas[1]; x++) {
    const f = frente[y]![x]; if (!f) continue;
    const t = costas[y]![x] ?? f;
    for (let z = 0; z < fundo; z++) {
      const c = z === fundo - 1 ? f : z === 0 || y <= 4 ? t : f;
      const n = pos.length / 3;
      const a = base.getAttribute('position');
      for (let i = 0; i < a.count; i++) {
        pos.push(a.getX(i) + (x + 0.5 - pivo[0]) * U, a.getY(i) + (pivo[1] - y - 0.5) * U, a.getZ(i) + (z - (fundo - 1) / 2) * U);
        cor.set(c).multiplyScalar(luz[Math.floor(i / 4)]!); cores.push(cor.r, cor.g, cor.b);
      }
      for (const i of base.index!.array) idx.push(i + n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, VOXEL);
}

/** Juntas: q quadril, j joelho, o ombro (frente/trás), a ombro (abre), c cotovelo; E/D lados. */
const JUNTAS = ['qE', 'qD', 'jE', 'jD', 'oE', 'oD', 'aE', 'aD', 'cE', 'cD', 'tx', 'ty', 'hx', 'y', 'rx', 'rz', 'dx', 'dz'] as const;
type Junta = (typeof JUNTAS)[number];
type Pos = Partial<Record<Junta, number>>;
type Chaves = [number, Pos][];

interface Boneco {
  raiz: THREE.Group; corpo: THREE.Group; tronco: THREE.Group; cabeca: THREE.Group;
  q: THREE.Group[]; j: THREE.Group[]; o: THREE.Group[]; c: THREE.Group[];
  fase: number; rumo: number; atual: Record<Junta, number>;
}

function numeroNasCostas(n: number, cor: string) {
  const c = document.createElement('canvas'); c.width = 24; c.height = 32;
  const g = c.getContext('2d')!; g.fillStyle = cor;
  for (const p of pontosDoNumero(n)) g.fillRect(p.x, p.y, 1, 1);
  const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(12 * U, 16 * U), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
}

const sombraMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false });

function criarBoneco(v: Visual, numero: number | null): Boneco {
  const f = pixels('FRENTE_PARADO', v), t = pixels('COSTAS_PARADO', v);
  const raiz = new THREE.Group(), corpo = new THREE.Group(); raiz.add(corpo);
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(4 * U, 12), sombraMat); sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.04; raiz.add(sombra);
  // (coluna, linha) do sprite; a junta filha fica relativa à mãe.
  const junta = (mae: THREE.Object3D, col: number, linha: number, mc = 6, ml = 16) => { const g = new THREE.Group(); g.position.set((col - mc) * U, (ml - linha) * U, 0); mae.add(g); return g; };
  const tronco = junta(corpo, 6, 12);
  tronco.add(redondo ? parteRedonda(f, t, [7, 11], [3, 8], 4, [6, 12], numero === null ? undefined : { n: numero, cor: corDoNumero(v.camisa, v.detalhe) }) : parte(f, t, [7, 11], [3, 8], 3, [6, 12]));
  const cabeca = junta(tronco, 6, 7, 6, 12); cabeca.add(parte(f, t, [0, 6], [0, 11], redondo ? 7 : 5, [6, 7]));
  if (numero !== null && !redondo) { const m = numeroNasCostas(numero, corDoNumero(v.camisa, v.detalhe)); m.position.set(0, 4 * U, -1.55 * U); m.rotation.y = Math.PI; tronco.add(m); }
  const q: THREE.Group[] = [], j: THREE.Group[] = [], o: THREE.Group[] = [], c: THREE.Group[] = [];
  for (const [a, b, px] of [[3, 5, 4.5], [6, 8, 7.5]] as const) {
    const quadril = junta(corpo, px, 12); quadril.add(parte(f, t, [12, 13], [a, b], 3, [px, 12]));
    const joelho = junta(quadril, px, 14, px, 12); joelho.add(parte(f, t, [14, 15], [a, b], 3, [px, 14]));
    q.push(quadril); j.push(joelho);
  }
  for (const [a, b, px] of [[0, 2, 2.5], [9, 11, 9.5]] as const) {
    const ombro = junta(tronco, px, 8, 6, 12); ombro.add(parte(f, t, [7, 9], [a, b], 2, [px, 8]));
    const cotovelo = junta(ombro, px, 10, px, 8); cotovelo.add(parte(f, t, [10, 11], [a, b], 2, [px, 10]));
    o.push(ombro); c.push(cotovelo);
  }
  return { raiz, corpo, tronco, cabeca, q, j, o, c, fase: 0, rumo: 0, atual: Object.fromEntries(JUNTAS.map((k) => [k, 0])) as Record<Junta, number> };
}

const suave = (x: number) => x * x * (3 - 2 * x);
function entre(k: Chaves, tau: number): Pos {
  let i = 0; while (i < k.length - 2 && tau > k[i + 1]![0]) i++;
  const [t0, a] = k[i]!, [t1, b] = k[i + 1]!;
  const f = suave(Math.min(1, Math.max(0, (tau - t0) / (t1 - t0))));
  return Object.fromEntries(JUNTAS.map((n) => [n, (a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * f]));
}

type TipoDeGesto = 'CHUTE' | 'PASSE' | 'CABECEIO' | 'DEFESA' | 'QUEDA' | 'CARRINHO';
/** lado: para onde o goleiro pula (-1/1); alto: altura do salto. */
interface Gesto { tipo: TipoDeGesto; contato: number; lado: number; alto: number }

function chaves(g: Gesto): Chaves {
  const d = g.lado, h = g.alto;
  switch (g.tipo) {
    case 'CHUTE': return [
      [-0.55, {}],
      [-0.38, { qE: -0.6, jE: 0.5, qD: 0.4, jD: 0.6, tx: 0.2, aE: 0.8 }],
      [-0.16, { qD: 1.2, jD: 1.9, qE: -0.35, jE: 0.35, tx: 0.05, ty: -0.45, aE: 1.5, aD: 0.6, oD: 0.8, cD: -0.6 }],
      [0, { qD: -0.75, jD: 0.15, qE: 0.1, jE: 0.4, tx: 0.2, ty: 0.15, aE: 1.3, aD: 0.7, hx: 0.3 }],
      [0.2, { qD: -1.9, jD: 0.1, qE: 0.3, tx: -0.3, ty: 0.55, y: 0.3, aE: 1.1, oD: -0.9, oE: 0.7 }],
      [0.48, { qD: -0.5, jD: 0.5, qE: -0.3, jE: 0.6, tx: 0.2, y: 0 }],
      [0.75, {}]];
    case 'PASSE': return [
      [-0.35, {}], [-0.14, { qD: 0.6, jD: 0.8, tx: 0.1, ty: -0.2, aE: 0.7 }],
      [0, { qD: -0.55, jD: 0.2, tx: 0.1, ty: 0.15, aE: 0.8 }], [0.16, { qD: -0.95, jD: 0.15, ty: 0.25, aE: 0.6 }], [0.4, {}]];
    case 'CABECEIO': return [
      [-0.62, {}],
      [-0.42, { qE: -0.8, jE: 1.5, qD: -0.8, jD: 1.5, tx: 0.45, y: -0.25, oE: 0.9, oD: 0.9 }],
      [-0.18, { y: h * 0.75, tx: -0.45, hx: -0.4, oE: -0.9, oD: -0.9, aE: 1.0, aD: 1.0, jE: 1.1, jD: 0.7, cE: -0.8, cD: -0.8 }],
      [0, { y: h, tx: 0.45, hx: 0.6, oE: 0.5, oD: 0.5, aE: 1.3, aD: 1.3, jE: 0.6, jD: 0.6 }],
      [0.28, { y: h * 0.4, tx: 0.35, hx: 0.3, aE: 0.9, aD: 0.9 }],
      [0.48, { qE: -0.6, jE: 1.2, qD: -0.6, jD: 1.2, y: -0.18, tx: 0.3, aE: 0.5, aD: 0.5 }],
      [0.75, {}]];
    case 'DEFESA': {
      const voo: Pos = { rz: -d * 1.4, dx: d * 1.5, y: h, aE: 2.9, aD: 2.9, qE: d * 0.2, jE: 0.5 };
      const chao: Pos = { rz: -d * 1.55, dx: d * 2.2, y: 0.35, aE: 2.7, aD: 2.7, jE: 0.8, jD: 0.3 };
      return [[-0.55, {}],
        [-0.3, { qE: -0.6, jE: 1.2, qD: -0.6, jD: 1.2, y: -0.22, dx: -d * 0.15, tx: 0.3, aE: 0.8, aD: 0.8 }],
        [-0.14, { rz: -d * 0.6, dx: d * 0.5, y: h * 0.6, aE: 1.9, aD: 1.9, jE: 0.6, jD: 0.6 }],
        [0, voo], [0.28, chao], [9, chao]];
    }
    case 'QUEDA': return [
      [-0.12, {}],
      [0.08, { rx: 0.45, y: 0.45, oE: -1.6, oD: -2.2, aE: 1, aD: 0.6, qD: 0.9, jD: 1.3, dz: 0.3 }],
      [0.34, { rx: 1.5, y: 0.4, oE: -2.6, oD: -2.6, cE: -0.5, qD: 0.2, jE: 0.9, jD: 0.4, dz: 1.1 }],
      [0.6, { rx: 1.45, rz: 0.5, y: 0.45, oE: -0.4, oD: -0.4, aE: 0.6, jE: 1.8, qE: -0.8, hx: -0.3, dz: 1.4 }],
      [1.3, { rx: 1.5, rz: 0.9, y: 0.45, qE: -1.3, jE: 2.1, oE: -1.2, oD: -1.2, cE: -1.4, cD: -1.4, dz: 1.4 }],
      [2.3, { rx: 1.5, rz: 0.7, y: 0.45, qE: -1.1, jE: 1.9, dz: 1.4 }],
      [3.0, {}]];
    case 'CARRINHO': {
      const chao: Pos = { rx: -1.2, y: 0.12, qD: -0.45, jD: 0.05, qE: 0.3, jE: 1.9, oE: 0.9, aE: 1.3, aD: 0.8, tx: 0.3, hx: 0.4 };
      return [[-0.45, {}], [-0.22, { rx: -0.45, qD: -0.8, qE: 0.3, jE: 0.9, y: 0.05 }], [0, { ...chao, dz: 0.4 }], [0.45, { ...chao, dz: 1.3 }], [0.75, { rx: -0.4, y: 0.1, qE: -0.8, jE: 1.6, dz: 1.3 }], [1.05, {}]];
    }
  }
}

/** Anda pela cena inteira antes de gravar: acha cada gesto e o quadro em que a bola é tocada. */
function acharGestos(cena: Cena3D, fps: number): Map<string, Gesto[]> {
  const q = cena.quadros, mapa = new Map<string, Gesto[]>();
  const jog = (i: number, k: string) => q[i]!.jogadores.find((x) => `${x.slot.lado}${x.slot.indice}${x.saindo ?? ''}` === k);
  const chavesDeJogador = new Set(q.flatMap((e) => e.jogadores.map((x) => `${x.slot.lado}${x.slot.indice}${x.saindo ?? ''}`)));
  for (const k of chavesDeJogador) {
    const lista: Gesto[] = [];
    for (let i = 0; i < q.length; i++) {
      const acao = jog(i, k)?.acao;
      if (!acao || !['CHUTE', 'PASSE', 'CABECEIO', 'MERGULHO', 'CARRINHO'].includes(acao)) continue;
      let f = i; while (f + 1 < q.length && jog(f + 1, k)?.acao === acao) f++;
      const gol = jog(i, k)!.posicao === 'GOL';
      let tipo = acao as TipoDeGesto;
      if (acao === 'MERGULHO') tipo = gol ? 'DEFESA' : 'QUEDA';
      // O contato é quando a bola passa mais perto (na queda e no carrinho, o começo da ação).
      let contato = i, menor = Infinity;
      if (tipo === 'QUEDA') contato = i + 2;
      else if (tipo === 'CARRINHO') contato = i + 4;
      else for (let n = Math.max(0, i - 6); n <= Math.min(q.length - 1, f + (gol ? 14 : 6)); n++) {
        const x = jog(n, k); if (!x) continue;
        const d = Math.hypot((q[n]!.bola.x - x.pos.x) * L, (q[n]!.bola.y - x.pos.y) * C);
        if (d <= menor + 0.15) { contato = n; menor = Math.min(menor, d); }
      }
      const x = jog(contato, k) ?? jog(i, k)!;
      let lado = 1;
      if (tipo === 'DEFESA') {
        // Lado esquerdo/direito do goleiro em relação para onde ele olha.
        const olha = mundo(x.olhar).sub(mundo(x.pos)), rumo = Math.atan2(olha.x, olha.z);
        const fim = mundo(q[Math.min(q.length - 1, contato + 6)]!.bola).sub(mundo(jog(Math.max(0, i - 8), k)?.pos ?? x.pos));
        lado = fim.x * Math.cos(rumo) - fim.z * Math.sin(rumo) >= 0 ? 1 : -1;
      }
      const bolaY = q[contato]!.bolaAltura * 3.2;
      const alto = tipo === 'CABECEIO' ? Math.min(1.3, Math.max(0.55, bolaY - 1.6)) : tipo === 'DEFESA' ? Math.min(1.4, Math.max(0.5, bolaY)) : 0;
      lista.push({ tipo, contato, lado, alto });
      i = f;
    }
    if (lista.length) mapa.set(k, lista);
  }
  return mapa;
}

function locomocao(b: Boneco, j: JogadorNoQuadro, t: number, dt: number, perigo: boolean): Pos {
  const v = Math.hypot(j.vel.x * L, j.vel.y * C);
  if (j.acao === 'CORRENDO') {
    b.fase += dt * (8 + Math.min(6, v * 1.5));
    const s = Math.sin(b.fase), c = Math.cos(b.fase);
    return { qE: s * 0.95, qD: -s * 0.95, jE: 0.25 + Math.max(0, -c) * 1.6, jD: 0.25 + Math.max(0, c) * 1.6, oE: -s * 1.1, oD: s * 1.1, aE: 0.15, aD: 0.15, cE: -1.3, cD: -1.3, tx: 0.22, ty: s * 0.18, y: Math.abs(c) * 0.16 };
  }
  const r = Math.sin(t * 3 + b.rumo);
  if (j.posicao === 'GOL' && perigo) return { qE: -0.55, qD: -0.55, jE: 1.0, jD: 1.0, aE: 0.9, aD: 0.9, oE: -0.5, oD: -0.5, cE: -0.7, cD: -0.7, tx: 0.3, y: -0.14 + Math.abs(Math.sin(t * 9)) * 0.05 };
  return { aE: 0.1 + r * 0.03, aD: 0.1 + r * 0.03, cE: -0.25, cD: -0.25, y: r * 0.015 };
}

function comemoracao(t: number, autor: boolean): Pos {
  if (autor) {
    // Joelhada deslizando, braços abertos para a torcida.
    return { qE: 0.1, qD: 0.1, jE: 2.0, jD: 2.0, aE: 2.2, aD: 2.2, cE: -0.3, cD: -0.3, tx: -0.35, hx: -0.35, y: -0.3 + Math.abs(Math.sin(t * 6)) * 0.08 };
  }
  const p = Math.abs(Math.sin(t * 7));
  return { aE: 2.7, aD: 2.7, cE: -0.4 - p * 0.6, cD: -0.4 - p * 0.6, y: p * 0.6, jE: (1 - p) * 0.9, jD: (1 - p) * 0.9, qE: -(1 - p) * 0.4, qD: -(1 - p) * 0.4 };
}

function aplicar(b: Boneco) {
  const v = b.atual;
  b.corpo.rotation.set(v.rx, b.rumo, v.rz, 'YXZ');
  b.corpo.position.set(v.dx * Math.cos(b.rumo) + v.dz * Math.sin(b.rumo), v.y, -v.dx * Math.sin(b.rumo) + v.dz * Math.cos(b.rumo));
  b.tronco.rotation.set(v.tx, v.ty, 0); b.cabeca.rotation.x = v.hx;
  [['qE', 'jE', 'oE', 'aE', 'cE'], ['qD', 'jD', 'oD', 'aD', 'cD']].forEach(([q, j, o, a, c], i) => {
    b.q[i]!.rotation.x = v[q as Junta]; b.j[i]!.rotation.x = v[j as Junta];
    b.o[i]!.rotation.set(v[o as Junta], 0, (i ? 1 : -1) * v[a as Junta]); b.c[i]!.rotation.x = v[c as Junta];
  });
}

/** Junta a locomoção com o gesto em andamento (entra e sai aos poucos para não estalar). */
function animar(b: Boneco, j: JogadorNoQuadro, i: number, fps: number, gestos: Gesto[], quadros: EstadoQuadro[], autor: boolean, perigo: boolean) {
  const dt = 1 / fps, t = i / fps;
  let base = j.acao === 'COMEMORANDO' ? comemoracao(t, autor) : locomocao(b, j, t, dt, perigo);
  let peso = 0, gesto: Pos = {}, alvoDoGesto: number | null = null, atual: Gesto | null = null;
  for (const g of gestos) {
    const k = chaves(g), tau = (i - g.contato) / fps, ini = k[0]![0], fim = k[k.length - 1]![0];
    if (tau < ini || tau > fim) continue;
    atual = g; gesto = entre(k, tau);
    peso = Math.min(1, (tau - ini) / 0.12, Math.max(0, fim - tau) / 0.15);
  }
  const v = Math.hypot(j.vel.x * L, j.vel.y * C);
  const d = mundo(j.olhar).sub(mundo(j.pos));
  let alvo = j.acao === 'CORRENDO' && v > 0.02 ? Math.atan2(j.vel.x * L, j.vel.y * C) : Math.atan2(d.x, d.z);
  if (atual && (atual.tipo === 'CHUTE' || atual.tipo === 'PASSE')) {
    const para = mundo(quadros[Math.min(quadros.length - 1, atual.contato + 9)]!.bola).sub(mundo(j.pos));
    if (para.lengthSq() > 0.5) alvoDoGesto = Math.atan2(para.x, para.z);
  }
  if (alvoDoGesto !== null) alvo = alvoDoGesto;
  if (!atual || atual.tipo === 'CHUTE' || atual.tipo === 'PASSE') b.rumo += Math.atan2(Math.sin(alvo - b.rumo), Math.cos(alvo - b.rumo)) * Math.min(1, dt * 14);
  for (const n of JUNTAS) {
    const meta = (base[n] ?? 0) * (1 - peso) + (gesto[n] ?? 0) * peso;
    b.atual[n] += (meta - b.atual[n]) * (peso > 0.5 ? 0.85 : 0.35);
  }
  aplicar(b);
}

/** O próprio gramado em pixel art da Liga vira o chão; em volta, mata e torcida em blocos. */
function campo(cena: THREE.Scene, times: Dados['times']) {
  const tex = new THREE.CanvasTexture(cenario() as HTMLCanvasElement); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), basico(COR.mata)); fundo.rotation.x = -Math.PI / 2; fundo.position.y = -0.05; cena.add(fundo);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(27, 48), new THREE.MeshBasicMaterial({ map: tex })); chao.rotation.x = -Math.PI / 2; chao.position.z = -2.2; cena.add(chao);
  const caixa = (w: number, h: number, d: number, cor: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basico(cor)); m.position.set(x, y, z); cena.add(m); };
  for (const s of [-1, 1]) {
    const F = C / 2;
    for (const x of [-2.8, 2.8]) caixa(0.22, 2.7, 0.22, '#ffffff', x, 1.35, s * F);
    caixa(5.82, 0.22, 0.22, '#ffffff', 0, 2.7, s * F);
    const rede = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.6, 1.3, 14, 7, 3), new THREE.MeshBasicMaterial({ color: '#C9D3C4', wireframe: true, transparent: true, opacity: 0.35 }));
    rede.position.set(0, 1.3, s * (F + 0.7)); cena.add(rede);
    for (let i = -14; i <= 14; i += 2) caixa(0.25, 1.2, 0.25, COR.madeira, i, 0.6, s * (F + 2.6));
    caixa(29, 0.18, 0.12, COR.madeiraLuz, 0, 1.0, s * (F + 2.6));
    for (let fila = 0; fila < 3; fila++) {
      caixa(29, 0.5 + fila * 0.7, 1.3, COR.madeiraEscura, 0, (0.5 + fila * 0.7) / 2, s * (F + 3.8 + fila * 1.3));
      for (let i = 0; i < 20; i++) {
        const tm = (i * 7 + fila) % 3 === 0 ? times.visitante : times.mandante;
        const nome = `torcida-${s}-${fila}-${i}`;
        const b = criarBoneco({ ...visualDoJogador(tm.id, 'MEI', nome), numero: null }, null);
        b.raiz.position.set(-13.3 + i * 1.4 + (fila % 2) * 0.5, 0.5 + fila * 0.7, s * (F + 3.8 + fila * 1.3));
        b.corpo.rotation.y = s > 0 ? Math.PI : 0; b.o[0]!.rotation.z = i % 4 === 0 ? -2.6 : 0; b.o[1]!.rotation.z = i % 5 === 0 ? 2.6 : 0; b.raiz.scale.setScalar(0.75); cena.add(b.raiz);
      }
    }
  }
  const tons = [COR.mataMedia, COR.mataClara, COR.folha];
  for (let i = 0; i < 260; i++) {
    const lado = i % 2 ? 1 : -1;
    const x = i < 180 ? lado * (15 + ruido(i, 1, 3) * 16) : (ruido(i, 2, 3) - 0.5) * 60;
    const z = i < 180 ? (ruido(i, 3, 3) - 0.5) * 62 : lado * (29 + ruido(i, 4, 3) * 14);
    const r = 1.2 + ruido(i, 5, 3) * 1.5, c = tons[i % 3]!;
    caixa(0.4, 1.4, 0.4, COR.madeiraEscura, x, 0.7, z); caixa(r * 1.6, r, r * 1.6, c, x, 1.4 + r / 2, z); caixa(r, r * 0.7, r, tons[(i + 1) % 3]!, x, 1.4 + r + r * 0.35, z);
  }
}

export function montar(d: Dados) {
  redondo = !!d.redondo;
  const tela = document.createElement('canvas'); tela.width = 1080; tela.height = 1920; document.body.appendChild(tela);
  const g = tela.getContext('2d')!;
  // Metade da resolução, ampliada sem suavizar: mantém o ar de pixel art.
  const r = new THREE.WebGLRenderer({ antialias: redondo, preserveDrawingBuffer: true });
  r.setSize(redondo ? 1080 : 540, redondo ? 1920 : 960, false);
  const cena = new THREE.Scene(); cena.background = new THREE.Color(COR.mata);
  campo(cena, d.times);
  const bola = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, redondo ? 2 : 0), new THREE.MeshBasicMaterial({ color: '#ffffff' })); cena.add(bola);
  bola.add(new THREE.LineSegments(new THREE.EdgesGeometry(bola.geometry), new THREE.LineBasicMaterial({ color: COR.contorno })));
  const cubo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const rastro = Array.from({ length: 7 }, (_, n) => { const m = new THREE.Mesh(cubo, new THREE.MeshBasicMaterial({ color: COR.cal, transparent: true, opacity: 0.55 - n * 0.07 })); cena.add(m); return m; });
  const poeira = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(cubo, basico(COR.terrao)); m.visible = false; cena.add(m); return m; });
  const camera = new THREE.PerspectiveCamera(46, 1080 / 1920, 0.1, 200);
  const times = { mandante: d.times.mandante.id, visitante: d.times.visitante.id };
  const todos = d.cenas.map((c) => acharGestos(c, d.fps));
  // Depois de cada lance, o toque principal volta em câmera lenta, de perto.
  const lista = d.cenas.flatMap((c, n) => {
    const normal = c.quadros.map((_, i) => ({ n, i, replay: false }));
    const g = todos[n]!.get(c.protagonista)?.filter((x) => ['CHUTE', 'CABECEIO', 'QUEDA'].includes(x.tipo)).pop();
    if (!g) return normal;
    const de = Math.max(0, g.contato - 18), ate = Math.min(c.quadros.length - 2, g.contato + 30), passo = 0.33;
    return [...normal, ...Array.from({ length: Math.floor((ate - de) / passo) }, (_, k) => ({ n, i: de + k * passo, replay: true }))];
  });
  let montada = -1, bonecos = new Map<string, Boneco>(), gestos = new Map<string, Gesto[]>(), juiz: Boneco | null = null, cartao: THREE.Mesh | null = null;
  const foco = new THREE.Vector3(), olho = new THREE.Vector3();

  let emReplay = false;
  const desenhar = (quadro: number) => {
    const { n, i, replay } = lista[quadro]!, c = d.cenas[n]!, a0 = Math.floor(i), e = c.quadros[a0]!, seguinte = c.quadros[Math.min(c.quadros.length - 1, a0 + 1)]!, fr = i - a0, t = i / d.fps;
    const entre2 = (a: { x: number; y: number }, b: { x: number; y: number }) => mundo(a).lerp(mundo(b), fr);
    const sentido = c.ataque === 'mandante' ? -1 : 1;
    const nova = montada !== n || emReplay !== replay;
    emReplay = replay;
    if (nova) {
      montada = n;
      for (const b of bonecos.values()) cena.remove(b.raiz);
      if (juiz) cena.remove(juiz.raiz);
      bonecos = new Map(); juiz = null; cartao = null;
      gestos = todos[n]!;
    }
    const antes = c.quadros[0]!.placar.mandante + c.quadros[0]!.placar.visitante;
    const marcou = e.placar.mandante + e.placar.visitante > antes;
    const perigo = Math.abs(e.bola.y - (sentido < 0 ? 0 : 1)) < 0.4;
    for (const j of e.jogadores) {
      const chave = `${j.slot.lado}${j.slot.indice}${j.saindo ?? ''}`;
      let b = bonecos.get(chave);
      if (!b) {
        const tm = d.times[j.slot.lado];
        b = criarBoneco(visualDoJogador(tm.id, j.posicao, tm.nomes[j.slot.indice] ?? chave), tm.numeros[j.slot.indice] ?? null);
        const dd = mundo(j.olhar).sub(mundo(j.pos)); b.rumo = Math.atan2(dd.x, dd.z);
        bonecos.set(chave, b); cena.add(b.raiz);
      }
      const depois = seguinte.jogadores.find((x) => x.slot.lado === j.slot.lado && x.slot.indice === j.slot.indice && x.saindo === j.saindo);
      b.raiz.position.copy(entre2(j.pos, depois?.pos ?? j.pos));
      const autor = !!e.golDe && e.golDe.lado === j.slot.lado && e.golDe.indice === j.slot.indice;
      animar(b, j, i, d.fps, gestos.get(chave) ?? [], c.quadros, autor, perigo);
    }
    if (e.juiz) {
      if (!juiz) {
        juiz = criarBoneco({ ...visualDoJuiz(times, null, e.juiz.seed), numero: null }, null); cena.add(juiz.raiz);
        cartao = new THREE.Mesh(new THREE.BoxGeometry(2.4 * U, 3.4 * U, 0.6 * U), basico(COR.amarelo)); cartao.position.set(0, -3 * U, 0); juiz.c[1]!.add(cartao);
      }
      juiz.raiz.position.copy(mundo(e.juiz.pos));
      const dd = mundo(e.juiz.olhar).sub(mundo(e.juiz.pos)); juiz.rumo = Math.atan2(dd.x, dd.z);
      const correndo = Math.hypot(e.juiz.vel.x * L, e.juiz.vel.y * C) > 0.02;
      const sinal = e.juiz.acao !== 'CORRENDO' && e.juiz.acao !== 'PARADO';
      const pose: Pos = sinal ? { oD: -3.0, aD: 0.15, hx: -0.15 } : locomocao(juiz, { acao: correndo ? 'CORRENDO' : 'PARADO', vel: e.juiz.vel, posicao: 'MEI' } as JogadorNoQuadro, t, 1 / d.fps, false);
      for (const k of JUNTAS) juiz.atual[k] += ((pose[k] ?? 0) - juiz.atual[k]) * 0.35;
      aplicar(juiz);
      cartao!.visible = e.juiz.acao === 'CARTAO';
      if (e.juiz.cartao) (cartao!.material as THREE.MeshBasicMaterial).color.set(e.juiz.cartao === 'VERMELHO' ? '#D8322A' : COR.amarelo);
    }
    const posBola = (q: EstadoQuadro) => { const p = mundo(q.bola); p.y = 0.28 + q.bolaAltura * 3.2; return p; };
    const pb = posBola(e).lerp(posBola(seguinte), fr); bola.position.copy(pb); bola.rotation.set(t * 11, 0, t * 7);
    const veloz = !replay && a0 > 0 && pb.distanceTo(posBola(c.quadros[a0 - 1]!)) > 0.35;
    rastro.forEach((m, k) => { m.visible = veloz && i - k - 1 >= 0; if (m.visible) m.position.copy(posBola(c.quadros[a0 - k - 1]!)); });
    // Poeira nos carrinhos e nas quedas.
    let livre = 0;
    for (const [chave, gs] of gestos) for (const gs1 of gs) {
      const tau = (i - gs1.contato) / d.fps - (gs1.tipo === 'CARRINHO' ? 0 : 0.3);
      if ((gs1.tipo !== 'CARRINHO' && gs1.tipo !== 'QUEDA' && gs1.tipo !== 'DEFESA') || tau < 0 || tau > 0.6) continue;
      const b = bonecos.get(chave); if (!b) continue;
      const base = new THREE.Vector3(); b.tronco.getWorldPosition(base);
      for (let k = 0; k < 8 && livre < poeira.length; k++, livre++) {
        const m = poeira[livre]!, a = k * 2.4;
        m.visible = true; m.position.set(base.x + Math.cos(a) * tau * 2.2, 0.15 + Math.sin(tau / 0.6 * Math.PI) * (0.3 + (k % 3) * 0.2), base.z + Math.sin(a) * tau * 2.2); m.scale.setScalar(1.4 - tau * 1.8);
      }
    }
    for (; livre < poeira.length; livre++) poeira[livre]!.visible = false;

    const [alt, dist, lado] = c.bolaParada === 'PENALTI' ? [7, 12, 5.5] : c.bolaParada === 'FALTA_DIRETA' ? [9, 14.5, 3.5] : c.bolaParada === 'ESCANTEIO' ? [10, 14, 5] : c.bolaParada === 'FALTA' ? [9, 13, 4] : [13, 17, 3];
    const meta = mundo(e.bola);
    if (c.bolaParada === 'PENALTI') meta.z = sentido * 15;
    foco.lerp(meta, nova ? 1 : 0.1);
    olho.set(foco.x * 0.5 + lado, alt, foco.z - sentido * dist);
    camera.position.copy(olho);
    const golHa = marcou ? c.quadros.slice(0, a0).filter((q) => q.placar.mandante + q.placar.visitante > antes).length / d.fps : 9;
    if (golHa < 0.6) { camera.position.x += Math.sin(golHa * 70) * (0.6 - golHa) * 0.5; camera.position.y += Math.cos(golHa * 90) * (0.6 - golHa) * 0.4; }
    camera.lookAt(foco.x * 0.7, 0.8, foco.z + sentido * 0.5);
    const astro = replay ? bonecos.get(c.protagonista) : undefined;
    if (astro) {
      const p = astro.raiz.position, fora = p.x > 0 ? -1 : 1;
      camera.position.set(p.x + fora * 8, 4.6, p.z - sentido * 3.5);
      camera.lookAt(p.x, 1.1, p.z + sentido * 1.2);
    }
    // No replay, some quem fica na frente de quem está sendo mostrado.
    const linha = astro ? new THREE.Line3(camera.position.clone().setY(0), astro.raiz.position.clone()) : null, perto = new THREE.Vector3();
    for (const b of [...bonecos.values(), ...(juiz ? [juiz] : [])]) {
      const f = linha && b !== astro ? linha.closestPointToPointParameter(b.raiz.position, true) : 1;
      b.raiz.visible = !(f < 0.85 && linha!.at(f, perto).distanceTo(b.raiz.position) < 1.8);
    }
    r.render(cena, camera);
    g.imageSmoothingEnabled = false;
    g.drawImage(r.domElement, 0, 0, 1080, 1920);
    const pin = new Pincel(g);
    desenharTabuaDoPlacar(pin, COLUNAS / 2, 8, 1, times, e.placar, FONTE_DISPLAY);
    pin.r(COLUNAS / 2 - 14, 46, 28, 14, COR.mata); pin.texto(`${e.minuto}'`, COLUNAS / 2, 53, 10, FONTE_TEXTO, COR.amarelo, { peso: 700 });
    pin.tabua(COLUNAS / 2 - 62, 418, 124, 24); pin.texto(replay ? 'REPLAY' : c.titulo, COLUNAS / 2, 430.5, 15, FONTE_DISPLAY, COR.placa, { peso: 400 });
    const letreiro = marcou ? 'GOOOL!' : e.destaque ? ({ DEFESA: 'DEFENDEU!', FORA: 'PRA FORA!', BLOQUEIO: 'NA BARREIRA!', DESARME: 'DESARME!', FALTA: 'FALTA!' } as Record<string, string>)[e.destaque.tipo] : undefined;
    if (letreiro) pin.texto(letreiro, COLUNAS / 2, 100, letreiro.length > 9 ? 38 : 50, FONTE_DISPLAY, COR.amarelo, { contorno: COR.contorno, peso: 400 });
    return tela.toDataURL('image/jpeg', 0.92);
  };
  return Object.assign(desenhar, { total: lista.length });
}

export async function preparar(d: Dados) {
  for (const [familia, url, peso] of [['Jersey 10', jersey, '400'], ['Pixelify Sans', pixelify, '700']] as const) {
    const f = new FontFace(familia, `url(${url})`, { weight: peso }); document.fonts.add(await f.load());
  }
  return montar(d);
}
(window as any).preparar = preparar;
