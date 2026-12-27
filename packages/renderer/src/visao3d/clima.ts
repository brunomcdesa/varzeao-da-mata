/** O Clima da Partida (ADR-0019) e o Natal (ADR-0177) na Visão 3D: luz, chuva, poças, gorros e pisca-pisca. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Clima } from '../clima.js';
import { ruido } from '../pixel.js';
import { DEGRAUS } from './boneco.js';

export interface Luz {
  ceu: string;
  neblina: [string, number, number];
  sol: [string, number];
  ambiente: [string, string, number];
  /** Cor que multiplica o gramado, que não recebe luz. */
  chao: string;
  sombra: number;
}

export const LUZ_DO_CLIMA: Record<Clima, Luz> = {
  // Fim de tarde: sol baixo e quente, sombra comprida puxada para o azul.
  SOL: { ceu: '#ffdc9a', neblina: ['#a9a566', 42, 135], sol: ['#ffdca4', 2.7], ambiente: ['#dfe8ff', '#6d7a3c', 1.2], chao: '#fff3d2', sombra: 0.44 },
  NUBLADO: { ceu: '#c3cdca', neblina: ['#7d9490', 40, 125], sol: ['#e6ecee', 1.35], ambiente: ['#e8f0f4', '#54685a', 1.65], chao: '#f0f4f0', sombra: 0.24 },
  CHUVA: { ceu: '#7f9298', neblina: ['#566c73', 30, 105], sol: ['#c9d6e2', 1.0], ambiente: ['#cfdbe6', '#46585a', 1.6], chao: '#ccd8da', sombra: 0.12 },
  LAMA: { ceu: '#cfc6a4', neblina: ['#8d957a', 40, 125], sol: ['#f1e2c4', 1.55], ambiente: ['#f2ecdc', '#5a5a40', 1.55], chao: '#ece4d4', sombra: 0.22 },
};

/** Poças pintadas no gramado, nos mesmos lugares do 2D. `x`, `y`, `w`, `h`: o campo na textura. */
export function pintarPocas(g: CanvasRenderingContext2D, clima: Clima, [x0, y0, w, h]: readonly [number, number, number, number]): void {
  if (clima !== 'LAMA' && clima !== 'CHUVA') return;
  const lama = clima === 'LAMA';
  for (let i = 0; i < (lama ? 22 : 9); i++) {
    const x = x0 + 6 + ruido(i, 3, 41) * (w - 12);
    const perto = i % 2 === 0 ? (i % 4 === 0 ? 0.08 : 0.92) : ruido(i, 7, 43);
    const y = y0 + 6 + perto * (h - 12);
    const r = 4 + ruido(i, 5, 47) * 6;
    const mancha = (escala: number, cor: string) => {
      g.fillStyle = cor;
      g.beginPath();
      for (let k = 0; k <= 22; k++) {
        const a = (k / 22) * Math.PI * 2;
        const q = r * escala * (0.82 + 0.18 * Math.sin(a * 3 + i) + 0.1 * Math.sin(a * 5 + i * 2));
        g.lineTo(x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q * 0.72);
      }
      g.fill();
    };
    mancha(1.25, lama ? 'rgba(92,60,30,0.4)' : 'rgba(40,62,40,0.4)');
    mancha(1, lama ? '#6d4826' : '#6f8d98');
    mancha(0.72, lama ? '#7d5630' : '#86a5b0');
    // O brilho da água.
    g.fillStyle = lama ? 'rgba(220,190,150,0.35)' : 'rgba(235,246,250,0.6)';
    g.beginPath();
    g.ellipse(x - r * 0.3, y - r * 0.2, r * 0.34, r * 0.08, -0.15, 0, 7);
    g.fill();
  }
}

/** Altura da camada, velocidade da queda e do vento (unidades por s de Ao Vivo). */
const [ALTO, QUEDA, VENTO, RESPINGOS] = [18, 26, 5, 46];

/** Uma camada de pingos que se repete para cima: descer é só mover o grupo, sem refazer nada. */
export class Chuva {
  private readonly pingos: THREE.LineSegments;
  private readonly respingos: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();

