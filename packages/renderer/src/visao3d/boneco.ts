/**
 * Boneco da Visão 3D (o "refinado"): corpo de jogador, cabeça um pouco grande, traços simples e contorno
 * de desenho, com as cores, o penteado, os Itens e o uniforme do boneco 2D. Cada boneco é UMA malha com ossos
 * rígidos e uma textura só (camisa e rosto): 2 desenhos por Jogador, para caber no celular.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TimeId } from '@liga/shared';
import { escudo } from '../escudos.js';
import { corDoNumero, type Visual } from '../sprites.js';
import { JUNTAS, type Junta, type Pose } from './gestos.js';
import { limitar, suave } from './medidas.js';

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
/** Altura do quadril, da coxa, do pescoço e do ombro (a partir do quadril) e do braço. */
const [PERNA, COXA, PESCOCO, OMBRO, BRACO, OMBRO_X, QUADRIL_X] = [0.8, 0.38, 0.74, 0.6, 0.29, 0.37, 0.155];
/** [mãe, x, y] de cada osso, em relação à mãe. */
const OSSOS: [number, number, number][] = [
  [-1, 0, 0],
  [CORPO, 0, PERNA],
  [TRONCO, 0, PESCOCO],
  [CORPO, -QUADRIL_X, PERNA],
  [CORPO, QUADRIL_X, PERNA],
  [QE, 0, -COXA],
  [QD, 0, -COXA],
  [TRONCO, -OMBRO_X, OMBRO],
  [TRONCO, OMBRO_X, OMBRO],
  [OE, 0, -BRACO],
  [OD, 0, -BRACO],
];
const NO_MUNDO = OSSOS.map(([mae, x, y], i) => {
  let [sx, sy, m] = [x, y, mae];
  while (m >= 0) [sx, sy, m] = [sx + OSSOS[m]![1], sy + OSSOS[m]![2], OSSOS[m]![0]];
  return [i, sx, sy] as const;
});

