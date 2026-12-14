import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// POC: cena 3D (three.js) com o visual da Liga, lendo os mesmos EstadoQuadro do desenho 2D.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import jersey from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import pixelify from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';
import type { TimeId } from '@liga/shared';
import { cenario } from '../src/cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharTabuaDoPlacar, visualDoJogador } from '../src/desenho.js';
import { escudo } from '../src/escudos.js';
import { visualDoJuiz } from '../src/juiz.js';
import { COLUNAS, COR, Pincel, ruido } from '../src/pixel.js';
import { corDoNumero, pontosDoNumero, sprite, type Pose, type Visual } from '../src/sprites.js';
import type { EstadoQuadro, JogadorNoQuadro } from '../src/timeline.js';

type TimeNaCena = { id: TimeId; nomes: string[]; numeros: (number | null)[] };
export interface Cena3D { titulo: string; ataque: 'mandante' | 'visitante'; bolaParada: string | null; protagonista: string; quadros: EstadoQuadro[] }
export interface Dados {
  cenas: Cena3D[];
  redondo?: boolean;
  refinado?: boolean;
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
let refinado = false;

// ---------- Boneco refinado: peças modeladas, luz de verdade e contorno de desenho ----------
const DEGRAUS = (() => { const t = new THREE.DataTexture(new Uint8Array([105, 150, 215, 255, 255]), 5, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const toons = new Map<string, THREE.MeshToonMaterial>();
const toon = (cor: string) => { let m = toons.get(cor); if (!m) { m = new THREE.MeshToonMaterial({ color: cor, gradientMap: DEGRAUS }); toons.set(cor, m); } return m; };
const CONTORNO_3D = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * 0.028, 1.0); }',
  fragmentShader: 'void main(){ gl_FragColor = vec4(0.09, 0.06, 0.04, 1.0); }',
});
let comContorno = true;
function peca(mae: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, contorno = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = comContorno; m.receiveShadow = false; mae.add(m);
  if (contorno && comContorno) m.add(new THREE.Mesh(geo, CONTORNO_3D));
  return m;
}
// Geometrias e texturas repetidas são criadas uma vez só (torcida e 23 Bonecos usam as mesmas).
const guardadas = new Map<string, unknown>();
const uma = <T,>(chave: string, criar: () => T) => { let v = guardadas.get(chave) as T | undefined; if (!v) { v = criar(); guardadas.set(chave, v); } return v; };
/** A torcida, vista de longe, usa menos faces. */
const lados = (n: number) => (comContorno ? n : Math.ceil(n / 2.5));
const esfera = (r: number) => uma(`e${r}|${comContorno}`, () => new THREE.SphereGeometry(r, lados(18), lados(14)));
const capsula = (r: number, h: number) => uma(`c${r}|${h}|${comContorno}`, () => new THREE.CapsuleGeometry(r, h, lados(4), lados(12)));
/** Perfil girado em torno do eixo: tronco, calção, meião. */
const torno = (pontos: [number, number][]) => uma(`t${pontos.join()}|${comContorno}`, () => new THREE.LatheGeometry(pontos.map(([r, y]) => new THREE.Vector2(r, y)), lados(20)));
const cilindro = (r: number, h: number) => uma(`i${r}|${h}|${comContorno}`, () => new THREE.CylinderGeometry(r, r, h, lados(16)));

function textura(w: number, h: number, pintar: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** A camisa: u = 0 e 1 nas costas (número), u = 0,5 no peito (escudo). */
function camisaPintada(v: Visual, time: TimeId | null, numero: number | null) {
  return textura(512, 256, (g) => {
    g.fillStyle = v.camisa; g.fillRect(0, 0, 512, 256);
    g.fillStyle = v.detalhe;
    const m = v.modelo ?? 'CLASSICA';
    if (m === 'CLASSICA') g.fillRect(0, 128, 512, 34);
    else if (m === 'LISTRAS_VERTICAIS') for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 30, 256);
    else if (m === 'LISTRAS_HORIZONTAIS') for (let y = 20; y < 256; y += 56) g.fillRect(0, y, 512, 26);
    else if (m === 'FAIXA_DIAGONAL') { g.beginPath(); g.moveTo(180, 0); g.lineTo(240, 0); g.lineTo(350, 256); g.lineTo(290, 256); g.fill(); }
    else if (m === 'MEIO_A_MEIO') g.fillRect(128, 0, 128, 256);
    g.fillRect(0, 0, 512, 14); // gola
    if (time) { g.imageSmoothingEnabled = false; g.drawImage(escudo(time) as HTMLCanvasElement, 280, 52, 52, 60); }
    if (numero !== null) {
      g.font = '150px "Jersey 10"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round';
      g.strokeStyle = '#17100a'; g.fillStyle = '#ffffff';
      for (const x of [0, 512]) { g.strokeText(String(numero), x, 104); g.fillText(String(numero), x, 104); }
    }
  });
}

