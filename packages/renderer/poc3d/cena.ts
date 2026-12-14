// POC: cena 3D (three.js) com o visual da Liga, lendo os mesmos EstadoQuadro do desenho 2D.
import * as THREE from 'three';
import jersey from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import pixelify from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';
import type { TimeId } from '@liga/shared';
import { cenario } from '../src/cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharTabuaDoPlacar, visualDoJogador } from '../src/desenho.js';
import { COLUNAS, COR, Pincel, ruido } from '../src/pixel.js';
import { corDoNumero, pontosDoNumero, sprite, type Pose, type Visual } from '../src/sprites.js';
import type { EstadoQuadro, JogadorNoQuadro } from '../src/timeline.js';

type TimeNaCena = { id: TimeId; nomes: string[]; numeros: (number | null)[] };
export interface Dados {
  quadros: EstadoQuadro[];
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

/** Um bloco de pixels do sprite vira cubos: a frente usa a pose de frente, o fundo a de costas. */
function parte(frente: (string | null)[][], costas: (string | null)[][], linhas: [number, number], colunas: [number, number], fundo: number, pivo: [number, number]) {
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

interface Boneco {
  raiz: THREE.Group; corpo: THREE.Group;
  perna: [THREE.Group, THREE.Group]; braco: [THREE.Group, THREE.Group];
  fase: number; desde: number; acao: string; rumo: number;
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
  const junta = (x: number, linha: number) => { const g = new THREE.Group(); g.position.set((x - 6) * U, (16 - linha) * U, 0); corpo.add(g); return g; };
  const cabeca = junta(6, 7); cabeca.add(parte(f, t, [0, 6], [0, 11], 5, [6, 7]));
  const tronco = junta(6, 7); tronco.add(parte(f, t, [7, 11], [3, 8], 3, [6, 7]));
  if (numero !== null) { const m = numeroNasCostas(numero, corDoNumero(v.camisa, v.detalhe)); m.position.set(0, -1 * U, -1.55 * U); m.rotation.y = Math.PI; tronco.add(m); }
  const perna = ([[3, 5, 4.5], [6, 8, 7.5]] as const).map(([a, b, px]) => { const g = junta(px, 12); g.add(parte(f, t, [12, 15], [a, b], 3, [px, 12])); return g; }) as [THREE.Group, THREE.Group];
  const braco = ([[0, 2, 2.5], [9, 11, 9.5]] as const).map(([a, b, px]) => { const g = junta(px, 8); g.add(parte(f, t, [7, 11], [a, b], 2, [px, 8])); return g; }) as [THREE.Group, THREE.Group];
  return { raiz, corpo, perna, braco, fase: 0, desde: 0, acao: '', rumo: 0 };
}

function animar(b: Boneco, j: JogadorNoQuadro, t: number, dt: number) {
  if (j.acao !== b.acao) { b.acao = j.acao; b.desde = t; }
  const a = t - b.desde;
  const vx = j.vel.x * L, vz = j.vel.y * C, v = Math.hypot(vx, vz);
  const parado = j.acao === 'PARADO' || j.acao === 'CHUTE' || j.acao === 'PASSE';
  const d = mundo(j.olhar).sub(mundo(j.pos));
  const alvo = !parado && v > 0.02 ? Math.atan2(vx, vz) : Math.atan2(d.x, d.z);
  b.rumo += Math.atan2(Math.sin(alvo - b.rumo), Math.cos(alvo - b.rumo)) * Math.min(1, dt * 12);
  b.corpo.rotation.set(0, b.rumo, 0, 'YXZ'); b.corpo.position.set(0, 0, 0);
  for (const i of [0, 1]) { b.perna[i]!.rotation.set(0, 0, 0); b.braco[i]!.rotation.set(0, 0, 0); }
  if (j.acao === 'CORRENDO') {
    b.fase += dt * 12;
    const s = Math.sin(b.fase);
    b.corpo.rotation.x = 0.15; b.corpo.position.y = Math.abs(Math.cos(b.fase)) * 0.14;
    for (const i of [0, 1]) { const k = i ? -s : s; b.perna[i]!.rotation.x = k * 0.9; b.braco[i]!.rotation.x = -k; }
  } else if (j.acao === 'CHUTE' || j.acao === 'PASSE') {
    const forca = j.acao === 'CHUTE' ? 1 : 0.6, p = Math.min(1, a / 0.5);
    b.perna[1]!.rotation.x = (p < 0.45 ? (p / 0.45) * 0.9 : 0.9 - ((p - 0.45) / 0.55) * 2.5) * forca;
    b.braco[0]!.rotation.z = -1.1 * forca; b.braco[1]!.rotation.z = 0.6 * forca; b.corpo.rotation.x = -0.12 * forca;
  } else if (j.acao === 'MERGULHO') {
    const p = Math.min(1, a / 0.4), lado = Math.sin(b.rumo - alvo) >= 0 ? 1 : -1;
    b.corpo.rotation.z = lado * p * 1.45; b.corpo.position.y = Math.sin(p * Math.PI) * 0.7 + p * 0.4;
    for (const i of [0, 1]) b.braco[i]!.rotation.z = (i ? 1 : -1) * 2.8;
  } else if (j.acao === 'CARRINHO') {
    b.corpo.rotation.x = -1.2; b.corpo.position.y = 0.2; b.perna[1]!.rotation.x = -0.35;
  } else if (j.acao === 'CABECEIO') {
    const p = Math.min(1, a / 0.5); b.corpo.position.y = Math.sin(p * Math.PI) * 0.9; b.corpo.rotation.x = Math.sin(p * Math.PI * 2) * 0.35;
  } else if (j.acao === 'COMEMORANDO') {
    b.corpo.position.y = Math.abs(Math.sin(a * 7)) * 0.55;
    for (const i of [0, 1]) b.braco[i]!.rotation.z = (i ? 1 : -1) * 2.7;
  }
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
        b.corpo.rotation.y = s > 0 ? Math.PI : 0; b.raiz.scale.setScalar(0.75); cena.add(b.raiz);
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
  const tela = document.createElement('canvas'); tela.width = 1080; tela.height = 1920; document.body.appendChild(tela);
  const g = tela.getContext('2d')!;
  // Metade da resolução, ampliada sem suavizar: mantém o ar de pixel art.
  const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  r.setSize(540, 960, false);
  const cena = new THREE.Scene(); cena.background = new THREE.Color(COR.mata);
  campo(cena, d.times);
  const bonecos = new Map<string, Boneco>();
  const bola = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), basico('#ffffff')); cena.add(bola);
  bola.add(new THREE.LineSegments(new THREE.EdgesGeometry(bola.geometry), new THREE.LineBasicMaterial({ color: COR.contorno })));
  const camera = new THREE.PerspectiveCamera(46, 1080 / 1920, 0.1, 200);
  const antes = d.quadros[0]!.placar.mandante + d.quadros[0]!.placar.visitante;
  const gol = d.quadros.find((q) => q.placar.mandante + q.placar.visitante > antes)!;
  const sentido = gol.bola.y < 0.5 ? -1 : 1; // para qual gol se ataca
  const foco = mundo(d.quadros[0]!.bola);
  const times = { mandante: d.times.mandante.id, visitante: d.times.visitante.id };
  let anterior = -1;
  return (i: number) => {
    const e = d.quadros[i]!, t = i / d.fps, dt = anterior === i - 1 ? 1 / d.fps : 0.3; anterior = i;
    for (const j of e.jogadores) {
      const chave = `${j.slot.lado}${j.slot.indice}${j.saindo ?? ''}`;
      let b = bonecos.get(chave);
      if (!b) {
        const tm = d.times[j.slot.lado];
        const numero = tm.numeros[j.slot.indice] ?? null;
        b = criarBoneco(visualDoJogador(tm.id, j.posicao, tm.nomes[j.slot.indice] ?? chave), numero);
        const dd = mundo(j.olhar).sub(mundo(j.pos)); b.rumo = Math.atan2(dd.x, dd.z);
        bonecos.set(chave, b); cena.add(b.raiz);
      }
      b.raiz.position.copy(mundo(j.pos));
      animar(b, j, t, 1 / d.fps);
    }
    const pb = mundo(e.bola); bola.position.set(pb.x, 0.23 + e.bolaAltura * 3.2, pb.z); bola.rotation.x = t * 9; bola.rotation.z = t * 6;
    foco.lerp(pb, Math.min(1, dt * 4));
    camera.position.set(foco.x * 0.5 + 3, 14, foco.z - sentido * 17.5);
    camera.lookAt(foco.x * 0.65, 0, foco.z + sentido * 0.5);
    r.render(cena, camera);
    g.imageSmoothingEnabled = false;
    g.drawImage(r.domElement, 0, 0, 1080, 1920);
    const pin = new Pincel(g);
    desenharTabuaDoPlacar(pin, COLUNAS / 2, 8, 1, times, e.placar, FONTE_DISPLAY);
    pin.r(COLUNAS / 2 - 14, 46, 28, 14, COR.mata); pin.texto(`${e.minuto}'`, COLUNAS / 2, 53, 10, FONTE_TEXTO, COR.amarelo, { peso: 700 });
    if (e.placar.mandante + e.placar.visitante > antes) pin.texto('GOOOL!', COLUNAS / 2, 108, 54, FONTE_DISPLAY, COR.amarelo, { contorno: COR.contorno, peso: 400 });
    return tela.toDataURL('image/jpeg', 0.92);
  };
}

export async function preparar(d: Dados) {
  for (const [familia, url, peso] of [['Jersey 10', jersey, '400'], ['Pixelify Sans', pixelify, '700']] as const) {
    const f = new FontFace(familia, `url(${url})`, { weight: peso }); document.fonts.add(await f.load());
  }
  return montar(d);
}
(window as any).preparar = preparar;