  constructor(cena: THREE.Scene) {
    const pos: number[] = [];
    const inclina = VENTO / QUEDA;
    for (let i = 0; i < 420; i++) {
      const [x, y, z] = [(ruido(i, 1, 51) - 0.5) * 34, ruido(i, 2, 53) * ALTO, (ruido(i, 3, 57) - 0.5) * 40];
      const c = 0.55 + ruido(i, 4, 59) * 0.4;
      for (const k of [0, 1]) pos.push(x - k * ALTO * inclina, y + k * ALTO, z, x - k * ALTO * inclina - c * inclina, y + k * ALTO + c, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.pingos = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dcebf5', transparent: true, opacity: 0.62, depthWrite: false, fog: false }));
    this.respingos = new THREE.InstancedMesh(new THREE.RingGeometry(0.72, 1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#dcebf5', transparent: true, opacity: 0.4, depthWrite: false }), RESPINGOS);
    this.pingos.frustumCulled = this.respingos.frustumCulled = false;
    cena.add(this.pingos, this.respingos);
  }

  /** `s` em s de Ao Vivo; `alvo`, para onde a câmera olha. */
  mover(s: number, alvo: readonly [number, number, number]): void {
    const f = (s * QUEDA) % ALTO;
    this.pingos.position.set(Math.round(alvo[0]) + (f * VENTO) / QUEDA, -f, Math.round(alvo[2]) + 6);
    for (let i = 0; i < RESPINGOS; i++) {
      const vida = s * 2.4 + ruido(i, 6, 61);
      const [vez, idade] = [Math.floor(vida), vida % 1];
      this.o.position.set(alvo[0] + (ruido(i, vez, 63) - 0.5) * 24, 0.045, alvo[2] + (ruido(i, vez, 67) - 0.5) * 30);
      this.o.scale.setScalar(0.03 + idade * 0.19 * (1 - idade * 0.3));
      this.o.updateMatrix();
      this.respingos.setMatrixAt(i, this.o.matrix);
    }
    this.respingos.instanceMatrix.needsUpdate = true;
  }
}

const pintada = (g: THREE.BufferGeometry, cor: string): THREE.BufferGeometry => {
  const s = g.index ? g.toNonIndexed() : g;
  s.deleteAttribute('uv');
  const c = new THREE.Color(cor);
  s.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: s.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat(), 3));
  return s;
};

/** Gorro do torcedor, a partir do pé dele: pano vermelho, barra branca e o pompom caído. */
export const gorroDaTorcida = (): { geo: THREE.BufferGeometry; mat: THREE.Material } => ({
  geo: mergeGeometries([
    pintada(new THREE.ConeGeometry(0.33, 0.5, 7, 1, true).rotateZ(-0.22).translate(0.04, 1.76, -0.03), '#d8322a'),
    pintada(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 8, 1, true).translate(0, 1.5, -0.02), '#f2f2ee'),
    pintada(new THREE.OctahedronGeometry(0.1).translate(0.12, 2.01, -0.03), '#f2f2ee'),
  ])!,
  mat: new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: DEGRAUS }),
});

const LUZES = ['#ff4b3e', '#ffd23f', '#4be36b', '#4fb8ff'].map((c) => new THREE.Color(c));

/** Pisca-pisca: lâmpadas penduradas num fio; duas em cada três acesas, trocando como no 2D. */
export class PiscaPisca {
  private readonly lampadas: THREE.InstancedMesh;
  private vez = -1;
  private readonly cor = new THREE.Color();

  constructor(cena: THREE.Object3D, varais: readonly (readonly [THREE.Vector3, THREE.Vector3])[]) {
    const fios: number[] = [];
    const onde: THREE.Vector3[] = [];
    for (const [a, b] of varais) {
      const n = Math.max(4, Math.round(a.distanceTo(b) / 0.62));
      const p = (k: number) => a.clone().lerp(b, k / n).setY(a.y + (b.y - a.y) * (k / n) - Math.sin((k / n) * Math.PI) * 0.45);
      for (let k = 0; k < n; k++) {
        fios.push(...p(k).toArray(), ...p(k + 1).toArray());
        if (k) onde.push(p(k).add(new THREE.Vector3(0, -0.12, 0)));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(fios, 3));
    this.lampadas = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ fog: false }), onde.length);
    const m = new THREE.Matrix4();
    onde.forEach((p, i) => this.lampadas.setMatrixAt(i, m.makeTranslation(p)));
    this.lampadas.frustumCulled = false;
    cena.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#17351f' })), this.lampadas);
    this.piscar(0);
  }

  /** `t` em s de jogo. */
  piscar(t: number): void {
    const vez = Math.floor(t / 14);
    if (vez === this.vez) return;
    this.vez = vez;
    for (let i = 0; i < this.lampadas.count; i++) this.lampadas.setColorAt(i, this.cor.copy(LUZES[i % 4]!).multiplyScalar((vez + i) % 3 ? 1 : 0.28));
    this.lampadas.instanceColor!.needsUpdate = true;
  }
}