// ---------------------------------------------------------------- textura (768×512): camisa em cima, os dois rostos (sério e feliz) embaixo, branco à direita
const T = 512;
const LARGURA_DA_TEXTURA = 768;
const BRANCO: [number, number] = [0.86, 0.5];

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
  g.fillRect(0, 0, T, 30); // gola
  g.fillRect(0, 246, T, 10); // barra
  // Dobras do tecido: sombra embaixo dos braços e na cintura.
  for (const x of [128, 384]) {
    const m = g.createLinearGradient(x - 52, 0, x + 52, 0);
    m.addColorStop(0, 'rgba(20,16,40,0)');
    m.addColorStop(0.5, 'rgba(20,16,40,0.2)');
    m.addColorStop(1, 'rgba(20,16,40,0)');
    g.fillStyle = m;
    g.fillRect(x - 52, 30, 104, 226);
  }
  g.strokeStyle = 'rgba(20,16,40,0.13)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (const [x, y, dx] of [[176, 196, 34], [336, 196, -34], [200, 226, 26], [316, 224, -26], [40, 214, 28], [472, 214, -28]] as const) {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * 0.6, y + 4, x + dx, y + 14);
    g.stroke();
  }
  g.restore();
  if (time) {
    g.imageSmoothingEnabled = false;
    g.drawImage(escudo(time) as CanvasImageSource, 286, 78, 42, 49);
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

/** O rosto: sério no jogo; feliz (olhos fechados de alegria e boca aberta) na comemoração. */
function pintarRosto(g: CanvasRenderingContext2D, v: Visual, feliz: boolean): void {
  const mulher = v.boneco === 'FEMININO';
  g.save();
  g.translate(feliz ? 256 : 0, 256);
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
  const traco = (cor: string, w: number, p: readonly [number, number, number, number, number, number]) => {
    g.strokeStyle = cor;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(p[0], p[1]);
    g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    g.stroke();
  };
  const b = mulher ? undefined : v.barba;
  if (b === 'CAVANHAQUE') elipse(128, 216, 30, 26, v.cabelo);
  else if (b === 'CHEIA' || b === 'POR_FAZER') {
    g.globalAlpha = b === 'POR_FAZER' ? 0.3 : 1;
    g.fillStyle = v.cabelo;
    g.beginPath();
    g.moveTo(0, 120);
    g.quadraticCurveTo(34, 176, 84, 172);
    g.quadraticCurveTo(128, 158, 172, 172);
    g.quadraticCurveTo(222, 176, 256, 120);
    g.lineTo(256, 256);
    g.lineTo(0, 256);
    g.fill();
    g.globalAlpha = 1;
  } else if (b === 'COSTELETA') for (const x of [0, 238]) {
    g.fillStyle = v.cabelo;
    g.fillRect(x, 60, 18, 120);
  }
  for (const x of [82, 174]) {
    const fora = x < 128 ? -1 : 1;
    if (feliz) traco('#24170e', 9, [x - 21, 138, x, 104, x + 21, 138]);
    else {
      elipse(x, 128, 21, 25, '#fffdf6');
      elipse(x - fora * 2, 131, 13.5, 17.5, '#5a3418');
      elipse(x - fora * 2, 131, 8.5, 12, '#170e08');
      elipse(x - fora * 2 + 5, 123, 5.5, 5.5, '#ffffff');
      // Pálpebra de cima: tira o olhar arregalado.
      traco('#24170e', 6, [x - 21, 117, x, 97, x + 21, 117]);
    }
    if (mulher) for (const k of [0, 1]) traco('#24170e', 5, [x + fora * (19 + k * 2), 112 + k * 8, x + fora * (25 + k * 3), 108 + k * 8, x + fora * (30 + k * 3), 101 + k * 9]);
    const y = feliz ? -12 : 0;
    traco(v.cabelo, mulher ? 7 : 11, [x + fora * 25, 88 + y, x + fora * 6, 70 + y, x - fora * 18, 80 + y]);
    elipse(x + fora * 18, 166, 17, 10, 'rgba(214,84,72,0.24)');
  }
  // Sombra do nariz.
  traco('rgba(90,40,20,0.3)', 6, [118, 166, 128, 172, 138, 166]);
  if (b === 'BIGODE') traco(v.cabelo, 15, [98, 184, 128, 162, 158, 184]);
  if (feliz) {
    g.fillStyle = '#4a1613';
    g.beginPath();
    g.moveTo(92, 182);
    g.quadraticCurveTo(128, 190, 164, 182);
    g.quadraticCurveTo(158, 232, 128, 232);
    g.quadraticCurveTo(98, 232, 92, 182);
    g.fill();
    g.save();
    g.clip();
    elipse(128, 232, 22, 14, '#d8605a');
    g.fillStyle = '#ffffff';
    g.fillRect(90, 178, 76, 17);
    g.restore();
  } else if (mulher) {
    elipse(128, 194, 15, 6, '#b04a4a');
    traco('#7a2f24', 4, [110, 191, 128, 197, 146, 191]);
  } else traco(b === 'CHEIA' ? '#f0c9b0' : '#7a2f24', 7, [109, 190, 130, 201, 150, 187]);
  g.restore();
}

function texturaDe(v: Visual, time: TimeId | null): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = LARGURA_DA_TEXTURA;
  c.height = T;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, T);
  pintarCamisa(g, v, time);
  // A camisa dá a volta: repete o começo depois do fim, para não aparecer uma linha nas costas.
  g.drawImage(c, 0, 0, 24, 256, T, 0, 24, 256);
  pintarRosto(g, v, false);
  pintarRosto(g, v, true);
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
/** Peça de torno. O perfil vai de baixo para cima: ao contrário, a malha sai do avesso (só o contorno preto aparece). */
const torno = (pontos: [number, number][], n = 10) => uma(`t${pontos.join()}|${n}`, () => new THREE.LatheGeometry((pontos[0]![1] <= pontos.at(-1)![1] ? pontos : [...pontos].reverse()).map(([r, y]) => new THREE.Vector2(r, y)), n));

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
      if (o.textura === 'CAMISA') [uv[i * 2], uv[i * 2 + 1]] = [(uv[i * 2]! * T) / LARGURA_DA_TEXTURA, 0.502 + limitar((base.getAttribute('position').getY(i) + 0.06) / 0.79) * 0.496];
      else if (o.textura === 'ROSTO') [uv[i * 2], uv[i * 2 + 1]] = [(uv[i * 2]! * 0.996 + 0.002) / 3, uv[i * 2 + 1]! * 0.496 + 0.002];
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

/** Cabeça de desenho: redonda em cima, com o queixo mais fino. */
function afinar(g: THREE.BufferGeometry, r: number): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = Math.min(1.2, Math.max(0, -y / r));
    p.setXYZ(i, x * (1 - 0.2 * k * k), y > 0 ? y * 1.05 : y, z * (1 - 0.1 * k * k));
  }
  g.computeVertexNormals();
  return g;
}

