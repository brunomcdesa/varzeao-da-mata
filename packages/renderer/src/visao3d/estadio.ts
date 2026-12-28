/** O campo da Visão 3D: gramado, gols, torcida, mata e a várzea em volta. Tudo parado vira poucas malhas. */
import * as THREE from 'three';
import { ESTADIOS, IDENTIDADE, type TimeId } from '@liga/shared';
import type { Lado } from '@liga/sim';
import { misturar } from '../arquibancada.js';
import { escudo } from '../escudos.js';
import { COLUNAS, COR, LINHAS, contraste, ruido } from '../pixel.js';
import type { Visual } from '../sprites.js';
import type { Clima } from '../clima.js';
import { Bloco } from './bloco.js';
import { DEGRAUS } from './boneco.js';
import { ceu, foraDoCampo, gramaDePerto, matoAoLonge, tufos, type Bicho } from './campinho.js';
import { LUZ_DO_CLIMA, PiscaPisca, gorroDaTorcida, pintarPocas } from './clima.js';
import { MARCA_DO_PENALTI } from './disputa.js';
import { LUGAR_DA_MARCA, marcaAosPoucos, marcaDoEstadio } from './marcaDoEstadio.js';
import { FOLGA_DO_CAMPO as K, FUNDO, LARGURA, MEIO_GOL, TRAVESSAO } from './medidas.js';

/** Onde a grama acabou, na régua do 2D: [meio x, meio y, raio x, raio y, quantas manchas]. */
const TERRA: readonly (readonly [number, number, number, number, number?])[] = [
  [135, 78, 36, 20], [135, 446, 36, 20], [135, 262, 28, 18],
  [26, 262, 8, 60, 70], [244, 262, 8, 44, 60], [74, 150, 13, 9, 34], [196, 372, 14, 10, 34], [190, 168, 9, 13, 26], [82, 350, 10, 12, 28], [135, 118, 9, 6, 24], [135, 406, 9, 6, 24], [24, 68, 9, 8, 26], [246, 68, 9, 8, 26], [24, 456, 9, 8, 26], [246, 456, 9, 8, 26],
];
/** O ponto (no mundo) está no terrão? */
export const naTerra = (x: number, z: number): boolean => {
  const [px, py] = [(x / LARGURA + 0.5) * 234 + 18, (z / (FUNDO * 2) + 0.5) * 400 + 62];
  return TERRA.some(([cx, cy, rx, ry]) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 < 1);
};

