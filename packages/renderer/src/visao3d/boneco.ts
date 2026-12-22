/**
 * Boneco da Visão 3D (o "refinado", aprovado em 22/12/2026): cabeça grande, traços simples e contorno
 * de desenho, com as cores, o penteado e o uniforme do boneco 2D. Cada boneco é UMA malha com ossos
 * rígidos e uma textura só (camisa e rosto): 2 desenhos por Jogador, para caber no celular.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TimeId } from '@liga/shared';
import { escudo } from '../escudos.js';
import { corDoNumero, type Visual } from '../sprites.js';
import { JUNTAS, type Junta, type Pose } from './gestos.js';
import { U } from './medidas.js';

/** Luz em degraus, como num desenho. */
export const DEGRAUS = (() => {
  const t = new THREE.DataTexture(new Uint8Array([105, 150, 215, 255, 255]), 5, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

const GROSSURA_DO_CONTORNO = 0.028;
/** Contorno: a mesma malha um pouco maior, só com as faces de trás. */
export function materialDoContorno(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: '#17100a', side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute float contorno;\n${s.vertexShader}`.replace(
      '#include <project_vertex>',
      `#ifdef USE_SKINNING\n transformed += normalize(objectNormal) * ${GROSSURA_DO_CONTORNO} * contorno;\n#endif\n#include <project_vertex>`,
    );
  };
  return m;
}

// ---------------------------------------------------------------- ossos
const [CORPO, TRONCO, CABECA, QE, QD, JE, JD, OE, OD, CE, CD] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const [PERNA, OMBRO_X, QUADRIL_X] = [4 * U, 0.44, 0.19];
/** [mãe, x, y] de cada osso, em relação à mãe. */
const OSSOS: [number, number, number][] = [
  [-1, 0, 0],
  [CORPO, 0, PERNA],
  [TRONCO, 0, 5 * U],
  [CORPO, -QUADRIL_X, PERNA],
  [CORPO, QUADRIL_X, PERNA],
  [QE, 0, -2 * U],
  [QD, 0, -2 * U],
  [TRONCO, -OMBRO_X, 4 * U],
  [TRONCO, OMBRO_X, 4 * U],
  [OE, 0, -2 * U],
  [OD, 0, -2 * U],
];
const NO_MUNDO = OSSOS.map(([mae, x, y], i) => {
  let [sx, sy, m] = [x, y, mae];
  while (m >= 0) [sx, sy, m] = [sx + OSSOS[m]![1], sy + OSSOS[m]![2], OSSOS[m]![0]];
  return [i, sx, sy] as const;
});

// ---------------------------------------------------------------- textura: camisa em cima, rosto embaixo à esquerda, branco à direita
const T = 512;
const BRANCO: [number, number] = [0.75, 0.25];

function pintarCamisa(g: CanvasRenderingContext2D, v: Visual, time: TimeId | null): void {
  g.fillStyle = v.camisa;
  g.fillRect(0, 0, T, 256);
  g.save();
  g.beginPath();
  g.rect(0, 0, T, 256);
  g.clip();
  g.fillStyle = v.detalhe;
  switch (v.modelo ?? 'CLASSICA') {
    case 'CLASSICA':
      g.fillRect(0, 128, T, 34);
      break;
    case 'LISTRAS_VERTICAIS':
      for (let x = 0; x < T; x += 64) g.fillRect(x, 0, 30, 256);
      break;
    case 'LISTRAS_HORIZONTAIS':
      for (let y = 20; y < 256; y += 56) g.fillRect(0, y, T, 26);
      break;
    case 'FAIXA_DIAGONAL':
      g.beginPath();
      for (const [x, y] of [[180, 0], [240, 0], [350, 256], [290, 256]] as const) g.lineTo(x, y);
      g.fill();
      break;
    case 'MEIO_A_MEIO':
      g.fillRect(128, 0, 256, 256);
      g.fillStyle = v.camisa;
      g.fillRect(256, 0, 128, 256);
      break;
    default:
  }
  g.fillStyle = v.detalhe;
  g.fillRect(0, 0, T, 40); // gola
  g.restore();
  if (time) {
    g.imageSmoothingEnabled = false;
    g.drawImage(escudo(time) as CanvasImageSource, 282, 74, 48, 56);
  }
  if (v.numero) {
    const cor = corDoNumero(v.camisa, v.detalhe);
    g.font = '140px "Jersey 10"';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 12;
    g.lineJoin = 'round';
    g.strokeStyle = v.modelo && v.modelo !== 'LISA' && v.modelo !== 'MANGAS' ? v.camisa : 'rgba(0,0,0,0)';
    g.fillStyle = cor;
    g.save();
    g.beginPath();
    g.rect(0, 0, T, 256);
    g.clip();
    // Fundo liso atrás do número, para ele não sumir na faixa ou nas listras.
    for (const x of [0, T]) {
      g.strokeText(String(v.numero), x, 122);
      g.fillText(String(v.numero), x, 122);
    }
    g.restore();
  }
}

function pintarRosto(g: CanvasRenderingContext2D, v: Visual): void {
  g.save();
  g.translate(0, 256);
  g.beginPath();
  g.rect(0, 0, 256, 256);
  g.clip();
  g.fillStyle = v.pele;
  g.fillRect(0, 0, 256, 256);
  const elipse = (x: number, y: number, rx: number, ry: number, cor: string) => {
    g.fillStyle = cor;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
  };
  const traco = (cor: string, w: number, pontos: [number, number, number, number, number, number]) => {
    g.strokeStyle = cor;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(pontos[0], pontos[1]);
    g.quadraticCurveTo(pontos[2], pontos[3], pontos[4], pontos[5]);
    g.stroke();
  };
  // A barba fica embaixo da boca: cheia, cavanhaque ou só o bigode.
  if (v.barba && v.boneco !== 'FEMININO') {
    if (v.barba === 'BIGODE') traco(v.cabelo, 14, [100, 180, 128, 164, 156, 180]);
    else if (v.barba === 'CAVANHAQUE') elipse(128, 214, 26, 22, v.cabelo);
    else elipse(128, 226, 104, 52, v.cabelo);
  }
  for (const x of [76, 180]) {
    const fora = x < 128 ? -1 : 1;
    elipse(x, 128, 23, 29, '#ffffff');
    elipse(x, 133, 15, 21, '#24170e');
    elipse(x + 6, 123, 7, 7, '#ffffff');
    traco(v.cabelo, 9, [x + fora * 25, 92, x + fora * 4, 72, x - fora * 20, 78]);
    if (v.boneco === 'FEMININO') traco('#24170e', 6, [x + fora * 20, 110, x + fora * 27, 105, x + fora * 33, 98]);
    elipse(x + fora * 14, 176, 20, 12, 'rgba(214,84,72,0.28)');
  }
  traco(v.barba === 'CHEIA' ? '#f0c9b0' : '#7a2f24', 8, [108, 188, 128, 204, 148, 188]);
  g.restore();
}

function texturaDe(v: Visual, time: TimeId | null): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, T, T);
  pintarCamisa(g, v, time);
  pintarRosto(g, v);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- peças