/** Rosto pintado numa casca colada na frente da cabeça. */
function rosto(cabelo: string, feminino: boolean) {
  return textura(256, 256, (g) => {
    for (const x of [76, 180]) {
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, 128, 23, 29, 0, 0, 7); g.fill();
      g.fillStyle = '#24170e'; g.beginPath(); g.ellipse(x, 133, 15, 21, 0, 0, 7); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 6, 123, 7, 0, 7); g.fill();
      g.strokeStyle = cabelo; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 22, 88); g.quadraticCurveTo(x, 76, x + 22, 88); g.stroke();
      if (feminino) { g.strokeStyle = '#24170e'; g.lineWidth = 6; const d = x < 128 ? -1 : 1; g.beginPath(); g.moveTo(x + d * 20, 110); g.lineTo(x + d * 33, 98); g.stroke(); }
      g.fillStyle = 'rgba(214,84,72,0.28)'; g.beginPath(); g.ellipse(x + (x < 128 ? -14 : 14), 176, 20, 12, 0, 0, 7); g.fill();
    }
    g.strokeStyle = '#7a2f24'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(108, 188); g.quadraticCurveTo(128, 204, 148, 188); g.stroke();
  });
}

function cabelos(mae: THREE.Group, v: Visual, y: number) {
  const m = toon(v.cabelo), p = v.penteado ?? 'CURTO', R = 0.47;
  if (p === 'CARECA') return;
  const calota = (abre: number, r: number, inclina: number) => { const c = peca(mae, uma(`k${r}|${abre}|${comContorno}`, () => new THREE.SphereGeometry(r, lados(22), lados(12), 0, Math.PI * 2, 0, Math.PI * abre)), m, 0, y, -0.01); c.rotation.x = inclina; return c; };
  if (p === 'BLACK') { const b = peca(mae, esfera(0.56), m, 0, y + 0.2, -0.12); b.scale.set(1.08, 0.95, 1); return; }
  if (p === 'MOICANO') { calota(0.3, R + 0.005, -0.5); for (let k = 0; k < 6; k++) { const a = -0.9 + k * 0.42; peca(mae, esfera(0.12 - Math.abs(k - 2.5) * 0.008), m, 0, y + Math.cos(a) * 0.5, -Math.sin(a) * 0.5); } return; }
  calota(0.5, R + 0.01, -0.62);
  for (const [x, dy, z, r] of [[-0.19, 0.34, 0.27, 0.17], [0.03, 0.39, 0.27, 0.18], [0.22, 0.34, 0.25, 0.15]] as const) peca(mae, esfera(r), m, x, y + dy, z, false).scale.set(1.15, 0.62, 0.9);
  if (p === 'RABO' || p === 'TRANCADO') { for (let k = 0; k < (p === 'RABO' ? 3 : 5); k++) peca(mae, esfera(0.17 - k * 0.02), m, 0, y + 0.1 - k * 0.17, -0.5 - (p === 'RABO' ? k * 0.05 : 0)); }
  if (p === 'SOLTO') { peca(mae, capsula(0.3, 0.3), m, 0, y - 0.22, -0.24).scale.set(1.35, 1, 0.7); }
}

