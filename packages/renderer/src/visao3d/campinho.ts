/** O que fica em volta do campo na Visão 3D: céu, mata ao longe, mato alto, alambrado, barraca, Kombi, gente em pé e cachorro. */
import * as THREE from 'three';
import type { Clima } from '../clima.js';
import { COR, ruido } from '../pixel.js';
import { Bloco } from './bloco.js';
import { DEGRAUS } from './boneco.js';
import type { Torcedor } from './estadio.js';
import { FUNDO, LARGURA } from './medidas.js';

const pintar = (w: number, h: number, faz: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  faz(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Do alto do céu ao horizonte, e a cor das nuvens. */
const CEU: Record<Clima, readonly [string, string, string, string]> = {
  SOL: ['#4f8fb8', '#f0b878', '#ffdc9a', 'rgba(255,236,200,0.85)'],
  NUBLADO: ['#7d95a3', '#a9b9bd', '#c3cdca', 'rgba(228,234,234,0.7)'],
  CHUVA: ['#4c626e', '#6b808a', '#7f9298', 'rgba(60,78,88,0.55)'],
  LAMA: ['#7f8f8d', '#b3b299', '#cfc6a4', 'rgba(236,228,204,0.6)'],
};

/** Céu pintado por dentro de uma bola: degradê, nuvens em camadas e, no sol, a claridade do fim de tarde. */
export function ceu(clima: Clima): THREE.Mesh {
  const [alto, baixo, horizonte, nuvem] = CEU[clima];
  const t = pintar(1024, 256, (g) => {
    const d = g.createLinearGradient(0, 0, 0, 256);
    d.addColorStop(0, alto);
    d.addColorStop(0.6, alto);
    d.addColorStop(0.86, baixo);
    d.addColorStop(1, horizonte);
    g.fillStyle = d;
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = nuvem;
    for (let i = 0; i < 26; i++) {
      const [x, y, w] = [ruido(i, 1, 101) * 1024, 150 + ruido(i, 2, 101) * 82, 24 + ruido(i, 3, 101) * 50];
      // A nuvem que passa da beira continua do outro lado: a emenda não aparece.
      for (const dx of [-1024, 0, 1024]) for (let k = 0; k < 6; k++) {
        const r = (0.55 + 0.45 * ruido(i, k + 4, 101)) * w * 0.2;
        g.beginPath();
        g.ellipse(x + dx + (k - 2.5) * w * 0.26, y - r * 0.4 * Math.sin((k / 5) * Math.PI), r * 1.7, r * 0.7, 0, 0, 7);
        g.fill();
      }
    }
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(112, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.53), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -2;
  m.frustumCulled = false;
  return m;
}

/** A linha da mata no horizonte, em duas camadas: a de trás mais clara, sumindo no ar. */
export function matoAoLonge(clima: Clima): THREE.Mesh {
  const tons = { SOL: ['#8f9f62', '#44703f'], NUBLADO: ['#7c9489', '#3d5f4b'], CHUVA: ['#5f7779', '#33504a'], LAMA: ['#8b9678', '#4a6445'] }[clima] as [string, string];
  const t = pintar(1024, 128, (g) => {
    tons.forEach((cor, camada) => {
      g.fillStyle = cor;
      for (let i = 0; i < 150; i++) {
        const x = (i / 150) * 1024;
        const r = 9 + ruido(i, camada, 111) * 11;
        const y = (camada ? 86 : 58) - 14 * Math.sin((x / 1024) * Math.PI * (camada ? 6 : 4)) - ruido(i, camada + 4, 111) * 8;
        for (const dx of [-1024, 0, 1024]) {
          g.beginPath();
          g.ellipse(x + dx, y, r, r * 0.85, 0, 0, 7);
          g.fill();
        }
        g.fillRect(x, y, 8, 128);
      }
    });
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(84, 84, 19, 40, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, transparent: true, alphaTest: 0.05 }));
  m.position.y = 7.6;
  m.renderOrder = -1;
  return m;
}

/** A grama vista de perto: folhinhas claras e escuras que se repetem por cima do desenho do campo. */
export function gramaDePerto(): THREE.CanvasTexture {
  const t = pintar(256, 256, (g) => {
    g.fillStyle = '#c4c4c4';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2300; i++) {
      const [x, y, h] = [ruido(i, 1, 121) * 256, ruido(i, 2, 121) * 256, 5 + ruido(i, 3, 121) * 9];
      const tom = Math.round(110 + ruido(i, 4, 121) * 145);
      g.strokeStyle = `rgba(${tom},${tom},${tom},0.6)`;
      g.lineWidth = 1.3;
      for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]] as const) {
        g.beginPath();
        g.moveTo(x + dx, y + dy);
        g.lineTo(x + dx + (ruido(i, 5, 121) - 0.5) * 6, y + dy - h);
        g.stroke();
      }
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(11, 20);
  t.anisotropy = 4;
  return t;
}

/** Tufos: mato alto em volta do campo e uns fiapos baixos dentro dele. Uma malha em instâncias, três folhas cada. */
export function tufos(): THREE.InstancedMesh {
  const p: number[] = [];
  for (const [a, x, h] of [[0.2, 0, 1], [2.2, -0.09, 0.75], [4.1, 0.1, 0.8]] as const) {
    const [c, s] = [Math.cos(a) * 0.05, Math.sin(a) * 0.05];
    p.push(x - c, 0, -s, x + c, 0, s, x + Math.sin(a) * 0.16, h, Math.cos(a) * 0.16);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const [FORA, DENTRO] = [900, 520];
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), FORA + DENTRO);
  const o = new THREE.Object3D();
  const cor = new THREE.Color();
  for (let i = 0; i < FORA + DENTRO; i++) {
    const [a, b, c, d] = [1, 2, 3, 4].map((k) => ruido(i, k, 131)) as [number, number, number, number];
    const dentro = i >= FORA;
    if (dentro) o.position.set((a - 0.5) * LARGURA * 0.97, 0, (b - 0.5) * FUNDO * 1.96);
    else if (i % 4) o.position.set((i % 8 < 4 ? 1 : -1) * (LARGURA / 2 + 0.5 + a * a * 6), 0, (b - 0.5) * (FUNDO * 2 + 4));
    else o.position.set((a - 0.5) * (LARGURA + 6), 0, (i % 8 ? 1 : -1) * (FUNDO + 2.05 + b * 0.35));
    const alto = dentro ? 0.07 + c * 0.09 : 0.2 + c * 0.34;
    o.rotation.y = d * 6.28;
    o.scale.set(dentro ? 0.55 : 0.9 + c * 0.7, alto, dentro ? 0.55 : 1);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, cor.set([COR.folha, '#5b9a3f', '#7fae48', '#6a9a3a', '#b0a850'][Math.floor(d * 4.6)]!));
  }
  m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  return m;
}

/** O alambrado das laterais: postes e a tela de arame, vazada. */
const ALAMBRADO = LARGURA / 2 + 4.9;

/** Um cachorro: corpo numa malha só, as quatro patas e o rabo à parte. */
export class Bicho {
  readonly raiz = new THREE.Group();
  private readonly soltas: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();

  constructor(cena: THREE.Object3D, cor: string, peito: string, private readonly anda: { x: number; de: number; ate: number; volta: number } | null, lugar: [number, number, number] = [0, 0, 0]) {
    const b = new Bloco();
    const c = new THREE.CapsuleGeometry(1, 1.9, 3, 9);
    const e = new THREE.SphereGeometry(1, 9, 7);
    const orelha = new THREE.ConeGeometry(1, 2, 4);
    const sentado = !anda;
    const [y, cai] = sentado ? [0.4, 0.75] : [0.52, 0];
    b.por(c, cor, 0, y, 0, { giro: [Math.PI / 2 - cai, 0, 0], escala: [0.15, 0.17, 0.16] });
    b.por(e, peito, 0, y + (sentado ? 0.02 : -0.03), 0.2, { escala: [0.12, 0.14, 0.13] });
    const [cy, cz] = [y + (sentado ? 0.42 : 0.25), sentado ? 0.26 : 0.42];
    b.por(e, cor, 0, cy, cz, { escala: [0.145, 0.14, 0.15] });
    b.por(e, peito, 0, cy - 0.045, cz + 0.15, { escala: [0.075, 0.065, 0.11] });
    b.por(e, '#1a120c', 0, cy - 0.02, cz + 0.25, { escala: [0.032, 0.026, 0.025] });
    for (const x of [-1, 1]) {
      b.por(orelha, cor, x * 0.1, cy + 0.12, cz - 0.02, { escala: [0.055, 0.075, 0.03], giro: [0.25, 0, -x * 0.5] });
      b.por(e, '#1a120c', x * 0.06, cy + 0.03, cz + 0.125, { escala: [0.02, 0.025, 0.02] });
      if (sentado) b.por(e, cor, x * 0.12, 0.15, -0.14, { escala: [0.08, 0.13, 0.16] });
    }
    this.soltas = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.042, 0.34, 2, 6).translate(0, -0.19, 0), new THREE.MeshToonMaterial({ color: cor, gradientMap: DEGRAUS }), 5);
    this.soltas.frustumCulled = false;
    this.raiz.add(b.fechar(), this.soltas);
    this.raiz.position.set(...lugar);
    this.raiz.rotation.y = -Math.sign(lugar[0]) * Math.PI * 0.42;
    cena.add(this.raiz);
    this.mover(0);
  }

  /** `s` em s de Ao Vivo: vai e volta pela beira do campo, para, senta de novo no trote. */
  mover(s: number): void {
    const { o } = this;
    let trote = 0;
    if (this.anda) {
      const { x, de, ate, volta } = this.anda;
      // Vai, espera, volta, espera.
      const f = (s / volta) % 1;
      const anda = (q: number) => limita((q - 0.08) / 0.34);
      const k = f < 0.5 ? anda(f) : 1 - anda(f - 0.5);
      const z = de + (ate - de) * (k * k * (3 - 2 * k));
      trote = k > 0 && k < 1 ? 1 : 0;
      this.raiz.position.set(x + Math.sin(z * 0.7) * 0.3, trote * Math.abs(Math.sin(s * 11)) * 0.05, z);
      const vai = f < 0.5 ? (ate > de ? 0 : Math.PI) : ate > de ? Math.PI : 0;
      // Parado, olha o jogo.
      const olha = -Math.sign(x) * Math.PI * 0.5;
      const peso = Math.min(1, Math.min(k, 1 - k) * 14);
      const falta = Math.atan2(Math.sin(vai - olha), Math.cos(vai - olha));
      this.raiz.rotation.y = olha + falta * peso;
    }
    const sentado = !this.anda;
    for (let i = 0; i < 4; i++) {
      const frente = i < 2;
      o.position.set((i % 2 ? 1 : -1) * 0.085, sentado ? (frente ? 0.4 : 0.1) : 0.42, frente ? 0.2 : sentado ? -0.02 : -0.24);
      o.rotation.set(sentado ? (frente ? 0 : -1.45) : Math.sin(s * 11 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.75 * trote, 0, 0);
      o.scale.set(1, sentado && !frente ? 0.6 : 1, 1);
      o.updateMatrix();
      this.soltas.setMatrixAt(i, o.matrix);
    }
    o.position.set(0, sentado ? 0.16 : 0.6, sentado ? -0.26 : -0.32);
    o.rotation.set(sentado ? 1.5 : 2.5, 0, Math.sin(s * 13) * 0.55, 'ZXY');
    o.scale.set(0.75, 0.85, 0.75);
    o.updateMatrix();
    o.rotation.order = 'XYZ';
    this.soltas.setMatrixAt(4, o.matrix);
    this.soltas.instanceMatrix.needsUpdate = true;
  }
}
const limita = (x: number) => Math.min(1, Math.max(0, x));