/** O gramado da Liga (faixas, terrão, marcas de chuteira e cal gasta), pintado liso. */
function gramado(clima: Clima): HTMLCanvasElement {
  const E = 5;
  const c = document.createElement('canvas');
  c.width = COLUNAS * E;
  c.height = LINHAS * E;
  const g = c.getContext('2d')!;
  g.scale(E, E);
  g.fillStyle = COR.mataClara;
  g.fillRect(0, 0, COLUNAS, LINHAS);
  const [X, Y, W, H] = [18, 62, 234, 400];
  for (let y = 0; y < H; y += 40) {
    g.fillStyle = (y / 40) % 2 ? COR.gramaFaixa : COR.grama;
    g.fillRect(X - 12, Y + y, W + 24, 40);
  }
  g.fillStyle = COR.gramaFaixa;
  g.fillRect(X - 12, Y - 18, W + 24, 18);
  g.fillRect(X - 12, Y + H, W + 24, 18);
  for (let i = 0; i < 16000; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,255,210,0.09)' : 'rgba(10,40,10,0.12)';
    g.fillRect(X + ruido(i, 1, 21) * W, Y + ruido(i, 2, 21) * H, 0.24, 1.1 + ruido(i, 3, 21) * 0.7);
  }
  // Manchas de grama mais seca e mais viva, para o verde não ficar chapado.
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [X + ruido(i, 1, 71) * W, Y + ruido(i, 2, 71) * H, 10 + ruido(i, 3, 71) * 26];
    const m = g.createRadialGradient(x, y, 0, x, y, r);
    const cor = i % 3 ? '20,58,18' : '190,178,72';
    m.addColorStop(0, `rgba(${cor},${i % 3 ? 0.16 : 0.13})`);
    m.addColorStop(1, `rgba(${cor},0)`);
    g.fillStyle = m;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const [cx, cy, rx, ry, quantas = 260] of TERRA) {
    for (let i = 0; i < quantas; i++) {
      const [a, d] = [ruido(i, 4, cy) * 6.29, Math.sqrt(ruido(i, 5, cy))];
      const [x, y, r] = [cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, 3 + ruido(i, 6, cy) * 4];
      const m = g.createRadialGradient(x, y, 0, x, y, r);
      const cor = i % 5 === 0 ? '122,68,38' : i % 7 === 0 ? '196,132,84' : '168,93,55';
      m.addColorStop(0, `rgba(${cor},0.5)`);
      m.addColorStop(1, `rgba(${cor},0)`);
      g.fillStyle = m;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Marcas de chuteira: as travas, em dupla, para todo lado.
    for (let i = 0; i < quantas * 0.4; i++) {
      const [a, d, gira] = [ruido(i, 7, cx + cy) * 6.29, Math.sqrt(ruido(i, 8, cx + cy)) * 1.25, ruido(i, 9, cx + cy) * 3.14];
      g.save();
      g.translate(cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry);
      g.rotate(gira);
      g.fillStyle = i % 3 ? 'rgba(70,36,18,0.38)' : 'rgba(228,176,126,0.3)';
      for (const [u, w] of [[-0.45, -0.75], [0.45, -0.75], [-0.5, -0.1], [0.5, -0.1], [-0.35, 0.8], [0.35, 0.8]] as const) g.fillRect(u - 0.14, w - 0.2, 0.28, 0.4);
      g.restore();
    }
  }
  pintarPocas(g, clima, [X, Y, W, H]);
  g.strokeStyle = COR.cal;
  g.lineWidth = 0.85;
  g.strokeRect(X, Y, W, H);
  g.beginPath();
  g.moveTo(X, Y + H / 2);
  g.lineTo(X + W, Y + H / 2);
  g.moveTo(X + W / 2 + 33, Y + H / 2);
  g.arc(X + W / 2, Y + H / 2, 33, 0, 7);
  g.stroke();
  for (const [y0, s] of [[Y, 1], [Y + H, -1]] as const) {
    g.strokeRect(X + W * 0.25, Math.min(y0, y0 + s * 48), W * 0.5, 48);
    g.strokeRect(X + W * 0.37, Math.min(y0, y0 + s * 18), W * 0.26, 18);
    g.fillStyle = COR.cal;
    g.beginPath();
    g.arc(X + W / 2, y0 + s * H * MARCA_DO_PENALTI.y, 1.3, 0, 7);
    g.fill();
  }
  // A cal gasta: o verde (ou a terra) aparece por cima dela aqui e ali.
  for (let i = 0; i < 2600; i++) {
    const naLateral = i % 2 === 0;
    const [x, y] = naLateral ? [X + (i % 4 ? W : 0) + (ruido(i, 1, 81) - 0.5) * 1.2, Y + ruido(i, 2, 81) * H] : [X + ruido(i, 1, 81) * W, Y + [0, 18, 48, H / 2, H - 48, H - 18, H][i % 7]! + (ruido(i, 2, 81) - 0.5) * 1.2];
    g.fillStyle = `rgba(74,128,52,${0.25 + ruido(i, 3, 81) * 0.5})`;
    g.fillRect(x, y, naLateral ? 0.4 : 0.9 + ruido(i, 4, 81), naLateral ? 0.9 + ruido(i, 4, 81) : 0.4);
  }
  // Fim de tarde: a sombra das árvores entra pela lateral de onde vem o sol.
  if (clima === 'SOL') for (let i = 0; i < 46; i++) {
    const [y, r] = [Y - 14 + (i / 45) * (H + 28), 13 + ruido(i, 1, 91) * 15];
    const x = X + W + 16 - ruido(i, 2, 91) * 24;
    const m = g.createRadialGradient(x, y, r * 0.55, x, y, r);
    m.addColorStop(0, 'rgba(12,34,40,0.3)');
    m.addColorStop(1, 'rgba(12,34,40,0)');
    g.fillStyle = m;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

function placa(texto: string, fundo: string, tinta: string): THREE.MeshBasicMaterial {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const p = c.getContext('2d')!;
  p.fillStyle = '#4a2f1d';
  p.fillRect(0, 0, 512, 96);
  p.fillStyle = fundo;
  p.fillRect(8, 8, 496, 80);
  p.font = '68px "Jersey 10"';
  p.textAlign = 'center';
  p.textBaseline = 'middle';
  p.fillStyle = tinta;
  p.fillText(texto, 256, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map: t });
}

/** Olhos e boca num fundo branco: a cor da pele vem de cada torcedor. */
function rostoDaTorcida(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#24170e';
  // A frente da esfera (+z) fica em u = 0,25.
  for (const x of [51, 77]) {
    g.beginPath();
    g.ellipse(x, 62, 5, 8, 0, 0, 7);
    g.fill();
  }
  g.fillStyle = '#7a2f24';
  g.beginPath();
  g.ellipse(64, 81, 8, 4, 0, 0, 7);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Bandeirões das duas torcidas, com o escudo do Time, balançando atrás dos gols: uma malha só. */
function montarBandeiras(cena: THREE.Object3D, onde: { x: number; z: number; lado: Lado }[], times: Record<Lado, TimeId>, visual: (time: TimeId, nome: string) => Visual): (s: number) => void {
  const [NX, NY, W, H] = [8, 2, 2.7, 1.7];
  // Pano: mandante na metade de cima da textura, visitante na de baixo.
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const p = c.getContext('2d')!;
  p.imageSmoothingEnabled = false;
  (['mandante', 'visitante'] as const).forEach((l, k) => {
    const v = visual(times[l], 'bandeira');
    p.fillStyle = v.camisa;
    p.fillRect(0, k * 160, 256, 160);
    p.fillStyle = v.detalhe;
    p.fillRect(0, k * 160, 256, 26);
    p.fillRect(0, k * 160 + 134, 256, 26);
    p.drawImage(escudo(times[l]) as CanvasImageSource, 82, k * 160 + 32, 84, 96);
  });
  const mapa = new THREE.CanvasTexture(c);
  mapa.colorSpace = THREE.SRGBColorSpace;
  const uv: number[] = [];
  const idx: number[] = [];
  const mastros = new Bloco();
  onde.forEach((b, k) => {
    const base = k * (NX + 1) * (NY + 1);
    // De costas para o campo o pano viraria espelhado: do lado de baixo, o desenho inverte.
    const vira = b.z > 0;
    for (let j = 0; j <= NY; j++)
      for (let i = 0; i <= NX; i++) {
        uv.push(vira ? 1 - i / NX : i / NX, (b.lado === 'mandante' ? 0.5 : 0) + 0.5 * (1 - j / NY));
        if (i < NX && j < NY) {
          const a = base + j * (NX + 1) + i;
          idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
        }
      }
    mastros.caixa(0.08, 3.6, 0.08, '#5a3a24', b.x, 3.1, b.z);
  });
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(onde.length * (NX + 1) * (NY + 1) * 3), 3);
  g.setAttribute('position', pos);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: mapa, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  cena.add(m, mastros.fechar());
  return (s) => {
    let n = 0;
    onde.forEach((b, k) => {
      for (let j = 0; j <= NY; j++)
        for (let i = 0; i <= NX; i++) {
          const u = i / NX;
          pos.setXYZ(n++, b.x + u * W, 4.9 - (j / NY) * H + Math.sin(s * 3.2 - u * 4 + k) * 0.1 * u - u * 0.12, b.z + Math.sin(s * 5 - u * 5 + k * 1.7) * 0.28 * u);
        }
    });
    pos.needsUpdate = true;
  };
}

/** Um torcedor: onde está, de que Time é e as cores dele. */
export interface Torcedor {
  x: number;
  y: number;
  z: number;
  rumo: number;
  lado: Lado;
  fase: number;
  bracoLevantado: boolean;
  /** Número dele na torcida inteira. */
  quem: number;
}

const SUMIU = new THREE.Matrix4().makeScale(0, 0, 0);

/** Torcida em instâncias: 5 desenhos para todo mundo. Pula quando o Time dela marca. */
class Torcida {
  private readonly pecas: THREE.InstancedMesh[];
  readonly grupo = new THREE.Group();
  private readonly bracos: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly mao = new THREE.Object3D();
  private quieta = false;

  constructor(mundo: THREE.Object3D, private readonly gente: Torcedor[], visual: (t: Torcedor, i: number) => Visual, natal: boolean) {
    const mat = new THREE.MeshToonMaterial({ gradientMap: DEGRAUS });
    const n = gente.length;
    const cena = this.grupo;
    mundo.add(cena);
    const de = (g: THREE.BufferGeometry, y: number, cor: (v: Visual) => string, material = mat) => {
      const m = new THREE.InstancedMesh(g.clone().translate(0, y, 0), material, n);
      gente.forEach((t, i) => m.setColorAt(i, new THREE.Color(cor(visual(t, t.quem)))));
      m.frustumCulled = false;
      cena.add(m);
      return m;
    };
    this.pecas = [
      de(new THREE.CylinderGeometry(0.2, 0.28, 0.62, 7), 0.7, (v) => v.camisa),
      de(new THREE.CylinderGeometry(0.285, 0.29, 0.14, 7), 0.62, (v) => v.detalhe),
      de(new THREE.CylinderGeometry(0.24, 0.2, 0.42, 6), 0.21, (v) => v.calcao),
      de(new THREE.SphereGeometry(0.33, 9, 7), 1.3, (v) => v.pele, new THREE.MeshToonMaterial({ gradientMap: DEGRAUS, map: rostoDaTorcida() })),
      de(new THREE.SphereGeometry(0.35, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.6), 1.31, (v) => v.cabelo),
    ];
    if (natal) {
      const { geo, mat: pano } = gorroDaTorcida();
      const m = new THREE.InstancedMesh(geo, pano, n);
      m.frustumCulled = false;
      m.userData.gorro = true;
      cena.add(m);
      this.pecas.push(m);
    }
    this.bracos = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.075, 0.36, 1, 5).translate(0, -0.2, 0), mat, n * 2);
    this.bracos.frustumCulled = false;
    gente.forEach((t, i) => {
      const c = new THREE.Color(visual(t, t.quem).pele);
      this.bracos.setColorAt(i * 2, c);
      this.bracos.setColorAt(i * 2 + 1, c);
    });
    cena.add(this.bracos);
    this.o.add(this.mao);
    this.mover(0, null, 0);
  }

  /** `festa`: o Time que acabou de marcar; `forca`, de 0 a 1. */
  mover(s: number, festa: Lado | null, forca: number): void {
    if (!festa && this.quieta) return;
    this.quieta = !festa;
    this.gente.forEach((t, i) => {
      const f = festa === t.lado ? forca : 0;
      // Cada um no seu ritmo: uns pulam alto, outros só levantam os braços.
      const pulo = Math.abs(Math.sin(s * (7 + (t.quem % 5) * 0.55) + t.fase)) * (0.25 + (t.quem % 4) * 0.16) * f;
      this.o.position.set(t.x, t.y + pulo, t.z);
      this.o.rotation.set(0, t.rumo + Math.sin(s * 4 + t.fase) * 0.3 * f, Math.sin(s * 6 + t.fase) * 0.12 * f);
      this.o.updateMatrix();
      // Natal: três em cada quatro de gorro.
      for (const p of this.pecas) p.setMatrixAt(i, p.userData.gorro && t.quem % 4 === 3 ? SUMIU : this.o.matrix);
      [-1, 1].forEach((d, k) => {
        const sobe = Math.max(f, t.bracoLevantado && k ? 1 : 0);
        this.mao.position.set(d * 0.26, 0.95, 0);
        this.mao.rotation.set(0, 0, d * (0.25 + 2.35 * sobe + Math.sin(s * 10 + t.fase) * 0.25 * f));
        this.mao.updateMatrix();
        this.bracos.setMatrixAt(i * 2 + k, this.mao.matrix.premultiply(this.o.matrix));
      });
    });
    for (const p of [...this.pecas, this.bracos]) p.instanceMatrix.needsUpdate = true;
  }
}