function criarRefinado(v: Visual, numero: number | null, time: TimeId | null): Boneco {
  const raiz = new THREE.Group(), corpo = new THREE.Group(); raiz.add(corpo);
  const sombra = new THREE.Mesh(uma('sombra', () => new THREE.CircleGeometry(0.44, 24)), sombraMat); sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.035; raiz.add(sombra);
  const grupo = (mae: THREE.Object3D, x: number, y: number) => { const g = new THREE.Group(); g.position.set(x, y, 0); mae.add(g); return g; };
  const pele = toon(v.pele), calcao = toon(v.calcao), meiao = toon(v.meiao), camisa = toon(v.camisa), chuteira = toon('#1d1a18'), branco = toon('#f4f1e6');
  const goleiro = v.itens?.LUVA;
  const tronco = grupo(corpo, 0, 4 * U);
  const blusa = peca(tronco, torno([[0, -0.04], [0.33, -0.02], [0.32, 0.18], [0.36, 0.42], [0.37, 0.6], [0.29, 0.73], [0.12, 0.8], [0, 0.81]]), uma(`s${v.camisa}|${v.detalhe}|${v.modelo}|${time}|${numero}`, () => new THREE.MeshToonMaterial({ map: camisaPintada(v, time, numero), gradientMap: DEGRAUS })));
  blusa.scale.z = 0.74; blusa.rotation.y = Math.PI; // a costura da textura fica nas costas
  peca(tronco, capsula(0.11, 0.08), pele, 0, 0.82, 0, false);
  const cabeca = grupo(tronco, 0, 5 * U);
  peca(cabeca, esfera(0.46), pele, 0, 0.47, 0);
  const cara = new THREE.Mesh(uma(`f|${comContorno}`, () => new THREE.SphereGeometry(0.466, lados(20), lados(14), Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.28, Math.PI * 0.5)), uma(`r${v.cabelo}|${v.boneco}`, () => new THREE.MeshToonMaterial({ map: rosto(v.cabelo, v.boneco === 'FEMININO'), transparent: true, gradientMap: DEGRAUS })));
  cara.position.y = 0.47; cara.rotation.y = 0; cabeca.add(cara);
  for (const x of [-0.45, 0.45]) peca(cabeca, esfera(0.08), pele, x, 0.42, -0.09, false).scale.set(0.6, 1, 0.8);
  peca(cabeca, esfera(0.065), pele, 0, 0.39, 0.47);
  cabelos(cabeca, v, 0.47);
  const q: THREE.Group[] = [], j: THREE.Group[] = [], o: THREE.Group[] = [], c: THREE.Group[] = [];
  for (const x of [-0.19, 0.19]) {
    const quadril = grupo(corpo, x, 4 * U);
    peca(quadril, torno([[0, 0.1], [0.19, 0.06], [0.185, -0.1], [0.17, -0.2], [0, -0.21]]), calcao);
    peca(quadril, capsula(0.105, 0.1), pele, 0, -0.24, 0);
    peca(quadril, cilindro(0.176, 0.035), toon(v.detalhe), 0, -0.16, 0, false);
    const joelho = grupo(quadril, 0, -2 * U);
    peca(joelho, torno([[0, 0.03], [0.11, 0.01], [0.12, -0.1], [0.095, -0.22], [0, -0.23]]), meiao);
    peca(joelho, cilindro(0.119, 0.045), branco, 0, -0.035, 0, false);
    const pe = peca(joelho, capsula(0.11, 0.14), chuteira, 0, -0.24, 0.07); pe.rotation.x = Math.PI / 2; pe.scale.set(1.05, 1, 0.85);
    peca(joelho, uma('listra', () => new THREE.BoxGeometry(0.03, 0.02, 0.2)), branco, x > 0 ? 0.11 : -0.11, -0.23, 0.07, false);
    q.push(quadril); j.push(joelho);
  }
  for (const x of [-0.44, 0.44]) {
    const ombro = grupo(tronco, x, 4 * U);
    peca(ombro, capsula(0.115, 0.1), camisa, 0, -0.08, 0);
    peca(ombro, cilindro(0.119, 0.05), toon(v.detalhe), 0, -0.14, 0, false);
    peca(ombro, capsula(0.082, 0.12), pele, 0, -0.23, 0);
    const cotovelo = grupo(ombro, 0, -2 * U);
    peca(cotovelo, capsula(0.078, 0.13), goleiro ? camisa : pele, 0, -0.09, 0);
    peca(cotovelo, esfera(goleiro ? 0.14 : 0.1), goleiro ? toon(goleiro) : pele, 0, -0.25, 0);
    o.push(ombro); c.push(cotovelo);
  }
  return { raiz, corpo, tronco, cabeca, q, j, o, c, fase: 0, rumo: 0, atual: Object.fromEntries(JUNTAS.map((k) => [k, 0])) as Record<Junta, number> };
}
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

