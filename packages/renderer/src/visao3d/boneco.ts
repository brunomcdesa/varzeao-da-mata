/**
 * Boneco da Visão 3D (o "refinado"): corpo atlético, traços simples e contorno de desenho, com as cores, o
 * penteado, os Itens e o uniforme do boneco 2D. Braços, pernas e tronco são tubos inteiros que dobram sem
 * emenda. Cada boneco é UMA malha com ossos e uma textura só (camisa e rosto): 2 desenhos por Jogador,
 * para caber no celular.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TimeId } from '@liga/shared';
import { escudo } from '../escudos.js';
import { corDoNumero, type Visual } from '../sprites.js';
import { JUNTAS, jeitoDe, type JeitoDeCorrer, type Junta, type Pose } from './gestos.js';
import { limitar, suave } from './medidas.js';
import { Passos, alcance, dobrar } from './passos.js';

/** Luz em degraus, como num desenho. */
export const DEGRAUS = (() => {
  const t = new THREE.DataTexture(new Uint8Array([105, 150, 215, 255, 255]), 5, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();

const GROSSURA_DO_CONTORNO = 0.022;
/** Contorno: a mesma malha um pouco maior, só com as faces de trás. */
export function materialDoContorno(pano?: DoBoneco['pano']): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: '#17100a', side: THREE.BackSide });
  m.customProgramCacheKey = () => (pano ? 'contorno-pano' : 'contorno');
  m.onBeforeCompile = (s) => {
    if (pano) s.uniforms.pano = pano;
    s.vertexShader = `${pano ? 'uniform vec3 pano;\n' : ''}attribute float contorno;\n${s.vertexShader}`.replace(
      '#include <project_vertex>',
      `${pano ? SOLTA_A_BARRA : ''}\n#ifdef USE_SKINNING\n transformed += normalize(objectNormal) * ${GROSSURA_DO_CONTORNO} * contorno;\n#endif\n#include <project_vertex>`,
    );
  };
  return m;
}

// ---------------------------------------------------------------- ossos
const [CORPO, TRONCO, CABECA, QE, QD, JE, JD, OE, OD, CE, CD, PE, PD] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** Altura do quadril, da coxa, da canela, do pescoço e do ombro (a partir do quadril) e do braço. */
const [PERNA, COXA, CANELA, PESCOCO, OMBRO, BRACO, OMBRO_X, QUADRIL_X] = [1.0, 0.47, 0.44, 0.67, 0.475, 0.28, 0.272, 0.116];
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
  [JE, 0, -CANELA],
  [JD, 0, -CANELA],
];
/** A cabeça e o que vai nela são desenhados grandes e entram neste tamanho. */
const TAMANHO_DA_CABECA = 0.78;
/** As poses foram feitas para pernas mais curtas: agachar desce na proporção. */
const DESCE = 1.2;
const NO_MUNDO = OSSOS.map(([mae, x, y], i) => {
  let [sx, sy, m] = [x, y, mae];
  while (m >= 0) [sx, sy, m] = [sx + OSSOS[m]![1], sy + OSSOS[m]![2], OSSOS[m]![0]];
  return [i, sx, sy] as const;
});

// ---------------------------------------------------------------- textura (1024×512): camisa em cima e branco à direita dela; os quatro rostos embaixo
const T = 512;
const LARGURA_DA_TEXTURA = 1024;
const BRANCO: [number, number] = [0.86, 0.75];
/** Os rostos, na ordem em que estão na textura. */
export const ROSTOS = ['SERIO', 'FELIZ', 'BRAVO', 'CANSADO'] as const;
export type Rosto = (typeof ROSTOS)[number];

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

/** O rosto: sério no jogo; feliz na comemoração; bravo no chute, na dividida e no gol sofrido; cansado no fim e ao piscar. */
function pintarRosto(g: CanvasRenderingContext2D, v: Visual, cara: Rosto): void {
  const [feliz, bravo, cansado] = [cara === 'FELIZ', cara === 'BRAVO', cara === 'CANSADO'];
  const mulher = v.boneco === 'FEMININO';
  g.save();
  g.translate(ROSTOS.indexOf(cara) * 256, 256);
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
  // Sombra embaixo da testa e das maçãs do rosto: dá volume.
  for (const x of [82, 174]) elipse(x, 108, 32, 17, 'rgba(110,50,25,0.13)');
  for (const x of [82, 174]) {
    const fora = x < 128 ? -1 : 1;
    if (feliz) traco('#24170e', 9, [x - 21, 136, x, 106, x + 21, 136]);
    else {
      // Olho amendoado: branco, íris encostada na pálpebra, brilho e a linha dos cílios mais grossa por fora.
      g.save();
      g.beginPath();
      g.moveTo(x - fora * 25, 137);
      g.quadraticCurveTo(x - fora * 5, 89, x + fora * 28, 119);
      g.quadraticCurveTo(x + fora * 10, 159, x - fora * 25, 137);
      g.closePath();
      g.fillStyle = '#fffaf0';
      g.fill();
      g.clip();
      elipse(x + fora * 1, 125, 16, 19, '#4d2c14');
      elipse(x + fora * 1, 130, 11, 12, '#86522a');
      elipse(x + fora * 1, 124, 9, 11.5, '#120a05');
      g.fillStyle = 'rgba(40,20,15,0.28)';
      g.fillRect(x - 30, 90, 60, 18);
      g.restore();
      elipse(x + fora * 1 + 6, 117, 5.4, 5.8, '#ffffff');
      g.fillStyle = '#1d120b';
      g.beginPath();
      g.moveTo(x - fora * 27, 139);
      g.quadraticCurveTo(x - fora * 7, 82, x + fora * 33, 115);
      g.quadraticCurveTo(x - fora * 3, 95, x - fora * 27, 139);
      g.fill();
      if (cansado) {
        // Pálpebra pesada: cobre o olho até quase o fim.
        g.fillStyle = v.pele;
        g.beginPath();
        g.ellipse(x + fora * 2, 108, 38, 23, 0, 0, 7);
        g.fill();
        traco('#1d120b', 8, [x - fora * 27, 134, x, 126, x + fora * 32, 127]);
      }
    }
    if (mulher) for (const k of [0, 1]) traco('#1d120b', 5, [x + fora * (21 + k * 3), 117 + k * 6, x + fora * (28 + k * 3), 113 + k * 6, x + fora * (33 + k * 3), 106 + k * 7]);
    // Sobrancelha: grossa por dentro, fina por fora, com cara de quem quer ganhar.
    const [y, m] = [feliz ? -15 : bravo ? 2 : cansado ? -4 : -9, mulher ? 0.6 : 1];
    // Bravo, a ponta de dentro desce; cansado, sobe.
    const dentro = bravo ? 11 : cansado ? -9 : 0;
    g.fillStyle = v.cabelo;
    g.beginPath();
    g.moveTo(x - fora * 24, 97 + y + dentro);
    g.quadraticCurveTo(x + fora * 6, 78 + y, x + fora * 32, 94 + y);
    g.quadraticCurveTo(x + fora * 8, (78 - 13 * m) + y, x - fora * 23, 97 - 13 * m + y + dentro);
    g.fill();
    elipse(x + fora * 20, 164, 17, 10, 'rgba(214,84,72,0.17)');
  }
  // Sombra do nariz.
  traco('rgba(90,40,20,0.32)', 6, [116, 165, 128, 174, 140, 165]);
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
  } else if (bravo) {
    // Dentes cerrados.
    g.fillStyle = '#4a1613';
    g.beginPath();
    g.moveTo(100, 200);
    g.quadraticCurveTo(128, 180, 156, 200);
    g.quadraticCurveTo(152, 214, 128, 212);
    g.quadraticCurveTo(104, 214, 100, 200);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = '#fffaf0';
    g.fillRect(98, 194, 60, 12);
    g.fillStyle = 'rgba(70,30,20,0.55)';
    for (const x of [114, 127, 140]) g.fillRect(x, 188, 2.5, 20);
    g.restore();
  } else if (cansado) {
    // Boca aberta puxando o ar e suor na testa.
    elipse(129, 202, 15, 12, '#4a1613');
    elipse(129, 208, 9, 5, '#c9605a');
    for (const [x, y, r] of [[52, 74, 5], [206, 88, 6], [160, 62, 4]] as const) {
      elipse(x, y, r, r * 1.5, 'rgba(214,240,255,0.85)');
      elipse(x - r * 0.3, y - r * 0.4, r * 0.35, r * 0.5, '#ffffff');
    }
  } else if (mulher) {
    elipse(128, 194, 15, 6, '#b04a4a');
    traco('#7a2f24', 4, [110, 191, 128, 197, 146, 191]);
  } else {
    traco(b === 'CHEIA' ? '#f0c9b0' : '#7a2f24', 6.5, [106, 191, 130, 200, 152, 187]);
    if (b !== 'CHEIA' && b !== 'CAVANHAQUE') traco('rgba(90,40,20,0.22)', 6, [118, 207, 129, 211, 140, 206]);
  }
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
  for (const cara of ROSTOS) pintarRosto(g, v, cara);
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
  textura?: 'ROSTO';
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