export interface Rede {
  malha: THREE.LineSegments;
  base: Float32Array;
  /** -1: gol de cima; 1: gol de baixo. */
  lado: number;
}

/** Rede do gol: fios em grade no fundo, no teto e dos lados. */
function rede(lado: number): Rede {
  const pontos: number[] = [];
  const [w, h, d, passo] = [MEIO_GOL, TRAVESSAO, 1.75, 0.35];
  const fio = (a: [number, number, number], b: [number, number, number], n: number) => {
    for (let k = 0; k < n; k++) for (const f of [k / n, (k + 1) / n]) pontos.push(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, lado * (FUNDO + a[2] + (b[2] - a[2]) * f));
  };
  for (let x = -w; x <= w + 0.01; x += passo) {
    fio([x, 0, d], [x, h, d * 0.75], 8);
    fio([x, h, 0], [x, h, d * 0.75], 3);
  }
  for (let y = 0; y <= h; y += passo) {
    const z = d - d * 0.25 * (y / h);
    fio([-w, y, z], [w, y, z], 18);
    for (const x of [-w, w]) fio([x, y, 0], [x, y, z], 2);
  }
  for (let z = passo; z < d; z += passo) {
    fio([-w, h, Math.min(z, d * 0.75)], [w, h, Math.min(z, d * 0.75)], 10);
    for (const x of [-w, w]) fio([x, 0, z], [x, h, Math.min(z, d * 0.75)], 2);
  }
  const g = new THREE.BufferGeometry();
  const base = new Float32Array(pontos);
  g.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
  const malha = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dfe6da', transparent: true, opacity: 0.55 }));
  malha.frustumCulled = false;
  return { malha, base, lado };
}