function criarBoneco(v: Visual, numero: number | null, time: TimeId | null = null): Boneco {
  if (refinado) return criarRefinado(v, numero, time);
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

/** Mesmo desenho do campo da Liga (faixas, terrão, cal), pintado liso e em alta resolução. */
function gramado() {
  const E = 6, c = document.createElement('canvas'); c.width = COLUNAS * E; c.height = 480 * E;
  const g = c.getContext('2d')!; g.scale(E, E);
  g.fillStyle = COR.mata; g.fillRect(0, 0, COLUNAS, 480);
  const X = 18, Y = 62, W = 234, H = 400;
  for (let y = 0; y < H; y += 40) { g.fillStyle = (y / 40) % 2 ? COR.gramaFaixa : COR.grama; g.fillRect(X - 8, Y + y, W + 16, 40); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,210,0.09)' : 'rgba(10,40,10,0.12)'; g.fillRect(X + ruido(i, 1, 21) * W, Y + ruido(i, 2, 21) * H, 0.35, 1.6 + ruido(i, 3, 21)); }
  for (const [cx, cy, rx, ry] of [[X + W / 2, Y + 16, 36, 20], [X + W / 2, Y + H - 16, 36, 20], [X + W / 2, Y + H / 2, 28, 18]] as const) {
    for (let i = 0; i < 260; i++) {
      const a = ruido(i, 4, cy) * 6.29, d = Math.sqrt(ruido(i, 5, cy));
      const x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry, r = 3 + ruido(i, 6, cy) * 4;
      const m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, 'rgba(168,93,55,0.55)'); m.addColorStop(1, 'rgba(168,93,55,0)');
      g.fillStyle = m; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  g.strokeStyle = COR.cal; g.lineWidth = 1.2; g.strokeRect(X, Y, W, H);
  g.beginPath(); g.moveTo(X, Y + H / 2); g.lineTo(X + W, Y + H / 2); g.moveTo(X + W / 2 + 33, Y + H / 2); g.arc(X + W / 2, Y + H / 2, 33, 0, 7); g.stroke();
  for (const topo of [true, false]) {
    const y0 = topo ? Y : Y + H, s = topo ? 1 : -1;
    g.strokeRect(X + W * 0.25, Math.min(y0, y0 + s * 48), W * 0.5, 48); g.strokeRect(X + W * 0.37, Math.min(y0, y0 + s * 18), W * 0.26, 18);
    g.fillStyle = COR.cal; g.beginPath(); g.arc(X + W / 2, y0 + s * 34, 1.3, 0, 7); g.fill();
  }
  return c;
}


type Redes = { malha: THREE.Mesh; base: Float32Array; lado: number }[];

/** Funde as malhas paradas por material: menos chamadas de desenho, mesma imagem. */
function fundir(cena: THREE.Scene, grupo: THREE.Group) {
  grupo.updateMatrixWorld(true);
  const lotes = new Map<string, { mat: THREE.Material; sombra: boolean; geos: THREE.BufferGeometry[] }>();
  grupo.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const mat = m.material as THREE.MeshBasicMaterial;
    const k = `${mat.type}|${mat.map?.uuid ?? mat.color?.getHexString() ?? ''}|${mat.transparent}|${mat.side}|${m.castShadow}`;
    const lote = lotes.get(k) ?? { mat, sombra: m.castShadow, geos: [] }; lotes.set(k, lote);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const nome of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) g.deleteAttribute(nome);
    lote.geos.push(g.applyMatrix4(m.matrixWorld));
  });
  for (const { mat, sombra, geos } of lotes.values()) { const m = new THREE.Mesh(mergeGeometries(geos)!, mat); m.castShadow = sombra; m.matrixAutoUpdate = false; cena.add(m); }
}