const CABECA_R = 0.38;
const CENTRO_DA_CABECA = 0.37;
type Direcao = { a: number; x: number; y: number; z: number };
/** Onde o cabelo começa, por ângulo a partir da testa (0) até a nuca (π): altura de -1 a 1. */
const LINHA: readonly (readonly [number, number])[] = [[0, 0.44], [0.75, 0.4], [1.05, 0.12], [1.3, -0.12], [1.6, 0.02], [2, -0.3], [Math.PI, -0.52]];
const naLinha = (a: number, linha = LINHA) => {
  let i = 0;
  while (i < linha.length - 2 && a > linha[i + 1]![0]) i++;
  const [[a0, h0], [a1, h1]] = [linha[i]!, linha[i + 1]!];
  return h0 + (h1 - h0) * suave((a - a0) / (a1 - a0));
};

/** Cabelo: um casco sobre a cabeça, com a linha do cabelo recortada e a grossura de cada corte. */
function casco(chave: string, grossura: (d: Direcao) => number, linha = LINHA): THREE.BufferGeometry {
  return uma(`casco|${chave}`, () => {
    const [N, M] = [24, 14];
    const g = new THREE.SphereGeometry(1, N, M).rotateY(-Math.PI / 2);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const a = Math.abs(Math.atan2(x, z));
      const e = suave((y - naLinha(a, linha) - Math.sin(a * 11) * 0.035 + 0.09) / 0.15);
      const r = CABECA_R * (0.9 + e * (0.1 + grossura({ a, x, y, z })));
      p.setXYZ(i, x * r, y * r, z * r);
    }
    afinar(g, CABECA_R);
    // A emenda da esfera fica na nuca: iguala a luz dos dois lados dela.
    const n = g.getAttribute('normal');
    for (let l = 0; l <= M; l++) {
      const [e, d] = [l * (N + 1), l * (N + 1) + N];
      const v = new THREE.Vector3(n.getX(e) + n.getX(d), n.getY(e) + n.getY(d), n.getZ(e) + n.getZ(d)).normalize();
      n.setXYZ(e, v.x, v.y, v.z);
      n.setXYZ(d, v.x, v.y, v.z);
    }
    return g;
  });
}

const COMPRIDO: typeof LINHA = [[0, 0.46], [0.7, 0.4], [1, 0.02], [1.25, -0.35], [1.7, -0.75], [2.2, -0.95], [Math.PI, -1]];
const mechas = (d: Direcao) => 0.022 * Math.sin(d.a * 8 + d.y * 5) + 0.018 * Math.sin(d.x * 17 + d.y * 9);