interface Jeito {
  escala?: [number, number, number];
  giro?: [number, number, number];
  semContorno?: true;
  /** Parte da textura que a peça usa (sem ela, cor lisa). */
  textura?: 'CAMISA' | 'ROSTO';
}

const guardadas = new Map<string, THREE.BufferGeometry>();
const uma = (chave: string, criar: () => THREE.BufferGeometry) => {
  let g = guardadas.get(chave);
  if (!g) guardadas.set(chave, (g = criar()));
  return g;
};
const esfera = (r: number, fina = false) => uma(`e${r}|${fina}`, () => new THREE.SphereGeometry(r, fina ? 20 : 9, fina ? 14 : 7));
const capsula = (r: number, h: number) => uma(`c${r}|${h}`, () => new THREE.CapsuleGeometry(r, h, 2, 8));
const cilindro = (r: number, h: number) => uma(`i${r}|${h}`, () => new THREE.CylinderGeometry(r, r, h, 10));
const torno = (pontos: [number, number][], n = 10) => uma(`t${pontos.join()}|${n}`, () => new THREE.LatheGeometry(pontos.map(([r, y]) => new THREE.Vector2(r, y)), n));

class Montagem {
  private readonly geos: THREE.BufferGeometry[] = [];

  por(osso: number, base: THREE.BufferGeometry, cor: string, x: number, y: number, z: number, o: Jeito = {}): void {
    const g = base.clone();
    const [, ox, oy] = NO_MUNDO[osso]!;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x + ox, y + oy, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.giro ?? [0, 0, 0]))),
      new THREE.Vector3(...(o.escala ?? [1, 1, 1])),
    );
    g.applyMatrix4(m);
    const n = g.getAttribute('position').count;
    const c = new THREE.Color(o.textura ? '#ffffff' : cor);
    const [cores, uv, peso, qual, contorno] = [new Float32Array(n * 3), g.getAttribute('uv').array.slice() as Float32Array, new Float32Array(n * 4), new Uint16Array(n * 4), new Float32Array(n)];
    for (let i = 0; i < n; i++) {
      cores.set([c.r, c.g, c.b], i * 3);
      peso[i * 4] = 1;
      qual[i * 4] = osso;
      contorno[i] = o.semContorno ? 0 : 1;
      if (o.textura === 'CAMISA') uv[i * 2 + 1] = 0.5 + uv[i * 2 + 1]! * 0.498;
      else if (o.textura === 'ROSTO') [uv[i * 2], uv[i * 2 + 1]] = [uv[i * 2]! * 0.498, uv[i * 2 + 1]! * 0.498];
      else [uv[i * 2], uv[i * 2 + 1]] = BRANCO;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(qual, 4));
    g.setAttribute('contorno', new THREE.BufferAttribute(contorno, 1));
    this.geos.push(g);
  }

  fechar(): THREE.BufferGeometry {
    const g = mergeGeometries(this.geos)!;
    for (const x of this.geos) x.dispose();
    return g;
  }
}