/** Altura (a partir do osso), raios para os lados e para a frente, desvio x e z e sombra pintada (1 = nenhuma). */
type Anel = readonly [y: number, rx: number, rz: number, cx?: number, cz?: number, sombra?: number];
/** Barra e gola da camisa, a partir do quadril: onde o desenho dela começa e acaba. */
const [BARRA, GOLA] = [-0.13, 0.6];

/** Iguala a luz dos dois lados da emenda de uma malha de `linhas` × (`n` + 1) pontos. */
function emendar(normal: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, linhas: number, n: number): void {
  for (let l = 0; l < linhas; l++) {
    const [e, d] = [l * (n + 1), l * (n + 1) + n];
    const v = new THREE.Vector3(normal.getX(e) + normal.getX(d), normal.getY(e) + normal.getY(d), normal.getZ(e) + normal.getZ(d)).normalize();
    normal.setXYZ(e, v.x, v.y, v.z);
    normal.setXYZ(d, v.x, v.y, v.z);
  }
}

class Montagem {
  /** `longe`: a versão de quem está distante, com menos faces e sem os detalhes miúdos. */
  constructor(private readonly longe: boolean) {}
  private readonly geos: THREE.BufferGeometry[] = [];

  por(osso: number, base: THREE.BufferGeometry, cor: string, x: number, y: number, z: number, o: Jeito = {}): void {
    if (this.longe && o.semContorno && !o.textura) return;
    const g = base.clone();
    const [, ox, oy] = NO_MUNDO[osso]!;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x + ox, y + oy, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.giro ?? [0, 0, 0]))),
      new THREE.Vector3(...(o.escala ?? [1, 1, 1])),
    );
    if (osso === CABECA) m.premultiply(new THREE.Matrix4().makeTranslation(-ox, -oy, 0)).premultiply(new THREE.Matrix4().makeScale(TAMANHO_DA_CABECA, TAMANHO_DA_CABECA, TAMANHO_DA_CABECA)).premultiply(new THREE.Matrix4().makeTranslation(ox, oy, 0));
    g.applyMatrix4(m);
    const n = g.getAttribute('position').count;
    const c = new THREE.Color(o.textura ? '#ffffff' : cor);
    const [cores, uv, peso, qual, contorno] = [new Float32Array(n * 3), g.getAttribute('uv').array.slice() as Float32Array, new Float32Array(n * 4), new Uint16Array(n * 4), new Float32Array(n)];
    for (let i = 0; i < n; i++) {
      cores.set([c.r, c.g, c.b], i * 3);
      peso[i * 4] = 1;
      qual[i * 4] = osso;
      contorno[i] = o.semContorno ? 0 : 1;
      if (o.textura === 'ROSTO') [uv[i * 2], uv[i * 2 + 1]] = [(uv[i * 2]! * 0.996 + 0.002) / 4, uv[i * 2 + 1]! * 0.496 + 0.002];
      else [uv[i * 2], uv[i * 2 + 1]] = BRANCO;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(qual, 4));
    g.setAttribute('contorno', new THREE.BufferAttribute(contorno, 1));
    this.geos.push(g);
  }

  /**
   * Tubo de anéis, de cima para baixo, com a origem no osso `em`. Cada altura segue um ou dois ossos
   * (`segue`), e a dobra sai lisa. `camisa`: usa o desenho da camisa em vez da cor.
   */
  tubo(em: number, aneis: readonly Anel[], cor: string, segue: (y: number) => readonly [number, number, number], o: { n?: number; quadrado?: number; camisa?: true; semContorno?: true; contorno?: (y: number, seno: number) => number } = {}): void {
    const n = this.longe ? Math.max(6, Math.round((o.n ?? 10) * 0.6)) : (o.n ?? 10);
    const [, ox, oy] = NO_MUNDO[em]!;
    // Com textura, a coluna das costas é dobrada (a emenda do desenho).
    const colunas = o.camisa ? n + 1 : n;
    const total = aneis.length * colunas;
    const [pos, uv, cores] = [new Float32Array(total * 3), new Float32Array(total * 2), new Float32Array(total * 3)];
    const [peso, qual, contorno] = [new Float32Array(total * 4), new Uint16Array(total * 4), new Float32Array(total)];
    const c = new THREE.Color(o.camisa ? '#ffffff' : cor);
    const e = 2 / (o.quadrado ?? 2);
    const indices: number[] = [];
    aneis.forEach(([y, rx, rz, cx = 0, cz = 0, sombra = 1], i) => {
      const [a, b, f] = segue(y);
      for (let k = 0; k < colunas; k++) {
        const g = -Math.PI + (k / n) * Math.PI * 2;
        const [s, co] = [Math.sin(g), Math.cos(g)];
        const q = i * colunas + k;
        pos.set([ox + cx + rx * Math.sign(s) * Math.abs(s) ** e, oy + y, cz + rz * Math.sign(co) * Math.abs(co) ** e], q * 3);
        uv.set(o.camisa ? [((k / n) * T) / LARGURA_DA_TEXTURA, 0.502 + limitar((y - BARRA) / (GOLA - BARRA)) * 0.496] : BRANCO, q * 2);
        cores.set([c.r * sombra, c.g * sombra, c.b * sombra], q * 3);
        peso.set([1 - f, f], q * 4);
        qual.set([a, b], q * 4);
        contorno[q] = o.semContorno ? 0 : (o.contorno?.(y, s) ?? 1);
        if (i === aneis.length - 1 || (o.camisa && k === n)) continue;
        const [d, baixo] = [i * colunas + ((k + 1) % colunas), q + colunas];
        indices.push(baixo, d, q, baixo, d + colunas, d);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    if (o.camisa) emendar(g.getAttribute('normal') as THREE.BufferAttribute, aneis.length, n);
    for (const [nome, lista, t] of [['color', cores, 3], ['skinWeight', peso, 4], ['skinIndex', qual, 4], ['contorno', contorno, 1]] as const) g.setAttribute(nome, new THREE.BufferAttribute(lista, t));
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
    // Têmporas um pouco para dentro, maçãs do rosto, queixo marcado e a nuca mais funda.
    const face = z > 0 ? 1 : 0;
    p.setXYZ(i, x * (0.96 - 0.27 * k * k), y > 0 ? y * 1.05 : y * (1.04 + 0.04 * face), z * (z < 0 ? 1.05 - 0.2 * k : 0.98 - 0.06 * k * k));
  }
  g.computeVertexNormals();
  return g;
}

const CABECA_R = 0.38;
export const CENTRO_DA_CABECA = 0.37;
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
    // A emenda da esfera fica na nuca.
    emendar(g.getAttribute('normal') as THREE.BufferAttribute, M + 1, N);
    return g;
  });
}