function porCabelo(m: Montagem, v: Visual): void {
  const [cor, y, R] = [v.cabelo, CENTRO_DA_CABECA, CABECA_R];
  const corte = v.corte;
  const p = corte === 'LONGO' ? 'SOLTO' : corte === 'TRANCAS' ? 'TRANCADO' : corte === 'BLACK_POWER' ? 'BLACK' : corte === 'MOICANO' ? 'MOICANO' : corte ? 'CURTO' : (v.penteado ?? 'CURTO');
  const por = (g: THREE.BufferGeometry) => m.por(CABECA, g, cor, 0, y, 0);
  // Embaixo do chapéu o cabelo fica baixinho.
  const coberto = v.chapeu && v.chapeu !== 'COROA' ? 0.25 : 1;
  const c = coberto < 1 ? 'c' : '';
  if (corte === 'RASPADO') return por(casco('raspado', () => 0.035));
  if (p === 'CARECA') return;
  if (p === 'BLACK') return por(casco(`black${c}`, (d) => coberto * (0.42 + 0.05 * Math.sin(d.x * 13) * Math.sin(d.y * 12 + 1) * Math.sin(d.z * 13 + 2))));
  if (p === 'MOICANO') return por(casco(`moicano${c}`, (d) => 0.014 + coberto * 0.42 * Math.exp(-((d.x / 0.2) ** 2)) * (0.85 + 0.15 * Math.sin(d.z * 16)) * suave((d.y + 0.35) / 0.5)));
  if (p === 'SOLTO' || corte === 'MULLET') {
    por(casco(`solto${corte ?? ''}${c}`, (d) => 0.1 * coberto + mechas(d) + 0.1 * suave((d.a - 1) / 1.2), COMPRIDO));
    const [largo, desce] = corte === 'MULLET' ? [0.8, 0.08] : [1.15, 0.2];
    m.por(CABECA, torno([[0, 0.14], [0.2, 0.1], [0.24, -0.08], [0.2, -0.24], [0.1, -0.31], [0, -0.32]], 12), cor, 0, y - 0.18 - desce, -0.2, { escala: [largo, 1, 0.55], giro: [0.12, 0, 0] });
    return;
  }
  if (p === 'TRANCADO') {
    por(casco(`trancas${c}`, (d) => 0.05 + 0.028 * Math.sin(d.x * 24)));
    for (const x of corte === 'TRANCAS' ? [-0.17, 0, 0.17] : [0]) for (let k = 0; k < 6; k++) m.por(CABECA, esfera(0.075), cor, x + (k % 2 ? 0.012 : -0.012), y - 0.12 - k * 0.1, -0.35 - Math.sin(k * 0.5) * 0.06, { escala: [1, 0.95, 0.9] });
    return;
  }
  if (p === 'RABO' || corte === 'COQUE') {
    por(casco(`preso${c}`, (d) => 0.055 + 0.012 * Math.sin(d.x * 20)));
    if (corte === 'COQUE') m.por(CABECA, esfera(0.16, true), cor, 0, y + 0.36, -0.2, { escala: [1, 0.9, 1] });
    else {
      m.por(CABECA, cilindro(0.07, 0.06), '#d8322a', 0, y + 0.12, -0.42, { giro: [1.2, 0, 0], semContorno: true });
      m.por(CABECA, torno([[0, 0.1], [0.08, 0.06], [0.12, -0.12], [0.08, -0.34], [0, -0.42]]), cor, 0, y + 0.06, -0.49, { giro: [0.3, 0, 0] });
    }
    return;
  }
  if (corte === 'DREADS') {
    por(casco(`dreads${c}`, (d) => 0.1 + 0.035 * Math.sin(d.a * 12) * Math.sin(d.y * 14)));
    for (let k = 0; k < 11; k++) {
      const a = Math.PI + (k - 5) * 0.37;
      m.por(CABECA, capsula(0.048, 0.24), cor, Math.sin(a) * 0.38, y - 0.16 - (k % 2) * 0.05, Math.cos(a) * 0.38, { giro: [-Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16] });
    }
    return;
  }
  // Curto e topete: mais volume na frente, puxado para um lado.
  const topete = corte === 'TOPETE' ? 0.34 : 0.07;
  por(casco(`curto${corte === 'TOPETE' ? 'T' : ''}${c}`, (d) => coberto * (0.085 + mechas(d) + topete * suave((d.z - 0.2) / 0.6) * suave((d.y - 0.3) / 0.4) * (1 + 0.35 * d.x))));
}

/** As mesmas cores do 2D. */
const COR_DO_CHAPEU = { GORRO_NATAL: '#d8322a', BONE_GOLEIRO: '#1e1e1e', PESCADOR: '#d8c08a', COROA: '#f2c705' } as const;