function porCabelo(m: Montagem, v: Visual): void {
  const [cor, y, R] = [v.cabelo, 0.47, 0.47];
  const corte = v.corte;
  const p = corte === 'LONGO' ? 'SOLTO' : corte === 'TRANCAS' ? 'TRANCADO' : (v.penteado ?? 'CURTO');
  const calota = (abre: number, r: number, inclina: number) =>
    m.por(CABECA, uma(`k${r}|${abre}`, () => new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI * abre)), cor, 0, y, -0.01, { giro: [inclina, 0, 0] });
  if (corte === 'RASPADO') return calota(0.42, R + 0.003, -0.55);
  if (p === 'CARECA' && !corte) return;
  if (p === 'BLACK' && !corte) return m.por(CABECA, esfera(0.56, true), cor, 0, y + 0.2, -0.12, { escala: [1.08, 0.95, 1] });
  if (p === 'MOICANO' && !corte) {
    calota(0.3, R + 0.005, -0.5);
    for (let k = 0; k < 6; k++) {
      const a = -0.9 + k * 0.42;
      m.por(CABECA, esfera(0.12), cor, 0, y + Math.cos(a) * 0.5, -Math.sin(a) * 0.5);
    }
    return;
  }
  calota(0.5, R + 0.01, -0.62);
  const alto = corte === 'TOPETE' ? 1.5 : 1;
  for (const [x, dy, z, r] of [[-0.19, 0.34, 0.27, 0.17], [0.03, 0.39, 0.27, 0.18], [0.22, 0.34, 0.25, 0.15]] as const)
    m.por(CABECA, esfera(r), cor, x, y + dy * (corte === 'TOPETE' ? 1.12 : 1), z, { escala: [1.15, 0.62 * alto, 0.9], semContorno: true });
  if (p === 'RABO' || p === 'TRANCADO') {
    const n = p === 'RABO' ? 3 : 5;
    for (let k = 0; k < n; k++) m.por(CABECA, esfera(Number((0.17 - k * 0.02).toFixed(2))), cor, 0, y + 0.1 - k * 0.17, -0.5 - (p === 'RABO' ? k * 0.05 : 0));
  }
  if (p === 'SOLTO') m.por(CABECA, capsula(0.3, 0.3), cor, 0, y - 0.22, -0.24, { escala: [1.35, 1, 0.7] });
}