/** O que faz um campo de várzea: bandeirinha, placa, bar, banco, moita, pedra e tufo de grama. */
function varzea(g: THREE.Group, times: Dados['times']) {
  const F = C / 2, lisa = (cor: string) => toon(cor);
  const bloco = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => peca(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z, false);
  const placa = (texto: string, fundo: string, tinta: string) => new THREE.MeshBasicMaterial({ map: textura(512, 96, (p) => {
    p.fillStyle = '#4a2f1d'; p.fillRect(0, 0, 512, 96); p.fillStyle = fundo; p.fillRect(8, 8, 496, 80);
    p.font = '68px "Jersey 10"'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = tinta; p.fillText(texto, 256, 52);
  }) });
  comContorno = false;
  const placas = [placa('VARZEÃO DA MATA', '#f2b705', '#2a1a0e'), placa('BAR DO CAMPINHO', '#f4ead2', '#8a2f1f'), placa('TEMPORADA 2', '#2f7d5c', '#fff6dc')];
  const cores = ['#f2b705', '#d8322a', '#f4f1e6', '#3fae9a', '#2f6fd0'];
  const bandeira = new THREE.ConeGeometry(0.2, 0.46, 3);
  const varal = (a: THREE.Vector3, b: THREE.Vector3) => {
    const curva = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(Math.min(a.y, b.y) - 0.9), b);
    peca(g, new THREE.TubeGeometry(curva, 30, 0.018, 4), lisa('#2a1a0e'), 0, 0, 0, false);
    const n = Math.floor(a.distanceTo(b) / 0.55);
    for (let i = 1; i < n; i++) { const p = curva.getPoint(i / n); const m = peca(g, bandeira, lisa(cores[i % cores.length]!), p.x, p.y - 0.24, p.z, false); m.rotation.x = Math.PI; m.scale.z = 0.15; m.rotation.y = a.x === b.x ? Math.PI / 2 : 0; }
  };
  for (const s of [-1, 1]) {
    const z = s * (F + 2.45);
    for (let i = 0; i < 3; i++) { const m = bloco(5.2, 0.95, 0.12, placas[(i + (s > 0 ? 1 : 0)) % 3]!, -8.4 + i * 8.4, 0.55, z); if (s > 0) m.rotation.y = Math.PI; }
    for (const x of [-14.4, -4.8, 4.8, 14.4]) peca(g, new THREE.CylinderGeometry(0.09, 0.11, 5.2, 8), lisa('#5a3a24'), x, 2.6, s * (F + 3), true);
    for (const [a, b] of [[-14.4, -4.8], [-4.8, 4.8], [4.8, 14.4]] as const) varal(new THREE.Vector3(a, 5.1, s * (F + 3)), new THREE.Vector3(b, 5.1, s * (F + 3)));
  }
  // Bandeirinhas de escanteio.
  for (const x of [-L / 2, L / 2]) for (const z of [-F, F]) {
    peca(g, new THREE.CylinderGeometry(0.04, 0.04, 1.5, 8), lisa('#f4f1e6'), x, 0.75, z);
    bloco(0.5, 0.32, 0.03, lisa('#f2b705'), x + 0.27, 1.34, z);
  }
  // Bancos de reserva e o bar, nas laterais.
  for (const [z, id] of [[-7, times.mandante.id], [7, times.visitante.id]] as const) {
    const x = -L / 2 - 2.2;
    bloco(0.9, 0.14, 5, lisa('#8a5a36'), x, 0.6, z); for (const dz of [-2.2, 2.2]) bloco(0.7, 0.55, 0.16, lisa('#5a3a24'), x, 0.28, z + dz);
    bloco(1.8, 0.12, 5.6, lisa(visualDoJogador(id, 'MEI', 'banco').camisa), x - 0.3, 2.6, z); for (const dz of [-2.7, 2.7]) bloco(0.14, 2.6, 0.14, lisa('#5a3a24'), x - 1, 1.3, z + dz);
  }
  const bx = L / 2 + 3.4;
  for (const z of [-4, 9]) {
    bloco(2.6, 2.3, 4, lisa(z < 0 ? '#e8d9b0' : '#c96f4a'), bx, 1.15, z);
    for (const k of [-1, 1]) { const t = bloco(1.9, 0.14, 4.6, lisa('#a8452f'), bx + k * 0.8, 2.75, z); t.rotation.z = -k * 0.42; }
    bloco(0.1, 1, 2.2, lisa('#3a2517'), bx - 1.32, 1.35, z);
    const m = bloco(0.08, 0.6, 3.2, placas[1]!, bx - 1.36, 2.2, z); m.rotation.y = 0; 
  }
  // Moitas, pedras e tufos na beirada do campo.
  const moita = new THREE.IcosahedronGeometry(1, 1), pedra = new THREE.DodecahedronGeometry(1, 0), folha = new THREE.ConeGeometry(0.05, 0.34, 4);
  for (let i = 0; i < 90; i++) {
    const lado = i % 2 ? 1 : -1, x = lado * (L / 2 + 1.1 + ruido(i, 7, 9) * 2.4), z = (ruido(i, 8, 9) - 0.5) * 44, r = 0.2 + ruido(i, 9, 9) * 0.45;
    const m = peca(g, i % 7 === 0 ? pedra : moita, lisa(i % 7 === 0 ? '#8d8a7d' : [COR.mataMedia, COR.mataClara, COR.folha][i % 3]!), x, r * 0.5, z, false); m.scale.set(r, r * 0.75, r);
  }
  for (let i = 0; i < 700; i++) {
    const x = (ruido(i, 10, 4) - 0.5) * (L + 2), z = (ruido(i, 11, 4) - 0.5) * (C + 3);
    if (Math.abs(x) < L / 2 - 0.3 && Math.abs(z) < F - 0.3) continue;
    for (const k of [-1, 0, 1]) peca(g, folha, lisa(k ? COR.folha : COR.mataClara), x + k * 0.08, 0.15, z + k * 0.03, false).rotation.z = -k * 0.35;
  }
  comContorno = true;
}