function porChapeu(m: Montagem, v: Visual): void {
  if (!v.chapeu) return;
  const [cor, det, y] = [COR_DO_CHAPEU[v.chapeu], '#f2f2ee', CENTRO_DA_CABECA];
  const copa = uma('copa', () => new THREE.SphereGeometry(0.43, 18, 7, 0, Math.PI * 2, 0, Math.PI * 0.42));
  switch (v.chapeu) {
    case 'GORRO_NATAL':
      m.por(CABECA, torno([[0.41, 0], [0.38, 0.14], [0.27, 0.32], [0.12, 0.46], [0, 0.5]], 14), cor, 0, y + 0.14, -0.02, { giro: [-0.12, 0, -0.14] });
      m.por(CABECA, uma('barra', () => new THREE.TorusGeometry(0.4, 0.06, 6, 18).rotateX(Math.PI / 2)), det, 0, y + 0.15, -0.02, { giro: [-0.12, 0, 0] });
      m.por(CABECA, capsula(0.09, 0.16), cor, 0.17, y + 0.56, -0.03, { giro: [0, 0, 1.9] });
      m.por(CABECA, esfera(0.09), det, 0.31, y + 0.5, -0.03);
      return;
    case 'BONE_GOLEIRO':
      m.por(CABECA, copa, cor, 0, y + 0.02, -0.02, { giro: [-0.1, 0, 0] });
      m.por(CABECA, uma('aba', () => new THREE.CylinderGeometry(0.33, 0.35, 0.035, 14, 1, false, -Math.PI / 2, Math.PI)), cor, 0, y + 0.16, 0.24, { giro: [0.12, 0, 0], escala: [1, 1, 1.05] });
      return;
    case 'PESCADOR':
      m.por(CABECA, torno([[0, 0.34], [0.27, 0.32], [0.36, 0.12], [0.41, 0.02], [0.56, -0.08], [0.55, -0.1], [0.4, -0.02]], 18), cor, 0, y + 0.15, -0.02, { giro: [-0.08, 0, 0] });
      return;
    case 'COROA':
      m.por(CABECA, uma('coroa', () => new THREE.CylinderGeometry(0.3, 0.27, 0.14, 16, 1, true)), cor, 0, y + 0.42, -0.04);
      for (let k = 0; k < 8; k++) m.por(CABECA, uma('ponta', () => new THREE.ConeGeometry(0.06, 0.15, 4)), cor, Math.sin((k * Math.PI) / 4) * 0.29, y + 0.54, Math.cos((k * Math.PI) / 4) * 0.29 - 0.04, { semContorno: true });
  }
}