const COMPRIDO: typeof LINHA = [[0, 0.46], [0.7, 0.4], [1, 0.02], [1.25, -0.35], [1.7, -0.75], [2.2, -0.95], [Math.PI, -1]];
const mechas = (d: Direcao) => 0.022 * Math.sin(d.a * 8 + d.y * 5) + 0.018 * Math.sin(d.x * 17 + d.y * 9);

/** Mecha: gota achatada, com a ponta para cima. */
const MECHA = torno([[0, 0.125], [0.035, 0.105], [0.068, 0.04], [0.082, -0.04], [0.06, -0.1], [0, -0.13]], 8);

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
  // Curto e topete: mais volume na frente, puxado para um lado, com mechas que quebram a silhueta.
  if (coberto === 1) {
    const grande = corte === 'TOPETE' ? 1.25 : 1;
    for (const [x, alto, z, giro, tam] of [[-0.2, 0.255, 0.27, 1.05, 0.95], [-0.08, 0.3, 0.31, 0.75, 1.1], [0.06, 0.315, 0.31, 0.45, 1.2], [0.19, 0.285, 0.26, 0.1, 1.1]] as const)
      m.por(CABECA, MECHA, cor, x, y + alto, z, { giro: [0.95, 0, giro], escala: [grande * tam, grande * tam, tam], semContorno: true });
  }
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
      m.por(CABECA, torno([[0, 0.36], [0.31, 0.34], [0.4, 0.12], [0.43, 0.02], [0.56, -0.08], [0.55, -0.1], [0.4, -0.02]], 18), cor, 0, y + 0.15, -0.02, { giro: [-0.08, 0, 0] });
      return;
    case 'COROA':
      m.por(CABECA, uma('coroa', () => new THREE.CylinderGeometry(0.3, 0.27, 0.14, 16, 1, true)), cor, 0, y + 0.42, -0.04);
      for (let k = 0; k < 8; k++) m.por(CABECA, uma('ponta', () => new THREE.ConeGeometry(0.06, 0.15, 4)), cor, Math.sin((k * Math.PI) / 4) * 0.29, y + 0.54, Math.cos((k * Math.PI) / 4) * 0.29 - 0.04, { semContorno: true });
  }
}