/** O próprio gramado em pixel art da Liga vira o chão; em volta, mata e torcida em blocos. */
function campo(palco: THREE.Scene, times: Dados['times']): Redes {
  const redes: Redes = [], cena = new THREE.Group();
  const tex = new THREE.CanvasTexture(refinado ? gramado() : (cenario() as HTMLCanvasElement)); if (!refinado) tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), basico(COR.mata)); fundo.rotation.x = -Math.PI / 2; fundo.position.y = -0.05; cena.add(fundo);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(27, 48), new THREE.MeshBasicMaterial({ map: tex })); chao.rotation.x = -Math.PI / 2; chao.position.z = -2.2; cena.add(chao);
  const caixa = (w: number, h: number, d: number, cor: string, x: number, y: number, z: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basico(cor)); m.position.set(x, y, z); cena.add(m); };
  for (const s of [-1, 1]) {
    const F = C / 2;
    if (refinado) {
      for (const x of [-2.8, 2.8]) peca(cena, new THREE.CylinderGeometry(0.12, 0.12, 2.75, 16), toon('#ffffff'), x, 1.37, s * F);
      peca(cena, new THREE.CylinderGeometry(0.12, 0.12, 5.84, 16), toon('#ffffff'), 0, 2.72, s * F).rotation.z = Math.PI / 2;
    } else {
      for (const x of [-2.8, 2.8]) caixa(0.22, 2.7, 0.22, '#ffffff', x, 1.35, s * F);
      caixa(5.82, 0.22, 0.22, '#ffffff', 0, 2.7, s * F);
    }
    const rede = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.6, 1.3, 22, 11, 3), new THREE.MeshBasicMaterial({ color: '#C9D3C4', wireframe: true, transparent: true, opacity: 0.35 }));
    rede.position.set(0, 1.3, s * (F + 0.7)); palco.add(rede);
    redes.push({ malha: rede, base: (rede.geometry.attributes.position!.array as Float32Array).slice(), lado: s });
    for (let i = -14; i <= 14; i += 2) caixa(0.25, 1.2, 0.25, COR.madeira, i, 0.6, s * (F + 2.6));
    caixa(29, 0.18, 0.12, COR.madeiraLuz, 0, 1.0, s * (F + 2.6));
    for (let fila = 0; fila < 3; fila++) {
      caixa(29, 0.5 + fila * 0.7, 1.3, COR.madeiraEscura, 0, (0.5 + fila * 0.7) / 2, s * (F + 3.8 + fila * 1.3));
      for (let i = 0; i < 20; i++) {
        const tm = (i * 7 + fila) % 3 === 0 ? times.visitante : times.mandante;
        const nome = `torcida-${s}-${fila}-${i}`;
        comContorno = false;
        const b = criarBoneco({ ...visualDoJogador(tm.id, 'MEI', nome), numero: null }, null);
        comContorno = true;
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
    if (refinado) {
      comContorno = false;
      peca(cena, new THREE.CylinderGeometry(0.18, 0.26, 1.6, 8), toon(COR.madeiraEscura), x, 0.8, z, false);
      for (const [dx, dy, dz, k] of [[0, 1.6, 0, 1], [0.6, 1.2, 0.3, 0.7], [-0.6, 1.3, -0.2, 0.72], [0, 2.4, 0, 0.66]] as const) peca(cena, new THREE.IcosahedronGeometry(r * k * 0.72, 1), toon(tons[(i + Math.round(dy)) % 3]!), x + dx * r, 0.6 + dy * r * 0.8, z + dz * r, false);
      comContorno = true;
      continue;
    }
    caixa(0.4, 1.4, 0.4, COR.madeiraEscura, x, 0.7, z); caixa(r * 1.6, r, r * 1.6, c, x, 1.4 + r / 2, z); caixa(r, r * 0.7, r, tons[(i + 1) % 3]!, x, 1.4 + r + r * 0.35, z);
  }
  if (refinado) { varzea(cena, times); fundir(palco, cena); } else palco.add(...cena.children);
  return redes;
}