function geometriaDe(v: Visual, goleiro: boolean): THREE.BufferGeometry {
  const m = new Montagem();
  const mulher = v.boneco === 'FEMININO';
  const [it, det] = [v.itens ?? {}, v.detalhesDosItens ?? {}];
  const luva = goleiro ? (it.LUVA ?? '#f4f1e6') : null;
  const y = CENTRO_DA_CABECA;
  // Tronco: ombro largo e cintura mais fina.
  m.por(TRONCO, torno([[0, -0.06], [0.27, -0.055], [0.285, 0.02], [mulher ? 0.235 : 0.262, 0.2], [0.3, 0.4], [0.325, 0.53], [0.3, 0.63], [0.2, 0.7], [0.12, 0.73], [0, 0.735]], 18), v.camisa, 0, 0, 0, {
    escala: [mulher ? 0.92 : 1.04, 1, 0.72],
    giro: [0, Math.PI, 0],
    textura: 'CAMISA',
  });
  m.por(TRONCO, uma('gola', () => new THREE.TorusGeometry(0.125, 0.028, 5, 14).rotateX(Math.PI / 2)), v.detalhe, 0, 0.71, 0, { semContorno: true });
  m.por(TRONCO, capsula(0.1, 0.08), v.pele, 0, 0.76, 0, { semContorno: true });
  if (v.cordao) m.por(TRONCO, uma('cordao', () => new THREE.TorusGeometry(0.17, 0.018, 4, 18).rotateX(Math.PI / 2)), '#f2c705', 0, 0.66, 0.04, { giro: [0.5, 0, 0], semContorno: true });
  // Cabeça.
  m.por(CABECA, uma('cabeca', () => afinar(new THREE.SphereGeometry(CABECA_R, 18, 12), CABECA_R)), v.pele, 0, y, 0);
  m.por(CABECA, uma('rosto', () => afinar(new THREE.SphereGeometry(CABECA_R + 0.005, 16, 11, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.25, Math.PI * 0.5), CABECA_R)), v.pele, 0, y, 0, { textura: 'ROSTO', semContorno: true });
  for (const x of [-1, 1]) {
    m.por(CABECA, esfera(0.085), v.pele, x * 0.375, y - 0.04, -0.03, { escala: [0.5, 1, 0.75], giro: [0, x * 0.4, 0] });
    if (mulher) m.por(CABECA, esfera(0.028), '#f2c705', x * 0.39, y - 0.14, -0.01, { semContorno: true });
  }
  m.por(CABECA, esfera(0.052), v.pele, 0, y - 0.05, 0.385, { escala: [1, 0.85, 0.9], semContorno: true });
  porCabelo(m, v);
  porChapeu(m, v);
  if (it.FAIXA && (!v.chapeu || v.chapeu === 'COROA')) {
    m.por(CABECA, uma('faixa', () => new THREE.CylinderGeometry(0.402, 0.425, 0.09, 22, 1, true)), it.FAIXA, 0, y + 0.17, 0, { giro: [-0.1, 0, 0], semContorno: true });
    if (det.FAIXA) m.por(CABECA, uma('meioDaFaixa', () => new THREE.CylinderGeometry(0.411, 0.42, 0.03, 22, 1, true)), det.FAIXA, 0, y + 0.17, 0, { giro: [-0.1, 0, 0], escala: [1.01, 1, 1.01], semContorno: true });
  }
  if (v.rosto === 'OCULOS') {
    for (const x of [-1, 1]) {
      m.por(CABECA, esfera(0.1), it.ROSTO ?? '#1e1e1e', x * 0.14, y + 0.0, 0.345, { escala: [1.1, 0.8, 0.4], giro: [0, x * 0.38, 0], semContorno: true });
      m.por(CABECA, cilindro(0.014, 0.32), it.ROSTO ?? '#1e1e1e', x * 0.34, y + 0.03, 0.14, { giro: [Math.PI / 2, 0, x * -0.35], semContorno: true });
    }
    m.por(CABECA, cilindro(0.016, 0.12), it.ROSTO ?? '#1e1e1e', 0, y + 0.02, 0.385, { giro: [0, 0, Math.PI / 2], semContorno: true });
  }
  if (v.rosto === 'PROTETOR') m.por(CABECA, capsula(0.03, 0.13), it.ROSTO ?? '#f2f2ee', 0, y - 0.02, 0.4, { giro: [0, 0, Math.PI / 2], escala: [1, 1, 0.6], semContorno: true });
  // Quadril e pernas.
  const calca = goleiro && v.calca ? (it.CALCA ?? '#2b2b2b') : null;
  const calcao = calca ?? v.calcao;
  m.por(CORPO, torno([[0, 0.0], [0.24, -0.01], [0.272, -0.055], [0.2, -0.13], [0, -0.14]], 14), calcao, 0, PERNA, 0, { escala: [1.02, 1, 0.74] });
  const chuteira = it.CHUTEIRA ?? '#26211e';
  const sola = det.CHUTEIRA ?? (it.CHUTEIRA ? '#f4f1e6' : '#e8e2d2');
  for (const [q, j, lado] of [[QE, JE, -1], [QD, JD, 1]] as const) {
    m.por(q, torno([[0, 0.08], [0.14, 0.06], [0.168, -0.06], [0.176, -0.21], [0.13, -0.225], [0, -0.2]]), calcao, 0, 0, 0);
    if (!calca) m.por(q, uma('vivo', () => new THREE.BoxGeometry(0.022, 0.24, 0.075)), v.detalhe, lado * 0.164, -0.085, 0, { giro: [0, 0, lado * 0.06], semContorno: true });
    m.por(q, torno([[0, -0.12], [0.112, -0.15], [0.105, -0.28], [0.09, -0.38], [0, -0.42]]), calca ?? v.pele, 0, 0, 0);
    // Canela com panturrilha; o meião arriado mostra a pele.
    const alto = v.meiaoArriado ? -0.2 : -0.03;
    if (v.meiaoArriado) m.por(j, torno([[0, 0.02], [0.09, 0], [0.1, -0.1], [0.075, -0.28], [0, -0.3]]), v.pele, 0, 0, -0.01);
    m.por(j, v.meiaoArriado ? torno([[0, -0.19], [0.1, -0.2], [0.108, -0.25], [0.09, -0.33], [0, -0.35]]) : torno([[0, 0.0], [0.096, -0.02], [0.116, -0.12], [0.098, -0.23], [0.08, -0.33], [0, -0.35]]), calca ?? v.meiao, 0, 0, -0.012);
    if (!calca) m.por(j, cilindro(v.meiaoArriado ? 0.106 : 0.106, 0.045), v.detalhe, 0, alto - 0.015, -0.012, { semContorno: true });
    // Chuteira: cano, peito do pé, bico e sola.
    m.por(j, esfera(0.098), chuteira, 0, -0.335, 0, { escala: [0.95, 0.85, 1.05] });
    m.por(j, capsula(0.088, 0.13), chuteira, 0, -0.355, 0.085, { giro: [Math.PI / 2 + 0.12, 0, 0], escala: [1.02, 1, 0.78] });
    m.por(j, uma('sola', () => new THREE.CapsuleGeometry(0.09, 0.19, 2, 10)), sola, 0, -0.402, 0.06, { giro: [Math.PI / 2, 0, 0], escala: [1.04, 1, 0.24] });
    for (const k of [0, 1]) m.por(j, uma('cadarco', () => new THREE.BoxGeometry(0.085, 0.014, 0.022)), sola, 0, -0.278 - k * 0.014, 0.062 + k * 0.045, { giro: [0.35, 0, 0], semContorno: true });
  }
  // Braços: manga aberta, antebraço e mão com polegar.
  const manga = v.modelo === 'MANGAS' ? v.detalhe : v.camisa;
  const braco = it.MANGA ?? v.pele;
  for (const [o, c, lado] of [[OE, CE, -1], [OD, CD, 1]] as const) {
    m.por(o, torno([[0, 0.1], [0.085, 0.085], [0.122, 0.02], [0.128, -0.08], [0.132, -0.17], [0.1, -0.18], [0, -0.16]]), manga, 0, 0, 0);
    m.por(o, cilindro(0.135, 0.032), v.detalhe, 0, -0.158, 0, { semContorno: true });
    // Braçadeira de Capitão (ADR-0112), por cima da manga.
    if (v.bracadeira && lado < 0) m.por(o, cilindro(0.142, 0.08), '#f2b705', 0, -0.08, 0, { semContorno: true });
    m.por(o, torno([[0, -0.1], [0.076, -0.13], [0.07, -0.24], [0.066, -0.3], [0, -0.34]]), braco, 0, 0, 0);
    m.por(c, torno([[0, 0.02], [0.068, 0], [0.076, -0.06], [0.056, -0.2], [0, -0.22]]), braco, 0, 0, 0);
    if (it.MUNHEQUEIRA) m.por(c, cilindro(0.074, 0.065), it.MUNHEQUEIRA, 0, -0.155, 0, { semContorno: true });
    const g = luva ? 1.45 : 1;
    if (luva) m.por(c, cilindro(0.082, 0.06), det.LUVA ?? luva, 0, -0.18, 0, { semContorno: true });
    m.por(c, esfera(0.078), luva ?? v.pele, 0, -0.255, 0, { escala: [0.82 * g, 1.15 * g, 0.62 * g] });
    m.por(c, esfera(0.034), luva ?? v.pele, -lado * 0.045 * g, -0.235, 0.045 * g, { escala: [g, 1.5 * g, g], semContorno: true });
  }
  return m.fechar();
}