/** Tubo deitado, do bico (primeiro) ao calcanhar: [z, meia largura, meia altura, altura do meio]. */
function deitado(aneis: readonly (readonly [number, number, number, number])[], quadrado: number): THREE.BufferGeometry {
  const n = 10;
  const e = 2 / quadrado;
  const [pos, indices]: [number[], number[]] = [[], []];
  aneis.forEach(([z, w, h, y], i) => {
    for (let k = 0; k < n; k++) {
      const [s, c] = [Math.sin((k / n) * Math.PI * 2), Math.cos((k / n) * Math.PI * 2)];
      pos.push(w * Math.sign(s) * Math.abs(s) ** e, y - h * Math.sign(c) * Math.abs(c) ** e, z);
      if (i === aneis.length - 1) continue;
      const [q, d] = [i * n + k, i * n + ((k + 1) % n)];
      indices.push(q + n, d, q, q + n, d + n, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
/** Chuteira e sola, a partir do tornozelo (o chão fica em -0,09). */
const CHUTEIRA = deitado([[0.222, 0, 0, -0.055], [0.212, 0.04, 0.018, -0.056], [0.18, 0.068, 0.031, -0.05], [0.13, 0.08, 0.042, -0.04], [0.08, 0.079, 0.056, -0.026], [0.03, 0.073, 0.072, -0.01], [-0.03, 0.068, 0.076, -0.005], [-0.075, 0.056, 0.066, -0.014], [-0.1, 0.03, 0.04, -0.03], [-0.106, 0, 0, -0.035]], 2.3);
const SOLA = deitado([[0.232, 0, 0, -0.078], [0.222, 0.048, 0.01, -0.079], [0.18, 0.077, 0.013, -0.079], [0.11, 0.087, 0.013, -0.079], [0.03, 0.074, 0.013, -0.079], [-0.05, 0.07, 0.013, -0.079], [-0.1, 0.045, 0.012, -0.079], [-0.113, 0, 0, -0.079]], 2.6);

function geometriaDe(v: Visual, goleiro: boolean, longe = false): THREE.BufferGeometry {
  const m = new Montagem(longe);
  const mulher = v.boneco === 'FEMININO';
  const [it, det] = [v.itens ?? {}, v.detalhesDosItens ?? {}];
  const luva = goleiro ? (it.LUVA ?? '#f4f1e6') : null;
  const y = CENTRO_DA_CABECA;
  const [ombro, cintura, quadril] = mulher ? [0.9, 0.88, 1.04] : [1, 1, 1];
  const so = (osso: number) => () => [osso, osso, 0] as const;
  /** Passa de um osso ao outro entre duas alturas (de cima para baixo). */
  const dobra = (cima: number, baixo: number, de: number, ate: number) => (alto: number) => [cima, baixo, suave((de - alto) / (de - ate))] as const;
  // Camisa: peito largo, cintura mais fina, ombro caindo do pescoço e a barra solta por cima do calção.
  m.tubo(TRONCO, [
    [0.6, 0.086, 0.084, 0, -0.012],
    [0.584, 0.118, 0.102, 0, -0.012],
    [0.558, 0.172 * ombro, 0.124, 0, -0.01],
    [0.52, 0.228 * ombro, 0.144, 0, -0.004],
    [0.465, 0.262 * ombro, 0.162, 0, 0.004],
    [0.39, 0.268 * ombro, 0.176, 0, 0.012],
    [0.29, 0.25 * ombro, 0.17, 0, 0.012],
    [0.18, 0.222 * cintura, 0.152, 0, 0.006],
    [0.08, 0.215 * cintura, 0.147, 0, 0.002],
    [-0.02, 0.234 * quadril, 0.165, 0, 0],
    [-0.1, 0.262 * quadril, 0.194, 0, 0.002],
    [-0.13, 0.266 * quadril, 0.198, 0, 0.002, 0.92],
    [-0.112, 0.18, 0.12, 0, 0, 0.4],
  ], v.camisa, dobra(TRONCO, CORPO, 0.16, -0.12), { n: 18, quadrado: 2.15, camisa: true });
  // Gola e pescoço.
  m.tubo(TRONCO, [[0.622, 0.094, 0.092, 0, -0.012], [0.617, 0.112, 0.108, 0, -0.012], [0.576, 0.127, 0.114, 0, -0.01], [0.562, 0.12, 0.1, 0, -0.01]], v.detalhe, so(TRONCO), { n: 12, semContorno: true });
  m.tubo(TRONCO, [[0.82, 0.07, 0.07, 0, 0, 0.7], [0.73, 0.074, 0.076, 0, 0, 0.74], [0.655, 0.08, 0.08, 0, -0.008, 0.9], [0.56, 0.1, 0.09, 0, -0.01]], v.pele, dobra(CABECA, TRONCO, 0.78, 0.63), { n: 10 });
  if (v.cordao) m.por(TRONCO, uma('cordao', () => new THREE.TorusGeometry(0.15, 0.016, 4, 18).rotateX(Math.PI / 2)), '#f2c705', 0, 0.545, 0.05, { giro: [0.62, 0, 0], escala: [1.02, 1, 1.12], semContorno: true });
  // Cabeça.
  m.por(CABECA, uma('cabeca', () => afinar(new THREE.SphereGeometry(CABECA_R, 18, 12), CABECA_R)), v.pele, 0, y, 0);
  m.por(CABECA, uma('rosto', () => afinar(new THREE.SphereGeometry(CABECA_R + 0.005, 16, 11, Math.PI * 0.1, Math.PI * 0.8, Math.PI * 0.25, Math.PI * 0.5), CABECA_R)), v.pele, 0, y, 0, { textura: 'ROSTO', semContorno: true });
  for (const x of [-1, 1]) {
    m.por(CABECA, esfera(0.085), v.pele, x * 0.375, y - 0.04, -0.03, { escala: [0.5, 1, 0.75], giro: [0, x * 0.4, 0] });
    if (mulher) m.por(CABECA, esfera(0.028), '#f2c705', x * 0.39, y - 0.14, -0.01, { semContorno: true });
  }
  // Nariz: a ponta e o começo do osso.
  m.por(CABECA, esfera(0.05), v.pele, 0, y - 0.062, 0.383, { escala: [1.02, 0.8, 0.95], semContorno: true });
  m.por(CABECA, esfera(0.034), v.pele, 0, y - 0.015, 0.373, { escala: [0.85, 1.7, 0.8], giro: [-0.2, 0, 0], semContorno: true });
  porCabelo(m, v);
  porChapeu(m, v);
  if (it.FAIXA && (!v.chapeu || v.chapeu === 'COROA')) {
    m.por(CABECA, uma('faixa', () => new THREE.CylinderGeometry(0.402, 0.425, 0.09, 22, 1, true)), it.FAIXA, 0, y + 0.17, -0.008, { giro: [-0.1, 0, 0], escala: [1.045, 1, 1.09], semContorno: true });
    if (det.FAIXA) m.por(CABECA, uma('meioDaFaixa', () => new THREE.CylinderGeometry(0.411, 0.42, 0.03, 22, 1, true)), det.FAIXA, 0, y + 0.17, -0.008, { giro: [-0.1, 0, 0], escala: [1.055, 1, 1.1], semContorno: true });
  }
  if (v.rosto === 'OCULOS') {
    for (const x of [-1, 1]) {
      m.por(CABECA, esfera(0.1), it.ROSTO ?? '#1e1e1e', x * 0.14, y + 0.0, 0.345, { escala: [1.1, 0.8, 0.4], giro: [0, x * 0.38, 0], semContorno: true });
      m.por(CABECA, cilindro(0.014, 0.32), it.ROSTO ?? '#1e1e1e', x * 0.34, y + 0.03, 0.14, { giro: [Math.PI / 2, 0, x * -0.35], semContorno: true });
    }
    m.por(CABECA, cilindro(0.016, 0.12), it.ROSTO ?? '#1e1e1e', 0, y + 0.02, 0.385, { giro: [0, 0, Math.PI / 2], semContorno: true });
  }
  if (v.rosto === 'PROTETOR') m.por(CABECA, capsula(0.03, 0.13), it.ROSTO ?? '#f2f2ee', 0, y - 0.02, 0.4, { giro: [0, 0, Math.PI / 2], escala: [1, 1, 0.6], semContorno: true });
  // Calção: a cintura no corpo e uma perna de cada lado, que acompanha a coxa.
  // A Calça da Loja é só do goleiro; quem não tem Time na camisa (o Técnico) usa a do agasalho.
  const calca = (goleiro || v.itens?.ROUPA) && v.calca ? (it.CALCA ?? '#2b2b2b') : null;
  const calcao = calca ?? v.calcao;
  m.tubo(TRONCO, [[0, 0.17, 0.13], [-0.01, 0.208 * quadril, 0.15], [-0.07, 0.234 * quadril, 0.172], [-0.14, 0.226 * quadril, 0.164], [-0.2, 0.15, 0.12], [-0.235, 0, 0, 0, 0, 0.8]], calcao, so(CORPO), { n: 14, quadrado: 2.2 });
  const chuteira = it.CHUTEIRA ?? '#26211e';
  const sola = det.CHUTEIRA ?? (it.CHUTEIRA ? '#f4f1e6' : '#e8e2d2');
  for (const [q, j, pe, lado] of [[QE, JE, PE, -1], [QD, JD, PD, 1]] as const) {
    const noQuadril = dobra(CORPO, q, 0.02, -0.13);
    const noJoelho = dobra(q, j, -COXA + 0.08, -COXA - 0.08);
    // O contorno some na virilha e no sovaco: a perna e a manga saem do corpo, não ficam encostadas nele.
    const foraDaVirilha = (alto: number, seno: number) => Math.max(limitar((-0.16 - alto) / 0.08), limitar(seno * lado * 2));
    m.tubo(q, [[0.0, 0.05, 0.08, lado * 0.006], [-0.05, 0.07, 0.1, -lado * 0.004, -0.002], [-0.13, 0.104, 0.138, -lado * 0.002, -0.002], [-0.22, 0.133, 0.167, lado * 0.007], [-0.325, 0.144, 0.176, lado * 0.01], [-0.34, 0.139, 0.17, lado * 0.01, 0, 0.85], [-0.3, 0.095, 0.11, 0, 0, 0.4]], calcao, noQuadril, { n: 12, quadrado: 2.15, contorno: foraDaVirilha });
    if (!calca) m.tubo(q, [[-0.305, 0.1445, 0.1775, lado * 0.009], [-0.337, 0.1455, 0.1775, lado * 0.01]], v.detalhe, noQuadril, { n: 12, quadrado: 2.15, semContorno: true });
    // Perna inteira: coxa, joelho e panturrilha.
    m.tubo(q, [
      [-0.25, 0.1, 0.12, 0, 0, 0.6],
      [-0.345, 0.095, 0.11, 0, 0.004, 0.75],
      [-0.39, 0.087, 0.098, 0, 0.006],
      [-0.435, 0.079, 0.089, 0, 0.01],
      [-0.48, 0.077, 0.088, 0, 0.013],
      [-0.53, 0.073, 0.081, 0, 0],
      [-0.6, 0.086, 0.096, 0, -0.018],
      [-0.68, 0.08, 0.086, 0, -0.016],
      [-0.78, 0.06, 0.064, 0, -0.006],
      [-0.9, 0.052, 0.056],
    ], calca ?? v.pele, noJoelho, { n: 10 });
    // Meião por cima da canela; arriado, fica embolado no tornozelo.
    const doOsso = (alto: number) => -COXA + alto;
    const meiao: Anel[] = v.meiaoArriado
      ? [[doOsso(-0.23), 0.066, 0.07, 0, -0.012, 0.8], [doOsso(-0.24), 0.084, 0.09, 0, -0.01], [doOsso(-0.27), 0.076, 0.08, 0, -0.008, 0.85], [doOsso(-0.295), 0.088, 0.092, 0, -0.006], [doOsso(-0.33), 0.072, 0.076, 0, 0, 0.85], [doOsso(-0.44), 0.062, 0.066]]
      : [[doOsso(-0.065), 0.076, 0.082, 0, -0.004, 0.8], [doOsso(-0.066), 0.093, 0.101, 0, -0.006], [doOsso(-0.11), 0.094, 0.104, 0, -0.014], [doOsso(-0.16), 0.097, 0.108, 0, -0.02], [doOsso(-0.23), 0.09, 0.097, 0, -0.017], [doOsso(-0.33), 0.07, 0.074, 0, -0.006], [doOsso(-0.44), 0.064, 0.068]];
    m.tubo(q, meiao, calca ?? v.meiao, so(j), { n: 10 });
    if (!calca) {
      const [de, ate, r] = v.meiaoArriado ? [-0.238, -0.262, 0.087] : [-0.064, -0.11, 0.0965];
      m.tubo(q, [[doOsso(de), r, r * 1.08, 0, v.meiaoArriado ? -0.01 : -0.006], [doOsso(ate), r, r * 1.09, 0, v.meiaoArriado ? -0.009 : -0.014]], v.detalhe, so(j), { n: 10, semContorno: true });
    }
    // Chuteira: bico, peito do pé, calcanhar, sola, cadarço e uma faixa de cada lado.
    m.por(pe, CHUTEIRA, chuteira, 0, 0, 0);
    m.por(pe, SOLA, sola, 0, 0, 0);
    m.por(pe, torno([[0.066, 0.045], [0.074, 0.05], [0.082, 0.02], [0.08, -0.02]], 10), chuteira, 0, 0, 0, { semContorno: true });
    for (const k of [0, 1, 2]) m.por(pe, uma('cadarco', () => new THREE.BoxGeometry(0.062, 0.01, 0.016)), sola, 0, 0.028 - k * 0.0165, 0.078 + k * 0.034, { giro: [0.5, 0, 0], semContorno: true });
    for (const x of [-1, 1]) m.por(pe, uma('faixaDaChuteira', () => new THREE.BoxGeometry(0.008, 0.052, 0.022)), sola, x * 0.0765, -0.025, 0.055, { giro: [0.5, x * 0.06, 0], semContorno: true });
  }
  // Braços: ombro que sai da camisa sem emenda, manga aberta, antebraço e mão fechada de leve.
  const manga = v.modelo === 'MANGAS' ? v.detalhe : v.camisa;
  const braco = it.MANGA ?? v.pele;
  for (const [o, c, lado] of [[OE, CE, -1], [OD, CD, 1]] as const) {
    const noOmbro = dobra(TRONCO, o, 0.09, -0.05);
    const noCotovelo = dobra(o, c, -BRACO + 0.06, -BRACO - 0.06);
    const dentro = -lado * (1 - ombro) * 0.3;
    const foraDoSovaco = (alto: number, seno: number) => Math.max(limitar((-0.12 - alto) / 0.07), limitar(seno * lado * 2));
    m.tubo(o, [
      [0.062, 0.02, 0.05, dentro - lado * 0.105],
      [0.052, 0.062, 0.07, dentro - lado * 0.072],
      [0.026, 0.088, 0.085, dentro - lado * 0.04],
      [-0.018, 0.096, 0.096, dentro - lado * 0.016],
      [-0.08, 0.098, 0.103, dentro - lado * 0.002],
      [-0.16, 0.103, 0.11, dentro + lado * 0.004],
      [-0.218, 0.109, 0.116, dentro + lado * 0.008],
      [-0.228, 0.104, 0.113, dentro + lado * 0.008, 0, 0.85],
      [-0.19, 0.07, 0.075, dentro, 0, 0.4],
    ], manga, noOmbro, { n: 11, contorno: foraDoSovaco });
    m.tubo(o, [[-0.194, 0.1085, 0.1155, dentro + lado * 0.0065], [-0.225, 0.111, 0.118, dentro + lado * 0.008]], v.detalhe, noOmbro, { n: 11, semContorno: true });
    // Braçadeira de Capitão (ADR-0112), por cima da manga.
    if (v.bracadeira && lado < 0) m.tubo(o, [[-0.07, 0.104, 0.115, dentro], [-0.15, 0.108, 0.118, dentro + lado * 0.004]], '#f2b705', noOmbro, { n: 11, semContorno: true });
    m.tubo(o, [
      [-0.15, 0.07, 0.074, dentro, 0, 0.6],
      [-0.23, 0.066, 0.071, dentro, 0, 0.78],
      [-0.265, 0.059, 0.063, dentro * 0.6],
      [-0.3, 0.056, 0.06, 0, -0.003],
      [-0.35, 0.063, 0.066],
      [-0.41, 0.056, 0.057],
      [-0.48, 0.039, 0.037],
      [-0.52, 0.036, 0.035],
    ], braco, noCotovelo, { n: 9 });
    if (it.MUNHEQUEIRA) m.tubo(o, [[-0.45, 0.054, 0.053], [-0.455, 0.06, 0.058], [-0.51, 0.056, 0.053], [-0.515, 0.046, 0.044]], it.MUNHEQUEIRA, so(c), { n: 9, semContorno: true });
    const g = luva ? 1.6 : 1.36;
    const mao = luva ?? v.pele;
    if (luva) m.tubo(o, [[-0.455, 0.05, 0.05], [-0.46, 0.068, 0.066], [-0.515, 0.066, 0.063], [-0.52, 0.05, 0.05]], det.LUVA ?? luva, so(c), { n: 9 });
    const [mx, mz] = [0.034 * g, 0.05 * g];
    m.tubo(o, [
      [-0.505, 0.032, 0.036],
      [-0.505 - 0.026 * g, mx * 0.95, mz * 0.94, 0, 0.004],
      [-0.505 - 0.066 * g, mx * 1.05, mz * 1.08, -lado * 0.002, 0.008],
      [-0.505 - 0.098 * g, mx, mz, -lado * 0.008, 0.012],
      [-0.505 - 0.128 * g, mx * 0.86, mz * 0.86, -lado * 0.018, 0.014],
      [-0.505 - 0.146 * g, mx * 0.5, mz * 0.55, -lado * 0.026, 0.014],
      [-0.505 - 0.15 * g, 0, 0, -lado * 0.028, 0.014],
    ], mao, so(c), { n: 9 });
    m.por(c, capsula(0.02, 0.045), mao, -lado * 0.012 * g, -0.262 - 0.03 * g, 0.05 * g, { giro: [-0.5, 0, 0], escala: [g, g, g], semContorno: true });
    // Dedos: três riscos do lado de fora da mão.
    const risco = `#${new THREE.Color(mao).multiplyScalar(0.5).getHexString()}`;
    for (const k of [-1, 0, 1]) m.por(c, uma('dedo', () => new THREE.BoxGeometry(0.008, 0.062, 0.007)), risco, lado * 0.0295 * g, -0.225 - 0.104 * g, (0.012 + k * 0.023) * g, { giro: [0, 0, -lado * 0.22], semContorno: true });
  }
  return m.fechar();
}

interface DoBoneco {
  /** Qual dos `ROSTOS` aparece. */
  rosto: { value: number };
  /** Para onde a barra da camisa voa (unidades do mundo). */
  pano: { value: THREE.Vector3 };
}
/** A barra da camisa solta: vai com o vento da corrida, mais do lado para onde ele empurra, e não entra no calção. */
const SOLTA_A_BARRA = `#ifdef USE_SKINNING
  if (uv.x < 0.501 && uv.y > 0.5) {
    float solta = 1.0 - smoothstep(0.52, 0.74, uv.y);
    vec3 daqui = normalize(objectNormal);
    float leva = max(0.0, dot(daqui, normalize(pano + vec3(1e-5))));
    transformed += pano * solta * (0.25 + leva) + daqui * solta * length(pano) * 0.28;
  }
#endif`;

/** Fio de luz quente na borda de cima do boneco: ele se destaca do gramado. */
function luzNaBorda(s: THREE.WebGLProgramParametersWithUniforms, u: DoBoneco): void {
  // Trocar de rosto: a mesma malha passa a ler outro desenho na textura.
  Object.assign(s.uniforms, u);
  s.vertexShader = `uniform float rosto;\nuniform vec3 pano;\n${s.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\n if (vMapUv.x < 0.2501 && vMapUv.y < 0.5) vMapUv.x += rosto * 0.25;').replace('#include <project_vertex>', `${SOLTA_A_BARRA}\n#include <project_vertex>`);
  s.fragmentShader = s.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float borda = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5) * smoothstep(-0.2, 0.7, normal.y);
    outgoingLight += diffuseColor.rgb * vec3(1.0, 0.92, 0.72) * borda * 0.7;
    #include <opaque_fragment>`,
  );
}

/** Onde um adereço de comemoração se prende. */
export type Preso = 'QUADRIL' | 'TRONCO' | 'CABECA' | 'BRACO_E' | 'BRACO_D' | 'MAO_E' | 'MAO_D';
// Quadril e tronco são o mesmo ponto: o tronco se inclina com as costas.
const OSSO_DE: Record<Preso, number> = { QUADRIL: TRONCO, TRONCO, CABECA, BRACO_E: OE, BRACO_D: OD, MAO_E: CE, MAO_D: CD };
const NA_MAO = new THREE.Matrix4().makeTranslation(0, -0.24, 0);

const LIMITES = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);

/** O pé procura ficar plano no chão; com o joelho bem dobrado, a ponta estica. */
const tornozelo = (coxa: number, joelho: number): number => {
  const solto = suave((joelho - 0.7) / 0.6);
  return -limitar(coxa + joelho, -0.6, 0.55) * (1 - solto) + 0.45 * solto;
};

const [INVERSO, QUADRIL, ALVO] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];

/** Um boneco em campo. */
export class Boneco {
  readonly raiz = new THREE.Group();
  private readonly ossos: THREE.Bone[];
  private readonly malha: THREE.SkinnedMesh;
  private readonly inteira: THREE.BufferGeometry;
  private simples: THREE.BufferGeometry | null = null;
  private readonly contorno: THREE.SkinnedMesh;
  readonly atual = Object.fromEntries(JUNTAS.map((k) => [k, 0])) as Record<Junta, number>;
  /** Para onde o corpo olha (0 = para baixo no campo) e a fase da corrida. */
  rumo = 0;
  /** Quanto o corpo cai para dentro da curva e quanto está baixo, marcando (0 a 1). */
  curva = 0;
  marca = 0;
  fase = 0;
  readonly passos = new Passos();
  /** Quanto cada perna obedece ao chão (1) ou à pose do gesto (0), e quanto o quadril desceu para os pés alcançarem. */
  private readonly firme: [number, number] = [1, 1];
  private desce = 0;
  private readonly u: DoBoneco = { rosto: { value: 0 }, pano: { value: new THREE.Vector3() } };
  private readonly vento = new THREE.Vector3();
  /** O jeito dele de correr. */
  readonly jeito: JeitoDeCorrer;
  /** Comemoração da Loja de quem é este boneco. */
  comemoracao: Visual['comemoracao'];
  /** Último quadro em que apareceu (para esconder quem saiu). */
  visto = -1;

  /** `semente` (0 a 1) dá a cada um altura e corpo um pouco diferentes. */
  constructor(private readonly v: Visual, time: TimeId | null, private readonly goleiro: boolean, semente = 0.5) {
    this.ossos = OSSOS.map(([, x, y]) => {
      const b = new THREE.Bone();
      b.position.set(x, y, 0);
      return b;
    });
    OSSOS.forEach(([mae], i) => mae >= 0 && this.ossos[mae]!.add(this.ossos[i]!));
    const geo = (this.inteira = geometriaDe(v, goleiro));
    const mat = new THREE.MeshToonMaterial({ map: texturaDe(v, time), vertexColors: true, gradientMap: DEGRAUS });
    mat.onBeforeCompile = (s) => luzNaBorda(s, this.u);
    mat.customProgramCacheKey = () => 'boneco';
    this.malha = new THREE.SkinnedMesh(geo, mat);
    this.malha.castShadow = true;
    this.contorno = new THREE.SkinnedMesh(geo, materialDoContorno(this.u.pano));
    this.raiz.add(this.ossos[CORPO]!, this.malha, this.contorno);
    // Uns mais altos, uns mais magros, uns mais fortes.
    const largo = (goleiro ? 1.02 : 0.95) + ((semente * 7.3) % 1) * 0.19;
    this.jeito = jeitoDe(semente);
    this.raiz.updateMatrixWorld(true);
    const esqueleto = new THREE.Skeleton(this.ossos);
    this.malha.bind(esqueleto, new THREE.Matrix4());
    this.contorno.bind(esqueleto, new THREE.Matrix4());
    this.raiz.scale.set(largo, (goleiro ? 1.04 : 0.96) + semente * (goleiro ? 0.07 : 0.14), largo);
    this.malha.boundingSphere = this.contorno.boundingSphere = LIMITES;
  }

  usarRosto(r: Rosto): void {
    this.u.rosto.value = ROSTOS.indexOf(r);
  }

  /** A camisa vai atrás do movimento, com uma onda no ritmo da passada. `s`, `dt`: s de Ao Vivo. */
  ventar(s: number, dt: number, naHora: boolean): void {
    const { vx, vz, v } = this.passos;
    const forca = Math.min(0.055, v * 0.006) * (1 + 0.35 * Math.sin(s * 17 + this.jeito.braco * 40));
    const k = naHora ? 1 : 1 - Math.exp(-dt * 12);
    this.vento.set(v > 0.3 ? (-vx / v) * forca : 0, Math.max(0, forca * 0.25 - this.passos.sobe() * 0.25), v > 0.3 ? (-vz / v) * forca : 0);
    this.u.pano.value.lerp(this.vento, k);
  }

  comContorno(sim: boolean): void {
    this.contorno.visible = sim;
  }

  /** De longe, o boneco usa a malha simples (feita na primeira vez que precisa). */
  deLonge(sim: boolean): void {
    if (sim) this.simples ??= geometriaDe(this.v, this.goleiro, true);
    this.malha.geometry = this.contorno.geometry = sim ? this.simples! : this.inteira;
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
    o[CORPO]!.position.set(v.dx * c + v.dz * s, v.y < 0 ? v.y * DESCE : v.y, -v.dx * s + v.dz * c);
    o[TRONCO]!.rotation.set(v.tx, v.ty, v.tz);
    o[CABECA]!.rotation.set(v.hx, v.hy, v.hz, 'YXZ');
    o[QE]!.rotation.set(v.qE, 0, -v.pE);
    o[QD]!.rotation.set(v.qD, 0, v.pD);
    o[JE]!.rotation.x = v.jE;
    o[JD]!.rotation.x = v.jD;
    o[PE]!.rotation.set(tornozelo(v.rx + v.qE, v.jE), 0, 0);
    o[PD]!.rotation.set(tornozelo(v.rx + v.qD, v.jD), 0, 0);
    o[OE]!.rotation.set(v.oE, v.gE, -v.aE, 'XZY');
    o[OD]!.rotation.set(v.oD, -v.gD, v.aD, 'XZY');
    o[OE]!.scale.y = 1 + v.sE;
    o[OD]!.scale.y = 1 + v.sD;
    o[CE]!.rotation.x = v.cE;
    o[CD]!.rotation.x = v.cD;
  }

  /** Depois da pose, põe os pés onde os passos mandam. `firme`: quanto cada perna obedece; `k`, como em `mover`. */
  pisar(firme: readonly [number, number], k: number): void {
    const [o, v, { pes }] = [this.ossos, this.atual, this.passos];
    const corpo = o[CORPO]!;
    const { position: p, scale: e } = this.raiz;
    this.firme[0] += (firme[0] - this.firme[0]) * k;
    this.firme[1] += (firme[1] - this.firme[1]) * k;
    if (this.firme[0] < 0.01 && this.firme[1] < 0.01) {
      this.desce = 0;
      return;
    }
    INVERSO.copy(corpo.quaternion).invert();
    // O quadril desce até a perna que está no chão alcançar o pé.
    let teto = Infinity;
    for (const [i, pe] of pes.entries()) {
      if (!pe.noChao || this.firme[i]! < 0.5) continue;
      QUADRIL.set((i ? 1 : -1) * QUADRIL_X, PERNA, 0).applyQuaternion(corpo.quaternion).add(corpo.position);
      const longe = Math.hypot((pe.x - p.x) / e.x - QUADRIL.x, (pe.z - p.z) / e.z - QUADRIL.z);
      teto = Math.min(teto, alcance(longe, pe.y) - QUADRIL.y);
    }
    const falta = limitar(-teto, 0, 0.34);
    this.desce += (falta - this.desce) * (k === 1 ? 1 : Math.min(1, k * (falta > this.desce ? 1.8 : 0.9)));
    corpo.position.y -= this.desce * Math.max(this.firme[0], this.firme[1]);
    for (const [i, pe] of pes.entries()) {
      const f = this.firme[i]!;
      if (f < 0.01) continue;
      ALVO.set((pe.x - p.x) / e.x, pe.y, (pe.z - p.z) / e.z).sub(corpo.position).applyQuaternion(INVERSO);
      const { q, r, j } = dobrar(ALVO.x - (i ? 1 : -1) * QUADRIL_X, ALVO.y - PERNA, ALVO.z);
      const [coxa, joelho, pontaDoPe] = [o[i ? QD : QE]!.rotation, o[i ? JD : JE]!.rotation, o[i ? PD : PE]!.rotation];
      coxa.set(coxa.x + (q - coxa.x) * f, 0, coxa.z + (r - coxa.z) * f);
      joelho.x += (j - joelho.x) * f;
      pontaDoPe.x += (limitar(pe.ponta - (v.rx + q + j), -1, 1) - pontaDoPe.x) * f;
      // O quadril gira na passada; o pé continua apontando para onde vai.
      pontaDoPe.y = -limitar(v.ry, -0.35, 0.35) * f;
    }
  }

  /** Onde estão os dois tornozelos no mundo. */
  pes(): [THREE.Vector3, THREE.Vector3] {
    this.raiz.updateMatrixWorld(true);
    return [this.ossos[PE]!.getWorldPosition(new THREE.Vector3()), this.ossos[PD]!.getWorldPosition(new THREE.Vector3())];
  }

  /** Mão direita (para o cartão do juiz) e o centro do corpo (para a poeira). */
  naMao(o: THREE.Object3D): void {
    this.ossos[CD]!.add(o);
  }
  /** De onde um adereço preso nesse osso parte. Na cabeça, na escala em que ela é desenhada. */
  lugarDe(onde: Preso, para: THREE.Matrix4): THREE.Matrix4 {
    para.copy(this.ossos[OSSO_DE[onde]]!.matrixWorld);
    if (onde === 'CABECA') para.scale(new THREE.Vector3().setScalar(TAMANHO_DA_CABECA));
    else if (onde === 'MAO_E' || onde === 'MAO_D') para.multiply(NA_MAO);
    return para;
  }
  /** O meio das duas mãos, ou só a direita. */
  maos(para: THREE.Vector3, soDireita = false): THREE.Vector3 {
    this.raiz.updateMatrixWorld(true);
    const d = new THREE.Vector3().setFromMatrixPosition(this.lugarDe('MAO_D', new THREE.Matrix4()));
    para.copy(d);
    if (!soDireita) para.setFromMatrixPosition(this.lugarDe('MAO_E', new THREE.Matrix4())).add(d).multiplyScalar(0.5);
    return para;
  }
  /** Onde ficariam as mãos (ou uma delas, ou um pé), a partir do lugar do boneco, numa pose e num rumo; o boneco fica como estava. */
  medir(pose: Pose, rumo: number, onde: 'MAOS' | 'MAO_E' | 'MAO_D' | 'PE_E' | 'PE_D'): THREE.Vector3 {
    const [antes, r] = [{ ...this.atual }, this.rumo];
    this.rumo = rumo;
    this.mover(pose, 1);
    const p = new THREE.Vector3();
    if (onde === 'MAOS') this.maos(p);
    else {
      this.raiz.updateMatrixWorld(true);
      if (onde === 'MAO_E' || onde === 'MAO_D') p.setFromMatrixPosition(this.lugarDe(onde, new THREE.Matrix4()));
      else this.ossos[onde === 'PE_E' ? PE : PD]!.getWorldPosition(p);
    }
    p.sub(this.raiz.position);
    Object.assign(this.atual, antes);
    this.rumo = r;
    this.mover(this.atual, 1);
    return p;
  }
  centro(para: THREE.Vector3): THREE.Vector3 {
    return this.ossos[TRONCO]!.getWorldPosition(para);
  }

  destruir(): void {
    this.inteira.dispose();
    this.simples?.dispose();
    const m = this.malha.material as THREE.MeshToonMaterial;
    m.map?.dispose();
    m.dispose();
    (this.contorno.material as THREE.Material).dispose();
    this.malha.skeleton.dispose();
  }
}