/** Monta o que é da várzea em volta do campo e põe gente em pé no alambrado (entra em `gente`). */
export function foraDoCampo(cena: THREE.Object3D, gente: Torcedor[]): Bicho[] {
  const b = new Bloco();
  const tubo = new THREE.CylinderGeometry(1, 1, 1, 8);
  // Alambrado: a tela é um plano vazado de cada lado; a madeira do poste entra no bloco.
  const arame = pintar(64, 64, (g) => {
    g.strokeStyle = '#d5dbd2';
    g.lineWidth = 5;
    g.beginPath();
    for (const [x0, y0, x1, y1] of [[0, 0, 64, 64], [64, 0, 0, 64]] as const) {
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
    }
    g.stroke();
  });
  arame.wrapS = arame.wrapT = THREE.RepeatWrapping;
  const comprido = FUNDO * 2 + 4;
  arame.repeat.set(comprido / 0.55, 1.5 / 0.55);
  const tela = new THREE.MeshBasicMaterial({ map: arame, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  for (const lado of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(comprido, 1.5), tela);
    m.position.set(lado * ALAMBRADO, 0.8, 0);
    m.rotation.y = Math.PI / 2;
    cena.add(m);
    for (let z = -FUNDO - 2; z <= FUNDO + 2; z += 4) b.por(tubo, '#8d9a92', lado * ALAMBRADO, 0.85, z, { escala: [0.055, 1.7, 0.055] });
    b.por(tubo, '#8d9a92', lado * ALAMBRADO, 1.58, 0, { escala: [0.04, comprido, 0.04], giro: [Math.PI / 2, 0, 0] });
    // Em pé, atrás da tela, em rodinhas.
    for (let i = 0; i < 26; i++) {
      const roda = Math.floor(i / 3);
      const quem = gente.length;
      const z = -FUNDO + 3 + roda * 6.6 + (i % 3) * 0.85 + ruido(i, 1, 141 + lado) * 0.5;
      if (Math.abs(Math.abs(z) - 12.5) < 3.4 || Math.abs(z) > FUNDO - 0.5) continue;
      gente.push({ x: lado * (ALAMBRADO + 0.6 + ruido(i, 2, 141 + lado) * 0.5), y: 0.05, z, rumo: -lado * (Math.PI / 2 + (ruido(i, 3, 141) - 0.5) * 0.7), lado: z < 0 ? 'mandante' : 'visitante', fase: ruido(i, 4, 141 + lado) * 6.28, bracoLevantado: i % 9 === 4, quem });
    }
  }
  // Barraca de pastel, à esquerda: balcão, lona listrada e os engradados do lado.
  {
    const [x, z] = [-ALAMBRADO - 2.4, 0.5];
    for (const dx of [-1.1, 1.1]) for (const dz of [-1.7, 1.7]) b.por(tubo, '#c9ccc2', x + dx, 1.2, z + dz, { escala: [0.05, 2.4, 0.05] });
    b.caixa(0.7, 0.95, 3.4, '#e9e2cf', x + 1, 0.48, z);
    b.caixa(0.85, 0.07, 3.6, '#a8452f', x + 1, 0.98, z);
    for (let k = 0; k < 8; k++) for (const l of [-1, 1]) b.caixa(1.55, 0.05, 0.5, k % 2 ? '#f4f1e6' : '#d8322a', x + l * 0.68, 2.72, z - 1.75 + k * 0.5, [0, 0, -l * 0.5]);
    for (const dz of [-0.9, 0, 0.9]) b.caixa(0.4, 0.16, 0.55, '#f0c26a', x + 1, 1.1, z + dz);
    b.caixa(0.8, 0.5, 0.6, '#2f6fd0', x + 0.6, 0.25, z + 2.7);
    b.caixa(0.8, 0.12, 0.6, '#f4f1e6', x + 0.6, 0.55, z + 2.7);
    for (const [dx, dz, y] of [[0.4, -2.6, 0.2], [0.4, -2.6, 0.62], [0.5, -3.2, 0.2]] as const) b.caixa(0.6, 0.38, 0.5, '#d8a02a', x + dx, y, z + dz, [0, dz, 0]);
  }
  // Kombi estacionada na lateral direita.
  {
    const [x, z] = [ALAMBRADO + 2.9, -1.5];
    b.caixa(1.75, 0.8, 4.1, '#3a7fa8', x, 0.86, z);
    b.caixa(1.68, 0.8, 4.0, '#f1ead6', x, 1.62, z);
    b.caixa(1.55, 0.1, 3.8, '#f7f3e6', x, 2.05, z);
    b.caixa(1.78, 0.08, 4.14, '#f4f1e6', x, 1.24, z);
    for (const dz of [-1.35, -0.45, 0.45, 1.35]) b.caixa(1.72, 0.46, 0.72, '#26343a', x, 1.63, z + dz);
    for (const l of [-1, 1]) {
      b.caixa(1.4, 0.48, 0.05, '#26343a', x, 1.63, z + l * 2.0);
      for (const dz of [-1.3, 1.3]) {
        b.por(tubo, '#1c1a19', x + l * 0.82, 0.36, z + dz, { escala: [0.36, 0.24, 0.36], giro: [0, 0, Math.PI / 2] });
        b.por(tubo, '#c9ccc2', x + l * 0.95, 0.36, z + dz, { escala: [0.16, 0.03, 0.16], giro: [0, 0, Math.PI / 2] });
      }
      b.por(new THREE.SphereGeometry(0.15, 8, 6), '#fff3c4', x + l * 0.55, 0.98, z + 2.06, { escala: [1, 1, 0.4] });
    }
  }
  // Bola murcha, galões e a caixa de som.
  for (const [x, z, cor] of [[-LARGURA / 2 - 3.4, -14, '#2f6fd0'], [-LARGURA / 2 - 3.1, -13.5, '#f4f1e6'], [LARGURA / 2 + 2.2, 4, '#d8322a']] as const) b.por(tubo, cor, x, 0.26, z, { escala: [0.2, 0.52, 0.2] });
  b.caixa(0.6, 1.1, 0.5, '#1f1f22', LARGURA / 2 + 3.2, 0.55, 5.4);
  for (const y of [0.35, 0.8]) b.por(tubo, '#55585c', LARGURA / 2 + 2.88, y, 5.4, { escala: [0.17, 0.04, 0.17], giro: [0, 0, Math.PI / 2] });
  cena.add(b.fechar());
  // O caramelo anda pela beira; o preto fica sentado perto da barraca.
  return [
    new Bicho(cena, '#c98a4b', '#ecd2a6', { x: LARGURA / 2 + 1.7, de: -20, ate: 16, volta: 34 }),
    new Bicho(cena, '#2b2523', '#8a7f78', null, [-LARGURA / 2 - 3.6, 0, 4.6]),
  ];
}