/** Fio de luz quente na borda de cima do boneco: ele se destaca do gramado. */
function luzNaBorda(s: THREE.WebGLProgramParametersWithUniforms, feliz: { value: number }): void {
  // Rosto feliz: a mesma malha passa a ler o desenho ao lado na textura.
  s.uniforms.feliz = feliz;
  s.vertexShader = `uniform float feliz;\n${s.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\n if (vMapUv.x < 0.3334 && vMapUv.y < 0.5) vMapUv.x += feliz * 0.33333;');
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
  /** 1 = rosto de alegria (gol do Time dele). */
  readonly feliz = { value: 0 };
  /** Comemoração da Loja de quem é este boneco. */
  comemoracao: Visual['comemoracao'];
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
    mat.onBeforeCompile = (s) => luzNaBorda(s, this.feliz);
    mat.customProgramCacheKey = () => 'boneco';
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
    for (const n of JUNTAS) {
      let falta = (pose[n] ?? 0) - this.atual[n];
      // Giros do corpo vão pelo caminho curto: o mortal não desgira no fim.
      if (n === 'rx' || n === 'rz' || n === 'ry') falta = Math.atan2(Math.sin(falta), Math.cos(falta));
      this.atual[n] += falta * k;
    }
    const v = this.atual;
    const [s, c] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    const o = this.ossos;
    o[CORPO]!.rotation.set(v.rx, this.rumo + v.ry, v.rz, 'YXZ');
    o[CORPO]!.position.set(v.dx * c + v.dz * s, v.y, -v.dx * s + v.dz * c);
    o[TRONCO]!.rotation.set(v.tx, v.ty, 0);
    o[CABECA]!.rotation.set(v.hx, 0, v.hz);
    o[QE]!.rotation.set(v.qE, 0, -v.pE);
    o[QD]!.rotation.set(v.qD, 0, v.pD);
    o[JE]!.rotation.x = v.jE;
    o[JD]!.rotation.x = v.jD;
    o[OE]!.rotation.set(v.oE, v.gE, -v.aE, 'XZY');
    o[OD]!.rotation.set(v.oD, -v.gD, v.aD, 'XZY');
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