export interface Estadio {
  redes: Rede[];
  /** A torcida de cada ponta do campo e a gente em pé nas laterais: só se desenha a que a câmera vê. */
  torcida: Torcida[];
  /** Balança os bandeirões (s de Ao Vivo). */
  bandeiras: (s: number) => void;
  bichos: Bicho[];
  /** Pisca-pisca do Natal. */
  pisca: PiscaPisca | null;
  /** O que fica no caminho da câmera quando ela está atrás daquele gol: [de cima, de baixo]. */
  pontas: [THREE.Group, THREE.Group];
  /** Para de montar a Marca, se ela ainda não ficou pronta. */
  parar: () => void;
}

/** Largura da arquibancada atrás de cada gol e quantos cabem numa fila. */
const ARQUIBANCADA = 41;
const NA_FILA = 33;

export function montarEstadio(cena: THREE.Scene, times: Record<Lado, TimeId>, visualDoTorcedor: (time: TimeId, nome: string) => Visual, o: { clima: Clima; natal: boolean; estadio: TimeId | null; marcaNaHora?: boolean }): Estadio {
  const tex = new THREE.CanvasTexture(gramado(o.clima));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(27 * K, 48 * K), new THREE.MeshBasicMaterial({ map: tex, color: LUZ_DO_CLIMA[o.clima].chao, aoMap: gramaDePerto(), aoMapIntensity: 0.42 }));
  chao.rotation.x = -Math.PI / 2;
  chao.position.z = -2.2 * K;
  const mata = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: new THREE.Color(COR.mataClara).multiply(new THREE.Color(LUZ_DO_CLIMA[o.clima].chao)) }));
  mata.rotation.x = -Math.PI / 2;
  mata.position.y = -0.05;
  cena.add(mata, chao, ceu(o.clima), matoAoLonge(o.clima), tufos());

  const pontas: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  cena.add(...pontas);
  // O Estádio do mandante (ADR-0231): placa com o nome, madeira pintada e a Marca num palanque atrás da torcida.
  const casa = o.estadio && ESTADIOS[o.estadio] ? { ...IDENTIDADE[o.estadio], ...ESTADIOS[o.estadio]! } : null;
  const [madeira, beirada] = casa ? [misturar(casa.primaria, COR.madeiraEscura, 0.35), misturar(casa.secundaria, COR.madeiraLuz, 0.25)] : [COR.madeiraEscura, COR.madeiraLuz];
  const naMarca = (x: number) => !!casa && Math.abs(x) < LUGAR_DA_MARCA.livre;
  const placas = casa ? [placa(casa.nome.toUpperCase(), casa.primaria, contraste(casa.primaria)), placa(casa.nome.toUpperCase(), casa.secundaria, contraste(casa.secundaria))] : [placa('VARZEÃO DA MATA', '#f2b705', '#2a1a0e'), placa('BAR DO CAMPINHO', '#f4ead2', '#8a2f1f')];
  const tubo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const copa = new THREE.IcosahedronGeometry(1, 1);
  // Menos faces, com a luz lisa de uma bola.
  const copaDeLonge = new THREE.IcosahedronGeometry(1, 0);
  copaDeLonge.setAttribute('normal', copaDeLonge.getAttribute('position').clone());
  const pedra = new THREE.DodecahedronGeometry(1, 0);
  const folha = new THREE.ConeGeometry(0.05, 0.34, 3);
  const bandeira = new THREE.ConeGeometry(0.2, 0.46, 3);
  const cores = ['#f2b705', '#d8322a', '#f4f1e6', '#3fae9a', '#2f6fd0'];
  const tons = [COR.mataMedia, COR.mataClara, COR.folha];
  const redes: Rede[] = [];
  const gente: Torcedor[] = [];

  // Árvores: as das laterais ficam sempre; as de trás dos gols vão com a ponta.
  const arvore = (b: Bloco, i: number, x: number, z: number, longe: boolean) => {
    const r = 1.2 + ruido(i, 5, 3) * 1.5;
    b.por(tubo, COR.madeiraEscura, x, 0.8, z, { escala: [0.22, 1.6, 0.22] });
    for (const [dx, dy, dz, k] of [[0, 1.6, 0, 1], [0.6, 1.2, 0.3, 0.7], [-0.6, 1.3, -0.2, 0.72], [0, 2.4, 0, 0.66]] as const) {
      const e = r * k * 0.72;
      b.por(longe && k < 1 ? copaDeLonge : copa, tons[(i + Math.round(dy)) % 3]!, x + dx * r, 0.6 + dy * r * 0.8, z + dz * r, { escala: [e, e, e] });
    }
  };

  [-1, 1].forEach((s, n) => {
    const b = new Bloco();
    const atras = new Bloco();
    const z = (d: number) => s * (FUNDO + d);
    // Gol.
    for (const x of [-MEIO_GOL, MEIO_GOL]) b.por(tubo, '#ffffff', x, TRAVESSAO / 2, z(0), { escala: [0.11, TRAVESSAO, 0.11] });
    b.por(tubo, '#ffffff', 0, TRAVESSAO, z(0), { escala: [0.11, MEIO_GOL * 2 + 0.22, 0.11], giro: [0, 0, Math.PI / 2] });
    const r = rede(s);
    redes.push(r);
    cena.add(r.malha);
    // Cerca, degraus da arquibancada e torcida.
    for (let i = -20; i <= 20; i += 2) b.caixa(0.22, 1.15, 0.22, COR.madeira, i, 0.57, z(2.6));
    b.caixa(ARQUIBANCADA, 0.18, 0.12, COR.madeiraLuz, 0, 1, z(2.6));
    for (let fila = 0; fila < 3; fila++) {
      const alto = 0.5 + fila * 0.7;
      b.caixa(ARQUIBANCADA, alto, 1.3, madeira, 0, alto / 2, z(3.8 + fila * 1.3));
      b.caixa(ARQUIBANCADA, 0.08, 0.1, beirada, 0, alto, z(3.2 + fila * 1.3));
      for (let i = 0; i < NA_FILA; i++) {
        const k = gente.length;
        gente.push({
          x: -ARQUIBANCADA / 2 + 0.9 + i * 1.22 + (fila % 2) * 0.4 + (ruido(i, fila, 31) - 0.5) * 0.3,
          y: alto,
          z: z(3.8 + fila * 1.3),
          rumo: (s > 0 ? Math.PI : 0) + (ruido(i, fila, 32) - 0.5) * 0.5,
          // Cada torcida do seu lado, com uns misturados.
          lado: (i < NA_FILA / 2) === (ruido(i, fila, 33 + n) < 0.86) ? 'mandante' : 'visitante',
          fase: ruido(k, 1, 34) * 6.28,
          bracoLevantado: ruido(k, 2, 34) < 0.22,
          quem: k,
        });
      }
    }
    if (casa) {
      atras.caixa(7.4, LUGAR_DA_MARCA.alto, 4.4, madeira, 0, LUGAR_DA_MARCA.alto / 2, z(LUGAR_DA_MARCA.atras));
      atras.caixa(7.5, 0.16, 4.5, beirada, 0, LUGAR_DA_MARCA.alto, z(LUGAR_DA_MARCA.atras));
    }
    // Placas na frente da cerca.
    [-15, -7.6, 0, 7.6, 15].forEach((x, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.95), placas[(i + n) % 2]);
      m.position.set(x, 0.55, z(2.4));
      if (s > 0) m.rotation.y = Math.PI;
      cena.add(m);
    });
    // Varal de bandeirinhas e árvores: somem quando a câmera está atrás deste gol.
    for (const x of [-19.2, -9.6, 0, 9.6, 19.2]) if (!naMarca(x)) atras.por(tubo, '#5a3a24', x, 2.8, z(7.6), { escala: [0.1, 5.6, 0.1] });
    for (const de of [-19.2, -9.6, 0, 9.6]) {
      if (naMarca(de + 4.8)) continue;
      const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(de, 5.5, z(7.6)), new THREE.Vector3(de + 4.8, 4.5, z(7.6)), new THREE.Vector3(de + 9.6, 5.5, z(7.6)));
      atras.por(new THREE.TubeGeometry(curva, 16, 0.02, 3), '#2a1a0e', 0, 0, 0);
      for (let i = 1; i < 17; i++) {
        const p = curva.getPoint(i / 17);
        atras.por(bandeira, cores[i % 5]!, p.x, p.y - 0.24, p.z, { giro: [Math.PI, 0, 0], escala: [1, 1, 0.15] });
      }
    }
    for (let i = 0; i < 40; i++) {
      const d = ruido(i, 4, 3 + n);
      const x = (ruido(i, 2, 3 + n) - 0.5) * 66;
      if (d > 0.5 || !naMarca(x)) arvore(atras, i, x, z(9.4 + d * 11), d > 0.25);
    }
    pontas[n]!.add(atras.fechar());
    // Laterais desta metade do campo.
    for (let i = 0; i < 44; i++) {
      const d = ruido(i, 1, 5 + n);
      arvore(b, i, (i % 2 ? 1 : -1) * (17.6 * K + d * 13), s * ruido(i, 3, 5 + n) * 28 * K, d > 0.25);
    }
    for (const x of [-LARGURA / 2, LARGURA / 2]) {
      b.por(tubo, '#f4f1e6', x, 0.75, z(0), { escala: [0.04, 1.5, 0.04] });
      b.caixa(0.5, 0.32, 0.03, '#f2b705', x + 0.27, 1.34, z(0));
    }
    // Banco de reservas à esquerda e o bar à direita.
    const [bx, bz] = [-LARGURA / 2 - 2.2, s * 7 * K];
    b.caixa(0.9, 0.14, 5, '#8a5a36', bx, 0.6, bz);
    for (const dz of [-2.2, 2.2]) b.caixa(0.7, 0.55, 0.16, '#5a3a24', bx, 0.28, bz + dz);
    b.caixa(1.8, 0.12, 5.6, visualDoTorcedor(times[s < 0 ? 'mandante' : 'visitante'], 'banco').camisa, bx - 0.3, 2.6, bz);
    for (const dz of [-2.7, 2.7]) b.caixa(0.14, 2.6, 0.14, '#5a3a24', bx - 1, 1.3, bz + dz);
    const [cx, cz] = [LARGURA / 2 + 3.4, s * 8 * K + 1];
    b.caixa(2.6, 2.3, 4, s < 0 ? '#e8d9b0' : '#c96f4a', cx, 1.15, cz);
    for (const k of [-1, 1]) b.caixa(1.9, 0.14, 4.6, '#a8452f', cx + k * 0.8, 2.75, cz, [0, 0, -k * 0.42]);
    b.caixa(0.1, 1, 2.2, '#3a2517', cx - 1.32, 1.35, cz);
    for (let i = 0; i < 44; i++) {
      const [x, q, raio] = [(i % 2 ? 1 : -1) * (LARGURA / 2 + 1.2 + ruido(i, 7, 9 + n) * 2.4), s * ruido(i, 8, 9 + n) * 22 * K, 0.2 + ruido(i, 9, 9 + n) * 0.45];
      const ehPedra = i % 7 === 0;
      b.por(ehPedra ? pedra : copa, ehPedra ? '#8d8a7d' : tons[i % 3]!, x, raio * 0.5, q, { escala: [raio, raio * 0.75, raio] });
    }
    for (let i = 0; i < 130; i++) {
      const naLinha = i % 3 === 0;
      const x = naLinha ? (ruido(i, 10, 4 + n) - 0.5) * LARGURA : (i % 2 ? 1 : -1) * (LARGURA / 2 + 0.35 + ruido(i, 10, 4 + n) * 0.7);
      const q = naLinha ? z(0.5 + ruido(i, 11, 4 + n) * 1.5) : s * ruido(i, 11, 4 + n) * (FUNDO + 1);
      if (naLinha && Math.abs(x) < MEIO_GOL + 0.4) continue;
      for (const k of [-1, 0, 1]) b.por(folha, k ? COR.folha : '#5b9a3f', x + k * 0.08, 0.15, q + k * 0.03, { giro: [0, 0, -k * 0.35] });
    }
    cena.add(b.fechar());
  });
  const bichos = foraDoCampo(cena, gente);
  const partes = [gente.filter((t) => t.z < -FUNDO), gente.filter((t) => t.z > FUNDO), gente.filter((t) => Math.abs(t.z) <= FUNDO)];
  const torcida = partes.map((p) => new Torcida(cena, p, (t, i) => visualDoTorcedor(times[t.lado], `torcida-${i}`), o.natal));
  const bandeiras = montarBandeiras(
    cena,
    [-1, 1].flatMap((s) => ([[-17, 'mandante'], [-10.5, 'mandante'], [-4.5, 'mandante'], [2, 'visitante'], [8, 'visitante'], [14.5, 'visitante']] as const).map(([x, lado]) => ({ x, z: s * (FUNDO + 7.1), lado })).filter((b) => !naMarca(b.x))),
    times,
    visualDoTorcedor,
  );
  let pisca: PiscaPisca | null = null;
  if (o.natal) {
    // Fios na cerca atrás dos gols e em postes nas laterais.
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const varais: [THREE.Vector3, THREE.Vector3][] = [];
    for (const s of [-1, 1]) for (let x = -20; x < 20; x += 5) varais.push([V(x, 1.55, s * (FUNDO + 2.55)), V(x + 5, 1.55, s * (FUNDO + 2.55))]);
    const postes = new Bloco();
    for (const lado of [-1, 1]) {
      const x = lado * (LARGURA / 2 + 1.25);
      for (let k = 0; k <= 8; k++) {
        const z = -FUNDO + (k * FUNDO) / 4;
        postes.por(tubo, '#5a3a24', x, 1.15, z, { escala: [0.07, 2.3, 0.07] });
        if (k < 8) varais.push([V(x, 2.25, z), V(x, 2.25, z + FUNDO / 4)]);
      }
      // A árvore de Natal da várzea, uma de cada lado.
      const [ax, az] = [lado * (LARGURA / 2 + 4.6), -lado * 1.5];
      postes.por(tubo, COR.madeiraEscura, ax, 0.4, az, { escala: [0.25, 0.8, 0.25] });
      for (const [k, r] of [[0, 1.7], [1, 1.3], [2, 0.85]] as const) postes.por(new THREE.ConeGeometry(r, 1.7, 9), k % 2 ? '#2f7a45' : '#286b3c', ax, 1.4 + k * 1.05, az);
      postes.por(new THREE.OctahedronGeometry(0.32), '#ffd23f', ax, 4.55, az);
      for (let k = 0; k < 22; k++) {
        const [f, a] = [k / 22, k * 1.9];
        postes.por(new THREE.OctahedronGeometry(0.14), ['#ff4b3e', '#ffd23f', '#4fb8ff'][k % 3]!, ax + Math.cos(a) * (1.62 - f * 1.3), 0.95 + f * 3, az + Math.sin(a) * (1.62 - f * 1.3));
      }
    }
    cena.add(postes.fechar());
    pisca = new PiscaPisca(cena, varais);
  }
  // A Marca nas duas pontas, com a mesma malha.
  const porMarca = (marca: THREE.Group) =>
    [-1, 1].forEach((lado, n) => {
      const m = n ? marca.clone() : marca;
      m.position.set(0, LUGAR_DA_MARCA.alto, lado * (FUNDO + LUGAR_DA_MARCA.atras));
      m.rotation.y = lado > 0 ? Math.PI : 0;
      pontas[n]!.add(m);
    });
  let parar = () => {};
  if (o.estadio && casa) {
    if (o.marcaNaHora) porMarca(marcaDoEstadio(o.estadio)!);
    else parar = marcaAosPoucos(o.estadio, porMarca);
  }
  return { redes, torcida, pontas, parar, bandeiras, pisca, bichos };
}