export function montar(d: Dados) {
  redondo = !!(d.redondo || d.refinado);
  refinado = !!d.refinado;
  const tela = document.createElement('canvas'); tela.width = 1080; tela.height = 1920; document.body.appendChild(tela);
  const g = tela.getContext('2d')!;
  // Metade da resolução, ampliada sem suavizar: mantém o ar de pixel art.
  const r = new THREE.WebGLRenderer({ antialias: redondo, preserveDrawingBuffer: true });
  r.setSize(redondo ? 1080 : 540, redondo ? 1920 : 960, false);
  const cena = new THREE.Scene(); cena.background = new THREE.Color(COR.mata);
  const redes = campo(cena, d.times);
  if (refinado) {
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    cena.add(new THREE.HemisphereLight('#fff6e0', '#4c6a3c', 1.55));
    const sol = new THREE.DirectionalLight('#ffe3ad', 1.9); sol.position.set(12, 24, 8); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -18, right: 18, top: 24, bottom: -24 }); cena.add(sol);
    const fundoDeLuz = new THREE.DirectionalLight('#bfe4ff', 1.1); fundoDeLuz.position.set(-10, 9, -20); cena.add(fundoDeLuz);
    cena.fog = new THREE.Fog('#24402c', 34, 72);
    const chaoDaSombra = new THREE.Mesh(new THREE.PlaneGeometry(27, 48), new THREE.ShadowMaterial({ opacity: 0.24 }));
    chaoDaSombra.rotation.x = -Math.PI / 2; chaoDaSombra.position.y = 0.02; chaoDaSombra.receiveShadow = true; cena.add(chaoDaSombra);
  }
  const bola = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, redondo ? 2 : 0), new THREE.MeshBasicMaterial({ color: '#ffffff' })); cena.add(bola);
  if (refinado) {
    bola.geometry = new THREE.SphereGeometry(0.3, 24, 18); bola.castShadow = true;
    bola.material = new THREE.MeshToonMaterial({ gradientMap: DEGRAUS, map: textura(512, 256, (p) => {
      p.fillStyle = '#ffffff'; p.fillRect(0, 0, 512, 256); p.fillStyle = '#1b1b1b';
      for (const [x, y] of [[0, 128], [128, 62], [128, 194], [256, 128], [384, 62], [384, 194], [512, 128], [256, 8], [256, 248]] as const) { p.beginPath(); for (let k = 0; k < 5; k++) p.lineTo(x + Math.cos(k * 1.2566) * 34, y + Math.sin(k * 1.2566) * 34); p.fill(); }
    }) });
    bola.add(new THREE.Mesh(bola.geometry, CONTORNO_3D));
  } else bola.add(new THREE.LineSegments(new THREE.EdgesGeometry(bola.geometry), new THREE.LineBasicMaterial({ color: COR.contorno })));
  const cubo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const rastro = Array.from({ length: 7 }, (_, n) => { const m = new THREE.Mesh(cubo, new THREE.MeshBasicMaterial({ color: COR.cal, transparent: true, opacity: 0.55 - n * 0.07 })); cena.add(m); return m; });
  const bolinha = new THREE.IcosahedronGeometry(0.13, 1), nuvem = new THREE.MeshBasicMaterial({ color: '#d9a878', transparent: true, opacity: 0.6, depthWrite: false });
  const confete = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.26), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 260); confete.frustumCulled = false; confete.visible = false; cena.add(confete);
  const eixo = new THREE.Object3D(), corConfete = new THREE.Color();
  for (let k = 0; k < 260; k++) confete.setColorAt(k, corConfete.set(['#f2b705', '#ffffff', '#3fae9a', '#d8322a'][k % 4]!));
  const estrela = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.55, 8, 1), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, depthWrite: false, side: THREE.DoubleSide })); estrela.visible = false; cena.add(estrela);
  const poeira = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(refinado ? bolinha : cubo, refinado ? nuvem : basico(COR.terrao)); m.visible = false; cena.add(m); return m; });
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
        const vis = visualDoJogador(tm.id, j.posicao, tm.nomes[j.slot.indice] ?? chave);
        if (refinado && j.posicao === 'GOL') vis.itens = { LUVA: '#f4f1e6', ...vis.itens };
        b = criarBoneco(vis, tm.numeros[j.slot.indice] ?? null, tm.id);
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
    if (refinado) {
      // Rede estufa onde a bola entrou.
      for (const rd of redes) {
        const a = rd.malha.geometry.attributes.position!, v = a.array as Float32Array; v.set(rd.base);
        if (golHa < 1.4 && rd.lado === sentido) {
          const forca = 0.9 * Math.exp(-golHa * 2.5) * Math.cos(golHa * 14), bx = pb.x, by = pb.y - 1.3;
          for (let k = 0; k < v.length; k += 3) if (v[k + 2]! * rd.lado > 0.3) v[k + 2]! += rd.lado * forca * Math.exp(-((v[k]! - bx) ** 2 + (v[k + 1]! - by) ** 2) / 1.6);
        }
        a.needsUpdate = true;
      }
      confete.visible = golHa < 2.6;
      if (confete.visible) {
        for (let k = 0; k < 260; k++) {
          const t0 = golHa, x = (ruido(k, 1, 5) - 0.5) * 12, z = sentido * (C / 2) - sentido * ruido(k, 2, 5) * 6;
          eixo.position.set(x + Math.sin(t0 * 3 + k) * 0.35, Math.max(0.05, 1.5 + ruido(k, 3, 5) * 3.5 - t0 * (0.8 + ruido(k, 4, 5))), z);
          eixo.rotation.set(t0 * 6 + k, t0 * 4 + k * 2, k); eixo.updateMatrix(); confete.setMatrixAt(k, eixo.matrix);
        }
        confete.instanceMatrix.needsUpdate = true;
      }
      // Estalo no contato do pé ou da cabeça com a bola.
      let toque = 9;
      for (const gs of gestos.values()) for (const x of gs) if (x.tipo === 'CHUTE' || x.tipo === 'CABECEIO') { const tau = (i - x.contato) / d.fps; if (tau >= 0 && tau < toque) toque = tau; }
      estrela.visible = toque < 0.14;
      if (estrela.visible) { estrela.position.copy(pb); estrela.quaternion.copy(camera.quaternion); estrela.scale.setScalar(0.7 + toque * 9); (estrela.material as THREE.MeshBasicMaterial).opacity = 1 - toque / 0.14; }
    }
    // No replay, some quem fica na frente de quem está sendo mostrado.
    const linha = astro ? new THREE.Line3(camera.position.clone().setY(0), astro.raiz.position.clone()) : null, perto = new THREE.Vector3();
    for (const b of [...bonecos.values(), ...(juiz ? [juiz] : [])]) {
      const f = linha && b !== astro ? linha.closestPointToPointParameter(b.raiz.position, true) : 1;
      b.raiz.visible = !(f < 0.85 && linha!.at(f, perto).distanceTo(b.raiz.position) < 1.8);
    }
    r.render(cena, camera);
    g.imageSmoothingEnabled = refinado;
    g.drawImage(r.domElement, 0, 0, 1080, 1920);
    const pin = new Pincel(g);
    desenharTabuaDoPlacar(pin, COLUNAS / 2, 8, 1, times, e.placar, FONTE_DISPLAY);
    pin.r(COLUNAS / 2 - 14, 46, 28, 14, COR.mata); pin.texto(`${e.minuto}'`, COLUNAS / 2, 53, 10, FONTE_TEXTO, COR.amarelo, { peso: 700 });
    pin.tabua(COLUNAS / 2 - 62, 418, 124, 24); pin.texto(replay ? 'REPLAY' : c.titulo, COLUNAS / 2, 430.5, 15, FONTE_DISPLAY, COR.placa, { peso: 400 });
    const letreiro = marcou ? 'GOOOL!' : e.destaque ? ({ DEFESA: 'DEFENDEU!', FORA: 'PRA FORA!', BLOQUEIO: 'NA BARREIRA!', DESARME: 'DESARME!', FALTA: 'FALTA!' } as Record<string, string>)[e.destaque.tipo] : undefined;
    if (letreiro) pin.texto(letreiro, COLUNAS / 2, 100, letreiro.length > 9 ? 38 : 50, FONTE_DISPLAY, COR.amarelo, { contorno: COR.contorno, peso: 400 });
    return tela.toDataURL('image/jpeg', 0.92);
  };
  return Object.assign(desenhar, { total: lista.length, info: () => ({ chamadas: r.info.render.calls, triangulos: r.info.render.triangles, geometrias: r.info.memory.geometries, texturas: r.info.memory.textures }) });
}

export async function preparar(d: Dados) {
  for (const [familia, url, peso] of [['Jersey 10', jersey, '400'], ['Pixelify Sans', pixelify, '700']] as const) {
    const f = new FontFace(familia, `url(${url})`, { weight: peso }); document.fonts.add(await f.load());
  }
  return montar(d);
}
(window as any).preparar = preparar;