function geometriaDe(v: Visual, goleiro: boolean): THREE.BufferGeometry {
  const m = new Montagem();
  const mulher = v.boneco === 'FEMININO';
  const luva = goleiro ? (v.itens?.LUVA ?? '#f4f1e6') : null;
  // Tronco e cabeça.
  m.por(TRONCO, torno([[0, -0.04], [0.33, -0.02], [0.32, 0.18], [0.36, 0.42], [0.37, 0.6], [0.29, 0.73], [0.12, 0.8], [0, 0.81]], 18), v.camisa, 0, 0, 0, {
    escala: [mulher ? 0.92 : 1, 1, 0.74],
    giro: [0, Math.PI, 0],
    textura: 'CAMISA',
  });
  m.por(TRONCO, capsula(0.11, 0.08), v.pele, 0, 0.82, 0, { semContorno: true });
  m.por(CABECA, esfera(0.46, true), v.pele, 0, 0.47, 0);
  m.por(CABECA, uma('rosto', () => new THREE.SphereGeometry(0.466, 18, 12, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.25, Math.PI * 0.5)), v.pele, 0, 0.47, 0, { textura: 'ROSTO', semContorno: true });
  for (const x of [-0.45, 0.45]) m.por(CABECA, esfera(0.08), v.pele, x, 0.42, -0.09, { escala: [0.6, 1, 0.8] });
  m.por(CABECA, esfera(0.065), v.pele, 0, 0.39, 0.47, { semContorno: true });
  porCabelo(m, v);
  if (v.itens?.FAIXA) m.por(CABECA, uma('faixa', () => new THREE.CylinderGeometry(0.43, 0.468, 0.1, 20, 1, true)), v.itens.FAIXA, 0, 0.67, 0, { escala: [1.02, 1, 1.02], giro: [-0.12, 0, 0] });
  // Pernas.
  for (const [q, j, lado] of [[QE, JE, -1], [QD, JD, 1]] as const) {
    m.por(q, torno([[0, 0.1], [0.19, 0.06], [0.185, -0.1], [0.17, -0.2], [0, -0.21]]), v.calcao, 0, 0, 0);
    m.por(q, capsula(0.105, 0.1), v.pele, 0, -0.24, 0);
    m.por(q, cilindro(0.176, 0.035), v.detalhe, 0, -0.16, 0, { semContorno: true });
    m.por(j, torno([[0, 0.03], [0.11, 0.01], [0.12, -0.1], [0.095, -0.22], [0, -0.23]]), v.meiao, 0, 0, 0);
    m.por(j, cilindro(0.119, 0.045), '#f4f1e6', 0, -0.035, 0, { semContorno: true });
    m.por(j, capsula(0.11, 0.14), v.itens?.CHUTEIRA ?? '#1d1a18', 0, -0.24, 0.07, { giro: [Math.PI / 2, 0, 0], escala: [1.05, 1, 0.85] });
    m.por(j, uma('listra', () => new THREE.BoxGeometry(0.03, 0.02, 0.2)), '#f4f1e6', lado * 0.11, -0.23, 0.07, { semContorno: true });
  }
  // Braços.
  const manga = v.modelo === 'MANGAS' ? v.detalhe : v.camisa;
  for (const [o, c, lado] of [[OE, CE, -1], [OD, CD, 1]] as const) {
    m.por(o, capsula(0.115, 0.1), manga, 0, -0.08, 0);
    m.por(o, cilindro(0.119, 0.05), v.detalhe, 0, -0.14, 0, { semContorno: true });
    // Braçadeira de Capitão (ADR-0112), por cima da manga.
    if (v.bracadeira && lado < 0) m.por(o, cilindro(0.13, 0.09), '#f2b705', 0, -0.07, 0, { semContorno: true });
    m.por(o, capsula(0.082, 0.12), v.pele, 0, -0.23, 0);
    m.por(c, capsula(0.078, 0.13), luva ? manga : v.pele, 0, -0.09, 0);
    if (v.itens?.MUNHEQUEIRA) m.por(c, cilindro(0.09, 0.06), v.itens.MUNHEQUEIRA, 0, -0.16, 0, { semContorno: true });
    m.por(c, esfera(luva ? 0.14 : 0.1), luva ?? v.pele, 0, -0.25, 0);
  }
  return m.fechar();
}

/** Fio de luz quente na borda de cima do boneco: ele se destaca do gramado. */
function luzNaBorda(s: THREE.WebGLProgramParametersWithUniforms): void {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float borda = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5) * smoothstep(-0.2, 0.7, normal.y);
    outgoingLight += diffuseColor.rgb * vec3(1.0, 0.92, 0.72) * borda * 0.7;
    #include <opaque_fragment>`,
  );
}

const LIMITES = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
const CONTORNO = materialDoContorno();

/** Um boneco em campo. */
export class Boneco {
  readonly raiz = new THREE.Group();
  private readonly ossos: THREE.Bone[];
  private readonly malha: THREE.SkinnedMesh;
  private readonly contorno: THREE.SkinnedMesh;
  readonly atual = Object.fromEntries(JUNTAS.map((k) => [k, 0])) as Record<Junta, number>;
  /** Para onde o corpo olha (0 = para baixo no campo) e a fase da corrida. */
  rumo = 0;
  fase = 0;
  /** Último quadro em que apareceu (para esconder quem saiu). */
  visto = -1;

  constructor(v: Visual, time: TimeId | null, goleiro: boolean) {
    this.ossos = OSSOS.map(([, x, y]) => {
      const b = new THREE.Bone();
      b.position.set(x, y, 0);
      return b;
    });
    OSSOS.forEach(([mae], i) => mae >= 0 && this.ossos[mae]!.add(this.ossos[i]!));
    const geo = geometriaDe(v, goleiro);
    const mat = new THREE.MeshToonMaterial({ map: texturaDe(v, time), vertexColors: true, gradientMap: DEGRAUS });
    mat.onBeforeCompile = luzNaBorda;
    this.malha = new THREE.SkinnedMesh(geo, mat);
    this.malha.castShadow = true;
    this.contorno = new THREE.SkinnedMesh(geo, CONTORNO);
    this.raiz.add(this.ossos[CORPO]!, this.malha, this.contorno);
    this.raiz.updateMatrixWorld(true);
    const esqueleto = new THREE.Skeleton(this.ossos);
    this.malha.bind(esqueleto, new THREE.Matrix4());
    this.contorno.bind(esqueleto, new THREE.Matrix4());
    this.malha.boundingSphere = this.contorno.boundingSphere = LIMITES;
  }

  comContorno(sim: boolean): void {
    this.contorno.visible = sim;
  }

  /** Leva cada junta um pedaço do caminho até a pose (`k` = 1: na hora). */
  mover(pose: Pose, k: number): void {
    for (const n of JUNTAS) this.atual[n] += ((pose[n] ?? 0) - this.atual[n]) * k;
    const v = this.atual;
    const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    const o = this.ossos;
    o[CORPO]!.rotation.set(v.rx, this.rumo, v.rz, 'YXZ');
    o[CORPO]!.position.set(v.dx * c + v.dz * s, v.y, -v.dx * s + v.dz * c);
    o[TRONCO]!.rotation.set(v.tx, v.ty, 0);
    o[CABECA]!.rotation.x = v.hx;
    o[QE]!.rotation.x = v.qE;
    o[QD]!.rotation.x = v.qD;
    o[JE]!.rotation.x = v.jE;
    o[JD]!.rotation.x = v.jD;
    o[OE]!.rotation.set(v.oE, 0, -v.aE);
    o[OD]!.rotation.set(v.oD, 0, v.aD);
    o[CE]!.rotation.x = v.cE;
    o[CD]!.rotation.x = v.cD;
  }

  /** Mão direita (para o cartão do juiz) e o centro do corpo (para a poeira). */
  naMao(o: THREE.Object3D): void {
    this.ossos[CD]!.add(o);
  }
  centro(para: THREE.Vector3): THREE.Vector3 {
    return this.ossos[TRONCO]!.getWorldPosition(para);
  }

  destruir(): void {
    this.malha.geometry.dispose();
    const m = this.malha.material as THREE.MeshToonMaterial;
    m.map?.dispose();
    m.dispose();
    this.malha.skeleton.dispose();
  }
}
