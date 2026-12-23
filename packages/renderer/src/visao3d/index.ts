/**
 * Visão 3D da Partida (Ao Vivo e Replay do site). Lê a mesma Timeline do 2D: só muda o desenho deste
 * aparelho. É um arquivo à parte (`visao3d.js`), baixado só por quem escolhe 3D; por isso recebe
 * pronto o que depende do site (as cores de cada boneco) em vez de buscar.
 */
import * as THREE from 'three';
import type { TimeId } from '@liga/shared';
import type { Lado, SlotRef } from '@liga/sim';
import { COR, ruido } from '../pixel.js';
import type { Visual } from '../sprites.js';
import type { EstadoQuadro, JogadorNoQuadro, Ponto, Timeline } from '../timeline.js';
import { Boneco, DEGRAUS } from './boneco.js';
import { cameraEm, noPalco, palcoDoGol, type PalcoDoGol } from './camera.js';
import { Aderecos, pecasDaComemoracao } from './aderecos.js';
import { comemorarOGol } from './comemoracoes.js';
import { montarEstadio, type Estadio } from './estadio.js';
import { BRACO_LEVANTADO, Gestos, comemorar, correr, naMarcacao, olhaABola, parado, passada, poseDoGesto, type Pose } from './gestos.js';
import { COMPRIMENTO, FUNDO, LARGURA, MEIO_GOL, alturaDaBola, emJogo, emVivo, limitar, mundoX, mundoZ, suave, velocidade } from './medidas.js';
import type { Qualidade } from './ritmo.js';

export type { Qualidade } from './ritmo.js';

export interface OpcoesDaVisao3D {
  timeline: Timeline;
  times: Record<Lado, TimeId>;
  /** As cores e os itens de um Jogador da Partida, como no 2D. */
  visualDoJogador: (j: JogadorNoQuadro, e: EstadoQuadro) => Visual;
  visualDoJuiz: (e: EstadoQuadro) => Visual;
  visualDoTorcedor: (time: TimeId, nome: string) => Visual;
}

/** Onde um ponto do campo cai na tela: x e y de 0 a 1, e o tamanho relativo (1 no meio da cena). */
export interface NaTela {
  x: number;
  y: number;
  escala: number;
  visivel: boolean;
}

const POEIRAS = 40;
const CONFETES = 220;
/** Distância da câmera até onde o boneco tem contorno. */
const CONTORNO_ATE = 38;
/** Distância (do pé à câmera) em que um boneco taparia a cena. */
const PERTO_DEMAIS = 6;
const PERTO_NA_COMEMORACAO = 10;
/** Distância mínima entre dois bonecos. */
const CORPO = 1.15;
const MAX_BONECOS = 26;
/** Distância da câmera em que o nome fica no tamanho de sempre. */
const DISTANCIA_DE_REFERENCIA = 24;

export class Visao3D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly cena = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(46, 9 / 16, 1, 125);
  private readonly sol = new THREE.DirectionalLight('#ffe3ad', 2.1);
  private readonly estadio: Estadio;
  private readonly gestos: Gestos;
  private readonly bonecos = new Map<string, Boneco>();
  private juiz: Boneco | null = null;
  private readonly cartao = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.05), new THREE.MeshBasicMaterial());
  private readonly bola: THREE.Mesh;
  private readonly rastro: THREE.Mesh;
  private readonly sombras: THREE.InstancedMesh;
  private readonly poeira: THREE.InstancedMesh;
  private readonly confete: THREE.InstancedMesh;
  private readonly aderecos: Aderecos;
  private readonly cor = new THREE.Color();
  private readonly estalo: THREE.Mesh;
  private readonly marca: THREE.Mesh;
  private readonly chaoDaSombra: THREE.Mesh;
  private readonly o = new THREE.Object3D();
  private readonly v = new THREE.Vector3();
  private readonly giroDaBola = new THREE.Quaternion();
  private readonly bolaAntes = new THREE.Vector3();
  private antes: number | null = null;
  private quadroN = 0;
  private qualidade: Qualidade = 'ALTA';
  private largura = 0;
  /** Quanto a bola está indo à frente do pé (0 a 1). */
  private solta = 0;

  constructor(readonly canvas: HTMLCanvasElement, private readonly op: OpcoesDaVisao3D) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const { cena, renderer } = this;
    cena.background = new THREE.Color(COR.mataMedia);
    cena.fog = new THREE.Fog('#2b4c33', 44, 98);
    cena.add(new THREE.HemisphereLight('#fff6e0', '#4c6a3c', 1.45), this.sol, this.sol.target);
    this.sol.castShadow = true;
    Object.assign(this.sol.shadow.camera, { left: -15, right: 15, top: 18, bottom: -18, near: 1, far: 70 });
    this.sol.shadow.bias = -0.002;
    // Luz fria de trás: separa o boneco do gramado.
    const contra = new THREE.DirectionalLight('#bfe4ff', 0.9);
    contra.position.set(-10, 9, -20);
    cena.add(contra);
    renderer.shadowMap.type = THREE.PCFShadowMap;

    this.estadio = montarEstadio(cena, op.times, op.visualDoTorcedor);
    this.gestos = new Gestos(op.timeline);
    this.chaoDaSombra = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA + 6, COMPRIMENTO + 8), new THREE.ShadowMaterial({ opacity: 0.3 }));
    this.chaoDaSombra.rotation.x = -Math.PI / 2;
    this.chaoDaSombra.position.y = 0.02;
    this.chaoDaSombra.receiveShadow = true;
    cena.add(this.chaoDaSombra);

    this.bola = this.montarBola();
    this.rastro = this.montarRastro();
    const plano = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
    const instancias = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const i = new THREE.InstancedMesh(g, m, n);
      i.frustumCulled = false;
      cena.add(i);
      return i;
    };
    this.sombras = instancias(plano(new THREE.CircleGeometry(0.46, 18)), new THREE.MeshBasicMaterial({ color: '#0c1c08', transparent: true, opacity: 0.3, depthWrite: false }), MAX_BONECOS + 1);
    this.poeira = instancias(new THREE.IcosahedronGeometry(0.15, 1), new THREE.MeshBasicMaterial({ color: '#cfa27a', transparent: true, opacity: 0.55, depthWrite: false }), POEIRAS);
    this.confete = instancias(new THREE.PlaneGeometry(0.16, 0.26), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETES);
    this.confete.visible = false;
    this.aderecos = new Aderecos(cena);
    this.estalo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.5, 10, 1), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.marca = new THREE.Mesh(plano(new THREE.RingGeometry(0.62, 0.8, 28)), new THREE.MeshBasicMaterial({ color: COR.amarelo }));
    this.marca.position.y = 0.04;
    cena.add(this.estalo, this.marca);
    this.cartao.position.set(0, -0.46, 0);
    this.usarQualidade('ALTA');
  }

  private montarBola(): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const p = c.getContext('2d')!;
    p.fillStyle = '#ffffff';
    p.fillRect(0, 0, 512, 256);
    p.fillStyle = '#1b1b1b';
    for (const [x, y] of [[0, 128], [128, 62], [128, 194], [256, 128], [384, 62], [384, 194], [512, 128], [256, 8], [256, 248]] as const) {
      p.beginPath();
      for (let k = 0; k < 5; k++) p.lineTo(x + Math.cos(k * 1.2566) * 34, y + Math.sin(k * 1.2566) * 34);
      p.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.SphereGeometry(0.28, 18, 12);
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: t, gradientMap: DEGRAUS }));
    m.castShadow = true;
    const borda = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#17100a', side: THREE.BackSide }));
    borda.scale.setScalar(1.12);
    m.add(borda);
    this.cena.add(m);
    return m;
  }

  /** Rastro da bola: uma fita virada para a câmera, que some no rabo. */
  private montarRastro(): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RASTRO * 2 * 3), 3));
    const cores = new Float32Array(RASTRO * 2 * 4);
    const indices: number[] = [];
    for (let k = 0; k < RASTRO; k++) {
      const a = (1 - k / (RASTRO - 1)) ** 1.5 * 0.7;
      cores.set([1, 1, 1, a, 1, 1, 1, a], k * 8);
      if (k) indices.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cores, 4));
    g.setIndex(indices);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    this.cena.add(m);
    return m;
  }

  /** ALTA: sombra de verdade e contorno. MEDIA: só a sombra redonda. BAIXA: sem contorno e menos pixels. */
  usarQualidade(q: Qualidade): void {
    this.qualidade = q;
    const alta = q === 'ALTA';
    this.renderer.shadowMap.enabled = alta;
    this.sol.castShadow = alta;
    this.sol.shadow.mapSize.setScalar(1024);
    this.chaoDaSombra.visible = alta;
    (this.sombras.material as THREE.MeshBasicMaterial).opacity = alta ? 0.2 : 0.34;
    for (const b of [...this.bonecos.values(), ...(this.juiz ? [this.juiz] : [])]) b.comContorno(q !== 'BAIXA');
    this.ajustar(this.largura);
  }

  /** Largura do campo na tela (px de CSS); a altura segue 9:16. */
  ajustar(largura: number): void {
    if (!largura) return;
    this.largura = largura;
    const teto = this.qualidade === 'ALTA' ? 2 : this.qualidade === 'MEDIA' ? 1.35 : 1;
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, teto));
    this.renderer.setSize(largura, Math.round((largura * 16) / 9), false);
  }

  desenhar(e: EstadoQuadro, t: number, o: { seguido?: SlotRef | null; semMovimento?: boolean } = {}): void {
    const { timeline: tl } = this.op;
    this.quadroN++;
    // Pulo na barra (ou começo): tudo vai direto para o lugar, sem deslizar.
    const passo = this.antes === null ? Infinity : t - this.antes;
    const pulou = passo < 0 || passo > emJogo(1.5);
    const dt = pulou ? 0 : emVivo(passo);
    this.antes = t;
    const s = emVivo(t);

    const golHa = this.haGol(t);
    const gestos = this.gestos.em(t);
    // Quem passa colado na câmera some (boneco, sombra e nome), para não tapar a cena.
    const cam = cameraEm(tl, t, o);
    const perto = golHa?.palco && noPalco(golHa.palco, golHa.s) > 0.3 ? PERTO_NA_COMEMORACAO : PERTO_DEMAIS;
    const tapa = (p: THREE.Vector3) => Math.hypot(p.x - cam.pos[0], p.y - cam.pos[1], p.z - cam.pos[2]) < perto;
    let sombra = 0;
    const porSombra = (x: number, z: number, alto: number, tamanho = 1) => {
      if (sombra > MAX_BONECOS) return;
      this.o.position.set(x, 0.03 + sombra * 0.0004, z);
      this.o.rotation.set(0, 0, 0);
      this.o.scale.setScalar(tamanho * (1 - 0.45 * limitar(alto / 2.5)));
      this.o.updateMatrix();
      this.sombras.setMatrixAt(sombra++, this.o.matrix);
    };

    // Jogadores.
    let po = 0;
    let toque = Infinity;
    const lugares = this.separar(e, gestos, golHa);
    // Quem leva a bola no pé, para quem marca encostar baixo e para a bola ir de toque em toque.
    const perto2 = (j: JogadorNoQuadro) => Math.hypot(mundoX(j.pos) - mundoX(e.bola), mundoZ(j.pos) - mundoZ(e.bola));
    let dono: JogadorNoQuadro | null = null;
    if (e.bolaAltura < 0.02 && !golHa) for (const j of e.jogadores) if (!j.saindo && perto2(j) < Math.min(0.9, dono ? perto2(dono) : 9)) dono = j;
    for (const [n, j] of e.jogadores.entries()) {
      const lugar = `${j.slot.lado}${j.slot.indice}`;
      const b = this.bonecoDe(j, e);
      const novo = b.visto !== this.quadroN - 1;
      b.visto = this.quadroN;
      b.raiz.visible = true;
      b.raiz.position.set(lugares[n * 2]!, 0, lugares[n * 2 + 1]!);
      const bruto = j.saindo ? undefined : gestos.get(lugar);
      this.animar(b, j, e, t, dt, pulou || novo, bruto, golHa, dono && dono.slot.lado !== j.slot.lado && j.posicao !== 'GOL' ? 1 - suave((perto2(j) - 1.6) / 2.2) : 0);
      const cx = b.raiz.position.x + b.atual.dx * Math.cos(b.rumo) + b.atual.dz * Math.sin(b.rumo);
      const cz = b.raiz.position.z - b.atual.dx * Math.sin(b.rumo) + b.atual.dz * Math.cos(b.rumo);
      if (tapa(b.raiz.position)) b.raiz.visible = false;
      // De longe o contorno não aparece, e é metade do peso do boneco.
      b.comContorno(this.qualidade !== 'BAIXA' && Math.hypot(b.raiz.position.x - cam.pos[0], cam.pos[1], b.raiz.position.z - cam.pos[2]) < CONTORNO_ATE);
      if (b.raiz.visible) porSombra(cx, cz, b.atual.y, Math.abs(b.atual.rx) + Math.abs(b.atual.rz) > 0.9 ? 1.5 : 1);
      if (bruto) {
        const tau = emVivo(t - bruto.contato);
        if (bruto.tipo === 'CHUTE' || bruto.tipo === 'CABECEIO') toque = tau >= 0 ? Math.min(toque, tau) : toque;
        // Poeira na queda, no carrinho e quando o goleiro cai.
        const dep = tau - (bruto.tipo === 'CARRINHO' ? 0 : 0.25);
        if ((bruto.tipo === 'CARRINHO' || bruto.tipo === 'QUEDA' || bruto.tipo === 'DEFESA') && dep > 0 && dep < 0.6) {
          for (let k = 0; k < 8 && po < POEIRAS; k++) {
            const a = k * 2.4;
            this.o.position.set(cx + Math.cos(a) * dep * 2.2, 0.12 + Math.sin((dep / 0.6) * Math.PI) * (0.25 + (k % 3) * 0.18), cz + Math.sin(a) * dep * 2.2);
            this.o.scale.setScalar(Math.max(0.01, 1.5 - dep * 2.4));
            this.o.updateMatrix();
            this.poeira.setMatrixAt(po++, this.o.matrix);
          }
        }
      }
    }
    for (const b of this.bonecos.values()) if (b.visto !== this.quadroN) b.raiz.visible = false;
    this.poeira.count = po;
    this.poeira.instanceMatrix.needsUpdate = true;
    this.desenharJuiz(e, s, dt, pulou, porSombra);
    if (this.juiz?.raiz.visible && tapa(this.juiz.raiz.position)) this.juiz.raiz.visible = false;

    // Bola.
    const pb = this.ondeABola(e.bola, e.bolaAltura, e.bolaNaCabeca ?? 0, golHa, this.v);
    // Condução: a bola anda de toque em toque, no ritmo da passada, e não colada no pé.
    const leva = dono && this.bonecoDe(dono, e);
    const anda = leva && !gestos.has(`${dono!.slot.lado}${dono!.slot.indice}`) ? limitar((velocidade(dono!.vel) - 2) / 4) : 0;
    this.solta += (anda - this.solta) * (pulou ? 1 : 1 - Math.exp(-dt * (anda ? 5 : 14)));
    if (leva) {
      const longe = this.solta * (0.16 + 0.34 * Math.abs(Math.sin(leva.fase / 2)));
      pb.x += Math.sin(leva.rumo) * longe;
      pb.z += Math.cos(leva.rumo) * longe;
    }
    if (!pulou) {
      const [dx, dz] = [pb.x - this.bolaAntes.x, pb.z - this.bolaAntes.z];
      const d = Math.hypot(dx, dz);
      if (d > 1e-4) this.bola.quaternion.premultiply(this.giroDaBola.setFromAxisAngle(this.o.position.set(dz / d, 0, -dx / d), Math.min(1.2, d / 0.28)));
    }
    this.bolaAntes.copy(pb);
    this.bola.position.copy(pb);
    // Colada na câmera, a bola taparia quem comemora.
    this.bola.visible = !tapa(pb);
    if (this.bola.visible) porSombra(pb.x, pb.z, pb.y, 0.62);
    this.sombras.count = sombra;
    this.sombras.instanceMatrix.needsUpdate = true;

    // Câmera e o sol, que anda com ela (sombra nítida só onde se olha).
    this.camera.position.set(...cam.pos);
    this.camera.lookAt(...cam.alvo);
    if (cam.sobe > 0) this.camera.setViewOffset(9, 16, 0, 16 * cam.sobe, 9, 16);
    else this.camera.clearViewOffset();
    this.camera.updateMatrixWorld();
    // Preso numa grade, para a beira da sombra não tremer enquanto a câmera anda.
    const [sx, sz] = [Math.round(cam.alvo[0]), Math.round(cam.alvo[2])];
    this.sol.target.position.set(sx, 0, sz);
    this.sol.position.set(sx + 11, 24, sz + 7);
    this.estadio.pontas[0].visible = cam.pos[2] > -FUNDO;
    this.estadio.pontas[1].visible = cam.pos[2] < FUNDO;

    this.desenharRastro(e, t, golHa);
    this.estalo.visible = toque < 0.16;
    if (this.estalo.visible) {
      this.estalo.position.copy(pb);
      this.estalo.quaternion.copy(this.camera.quaternion);
      this.estalo.scale.setScalar(0.7 + toque * 8);
      (this.estalo.material as THREE.MeshBasicMaterial).opacity = 1 - toque / 0.16;
    }
    this.festa(golHa, o.semMovimento === true);
    this.efeito(golHa, e);
    const seguido = o.seguido ? e.jogadores.find((j) => !j.saindo && j.slot.lado === o.seguido!.lado && j.slot.indice === o.seguido!.indice) : undefined;
    this.marca.visible = !!seguido;
    if (seguido) this.marca.position.copy(this.peDe(seguido)!).setY(0.04);
    this.estadio.bandeiras(s);
    this.renderer.render(this.cena, this.camera);
  }

  /**
   * Bonecos não entram um no outro: quem está perto demais dá um passo para o lado. Quem está com a bola
   * ou no meio de um gesto não sai do lugar, para o pé continuar encontrando a bola.
   */
  private separar(e: EstadoQuadro, gestos: Map<string, unknown>, gol: ReturnType<Visao3D['haGol']>): Float32Array {
    const n = e.jogadores.length;
    const p = new Float32Array(n * 2);
    const firme = new Float32Array(n);
    e.jogadores.forEach((j, i) => {
      p[i * 2] = mundoX(j.pos);
      p[i * 2 + 1] = mundoZ(j.pos);
      const daBola = Math.hypot(mundoX(e.bola) - p[i * 2]!, mundoZ(e.bola) - p[i * 2 + 1]!);
      firme[i] = 0.15 + (gestos.has(`${j.slot.lado}${j.slot.indice}`) ? 4 : 0) + 3 * (1 - suave((daBola - 0.6) / 0.8));
    });
    for (let vez = 0; vez < 4; vez++)
      for (let a = 0; a < n; a++)
        for (let b = a + 1; b < n; b++) {
          let [dx, dz] = [p[b * 2]! - p[a * 2]!, p[b * 2 + 1]! - p[a * 2 + 1]!];
          let d = Math.hypot(dx, dz);
          if (d >= CORPO) continue;
          if (d < 0.02) [dx, dz, d] = [0.02, 0, 0.02];
          const falta = (CORPO - d) / d;
          const deA = firme[b]! / (firme[a]! + firme[b]!);
          p[a * 2]! -= dx * falta * deA;
          p[a * 2 + 1]! -= dz * falta * deA;
          p[b * 2]! += dx * falta * (1 - deA);
          p[b * 2 + 1]! += dz * falta * (1 - deA);
        }
    // Comemoração: abre espaço em volta de quem marcou e entre ele e a câmera (que fica do lado de cá do gol).
    const f = gol?.palco ? noPalco(gol.palco, gol.s) : 0;
    const eu = f > 0 && gol!.autor ? e.jogadores.findIndex((j) => !j.saindo && j.slot.lado === gol!.autor!.lado && j.slot.indice === gol!.autor!.indice) : -1;
    if (eu >= 0) {
      p[eu * 2]! += (mundoX(gol!.palco!.pos) - p[eu * 2]!) * f;
      p[eu * 2 + 1]! += (mundoZ(gol!.palco!.pos) - p[eu * 2 + 1]!) * f;
      const [ax, az] = [p[eu * 2]!, p[eu * 2 + 1]!];
      for (let i = 0; i < n; i++) {
        if (i === eu) continue;
        const [dx, dz] = [p[i * 2]! - ax, (p[i * 2 + 1]! - az) * -gol!.z];
        // dz > 0: entre quem marcou e a câmera.
        const livre = dz > -1.6 && dz < 12 ? 2.3 * (1 - suave((dz - 9) / 3)) : 0;
        const falta = livre - Math.abs(dx - 0.23 * Math.max(0, dz));
        if (falta > 0) p[i * 2]! += (dx - 0.23 * Math.max(0, dz) >= 0 ? falta : -falta) * f;
      }
    }
    return p;
  }

  /** Onde cada Jogador foi desenhado (depois de separar), para o nome ficar no pé dele. */
  peDe(j: JogadorNoQuadro): THREE.Vector3 | null {
    return this.bonecos.get(`${j.slot.lado}${j.ocupante ?? j.slot.indice}`)?.raiz.position ?? null;
  }

  /** O gol mais recente que ainda está na tela. */
  private haGol(t: number): { s: number; lado: Lado; autor: SlotRef | null; z: number; palco: PalcoDoGol | null } | null {
    for (const j of this.op.timeline.janelas) {
      if (j.lance.tipo !== 'GOL') continue;
      const s = emVivo(t - j.resolucao);
      if (s < 0 || s > 4.5) continue;
      const bola = this.op.timeline.bolaNoInstante(j.resolucao).pos;
      return { s, lado: j.lance.ataque, autor: j.lance.finalizador ?? null, z: bola.y < 0.5 ? -1 : 1, palco: palcoDoGol(this.op.timeline, j) };
    }
    return null;
  }

  private ondeABola(p: Ponto, altura: number, cabeca: number, gol: ReturnType<Visao3D['haGol']>, para: THREE.Vector3): THREE.Vector3 {
    para.set(mundoX(p), alturaDaBola(altura, cabeca), mundoZ(p));
    // No gol a bola passa da linha, bate na rede e cai.
    if (gol && Math.abs(para.x) < MEIO_GOL && Math.abs(para.z - gol.z * FUNDO) < 2.4) para.z = gol.z * (FUNDO + 1.25 * suave(gol.s / 0.12));
    return para;
  }

  private bonecoDe(j: JogadorNoQuadro, e: EstadoQuadro): Boneco {
    const quem = j.ocupante ?? j.slot.indice;
    const k = `${j.slot.lado}${quem}`;
    let b = this.bonecos.get(k);
    if (!b) {
      const visual = this.op.visualDoJogador(j, e);
      b = new Boneco(visual, this.op.times[j.slot.lado], j.posicao === 'GOL', ruido(quem, j.slot.lado === 'mandante' ? 5 : 6, 11));
      b.comemoracao = visual.comemoracao;
      b.comContorno(this.qualidade !== 'BAIXA');
      this.bonecos.set(k, b);
      this.cena.add(b.raiz);
    }
    return b;
  }

  private animar(b: Boneco, j: JogadorNoQuadro, e: EstadoQuadro, t: number, dt: number, naHora: boolean, g: ReturnType<Gestos['em']> extends Map<string, infer G> ? G | undefined : never, gol: ReturnType<Visao3D['haGol']>, marca: number): void {
    const s = emVivo(t);
    const v = velocidade(j.vel);
    const semente = ruido(j.slot.indice, j.slot.lado === 'mandante' ? 1 : 2, 7) * 6.28;
    const gesto = g ? poseDoGesto(g, t) : null;
    // Rumo: correndo, para onde vai; devagar, olha a bola e anda de lado ou de costas.
    const olha = Math.atan2(mundoX(j.olhar) - mundoX(j.pos), mundoZ(j.olhar) - mundoZ(j.pos));
    const vai = Math.atan2(j.vel.x * LARGURA, j.vel.y * COMPRIMENTO);
    let alvo = j.saindo || !olhaABola(v, vai, olha) ? vai : olha;
    if (g && gesto && (g.tipo === 'CHUTE' || g.tipo === 'PASSE' || g.tipo === 'CABECEIO' || g.tipo === 'ARREMESSO')) {
      // Vira o corpo para onde a bola vai.
      const [de, ate] = [this.op.timeline.bolaNoInstante(g.contato).pos, this.op.timeline.bolaNoInstante(g.contato + emJogo(0.3)).pos];
      if (Math.hypot(ate.x - de.x, ate.y - de.y) > 0.01) alvo = Math.atan2(mundoX(ate) - mundoX(de), mundoZ(ate) - mundoZ(de));
    }
    const preso = !!gesto && (g!.tipo === 'DEFESA' || g!.tipo === 'QUEDA' || g!.tipo === 'CARRINHO') && t > g!.contato - emJogo(0.15);
    const autor = gol?.autor;
    const f = gol?.palco && autor && autor.lado === j.slot.lado && autor.indice === j.slot.indice && !gesto ? noPalco(gol.palco, gol.s) : 0;
    const ehAutor = f > 0.05;
    // Vira para a câmera, que fica do lado de cá do gol.
    if (ehAutor) alvo = gol!.z < 0 ? 0.2 : Math.PI + 0.2;
    // O Time que marcou festeja junto; quem levou o gol baixa a cabeça.
    const clima = gol && !j.saindo ? suave(gol.s / 0.25) * (1 - suave((gol.s - 2.8) / 0.7)) : 0;
    const festeja = clima > 0 && gol!.lado === j.slot.lado;
    b.feliz.value = festeja && clima > 0.3 ? 1 : 0;
    if (!preso) {
      const falta = Math.atan2(Math.sin(alvo - b.rumo), Math.cos(alvo - b.rumo));
      const virou = falta * (naHora ? 1 : 1 - Math.exp(-dt * 11));
      b.rumo += virou;
      // Na curva, o corpo cai para dentro dela.
      const cai = naHora || dt <= 0 ? 0 : limitar((virou / dt) * v * 0.006, -0.3, 0.3);
      b.curva += (cai - b.curva) * (naHora ? 1 : 1 - Math.exp(-dt * 7));
    }
    // Pernas.
    b.fase += dt * ((2 * Math.PI * v) / passada(v));
    let pose: Pose;
    if (ehAutor) pose = comemorarOGol(b.comemoracao, gol!.s, this.op.times[j.slot.lado], v);
    else if (festeja && v <= 2) pose = comemorar(s, semente);
    else if (v > 0.5) pose = correr(b.fase + semente, v, Math.cos(vai - b.rumo), -Math.sin(vai - b.rumo));
    else pose = parado(s, j.posicao === 'GOL' && Math.abs(e.bola.y - j.pos.y) < 0.38, semente);
    if (!ehAutor && !j.saindo) {
      b.marca += (marca * (1 - limitar((v - 6) / 3)) - b.marca) * (naHora ? 1 : 1 - Math.exp(-dt * 6));
      pose = naMarcacao({ ...pose, rz: (pose.rz ?? 0) - b.curva }, b.marca);
    }
    if (clima > 0 && !ehAutor && v > 2 && festeja) pose = { ...pose, aE: 2.4, aD: 2.4, oE: 0, oD: 0, cE: -0.5, cD: -0.5, hx: -0.15 };
    else if (clima > 0 && !festeja) pose = { ...pose, hx: 0.4 * clima, tx: (pose.tx ?? 0) + 0.12 * clima };
    if (gesto && g) {
      let p = gesto.pose;
      // Os quadros do goleiro são para a direita dele: vira conforme o lado para onde ele olha.
      if (g.tipo === 'DEFESA' && Math.cos(b.rumo) < 0) p = { ...p, rz: -(p.rz ?? 0), dx: -(p.dx ?? 0) };
      const mistura: Pose = {};
      for (const k of new Set([...Object.keys(pose), ...Object.keys(p)]) as Set<keyof Pose>) mistura[k] = (pose[k] ?? 0) * (1 - gesto.peso) + (p[k] ?? 0) * gesto.peso;
      pose = mistura;
    }
    b.mover(pose, naHora ? 1 : 1 - Math.exp(-dt * (gesto && gesto.peso > 0.5 ? 50 : ehAutor ? 32 : 14)));
  }

  private desenharJuiz(e: EstadoQuadro, s: number, dt: number, pulou: boolean, porSombra: (x: number, z: number, alto: number) => void): void {
    const j = e.juiz;
    if (!j) {
      if (this.juiz) this.juiz.raiz.visible = false;
      return;
    }
    if (!this.juiz) {
      this.juiz = new Boneco(this.op.visualDoJuiz(e), null, false);
      this.juiz.naMao(this.cartao);
      this.juiz.comContorno(this.qualidade !== 'BAIXA');
      this.cena.add(this.juiz.raiz);
    }
    const b = this.juiz;
    b.raiz.visible = true;
    b.raiz.position.set(mundoX(j.pos), 0, mundoZ(j.pos));
    const v = velocidade(j.vel);
    const vai = Math.atan2(j.vel.x * LARGURA, j.vel.y * COMPRIMENTO);
    const alvo = v > 4 ? vai : Math.atan2(mundoX(j.olhar) - mundoX(j.pos), mundoZ(j.olhar) - mundoZ(j.pos));
    b.rumo += Math.atan2(Math.sin(alvo - b.rumo), Math.cos(alvo - b.rumo)) * (pulou ? 1 : 1 - Math.exp(-dt * 9));
    b.fase += dt * ((2 * Math.PI * v) / passada(v));
    const sinal = j.acao === 'APITO' || j.acao === 'CARTAO' || j.acao === 'PLACA';
    const base = v > 0.5 ? correr(b.fase, v, Math.cos(vai - b.rumo)) : parado(s, false, 1);
    b.mover(sinal ? { ...base, ...BRACO_LEVANTADO, cD: 0 } : base, pulou ? 1 : 1 - Math.exp(-dt * 14));
    this.cartao.visible = j.acao === 'CARTAO' && !!j.cartao;
    (this.cartao.material as THREE.MeshBasicMaterial).color.set(j.cartao === 'VERMELHO' ? '#D7263D' : '#F6D02F');
    porSombra(b.raiz.position.x, b.raiz.position.z, 0);
  }

  private desenharRastro(e: EstadoQuadro, t: number, gol: ReturnType<Visao3D['haGol']>): void {
    const tl = this.op.timeline;
    const pos = this.rastro.geometry.getAttribute('position') as THREE.BufferAttribute;
    const para = this.camera.position;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const lado = new THREE.Vector3();
    let comprido = 0;
    p.copy(this.bola.position);
    for (let k = 0; k < RASTRO; k++) {
      const b = tl.bolaNoInstante(Math.max(0, t - emJogo(k * 0.03)));
      q.set(mundoX(b.pos), alturaDaBola(b.altura, b.cabeca), mundoZ(b.pos));
      if (k === 0) q.copy(this.bola.position);
      const d = q.distanceTo(p);
      comprido += d;
      if (d > 1e-4) lado.subVectors(p, q).cross(this.o.position.subVectors(para, q)).normalize();
      const w = 0.2 * (1 - k / RASTRO);
      pos.setXYZ(k * 2, q.x + lado.x * w, q.y + lado.y * w, q.z + lado.z * w);
      pos.setXYZ(k * 2 + 1, q.x - lado.x * w, q.y - lado.y * w, q.z - lado.z * w);
      p.copy(q);
    }
    pos.needsUpdate = true;
    // Só quando a bola anda rápido: passe longo e chute (mais de 15 unidades por s).
    const veloz = comprido / (RASTRO * 0.03);
    this.rastro.visible = !e.pausa && !(gol && gol.s > 0.2) && veloz > 15 && veloz < 170;
    (this.rastro.material as THREE.MeshBasicMaterial).opacity = limitar((veloz - 15) / 10);
  }

  /** Gol: a rede estufa, sobe confete e a torcida pula. */
  private festa(gol: ReturnType<Visao3D['haGol']>, calmo: boolean): void {
    for (const r of this.estadio.redes) {
      const a = r.malha.geometry.getAttribute('position') as THREE.BufferAttribute;
      const mexe = !!gol && gol.z === r.lado && gol.s < 1.6;
      if (!mexe && !r.malha.userData.mexida) continue;
      r.malha.userData.mexida = mexe;
      const v = a.array as Float32Array;
      v.set(r.base);
      if (mexe) {
        const forca = 0.8 * Math.exp(-gol.s * 2.5) * Math.cos(gol.s * 14);
        const { x, y } = this.bola.position;
        for (let k = 0; k < v.length; k += 3) if (Math.abs(v[k + 2]!) > FUNDO + 0.5) v[k + 2]! += r.lado * forca * Math.exp(-((v[k]! - x) ** 2 + (v[k + 1]! - y) ** 2) / 1.6);
      }
      a.needsUpdate = true;
    }
    this.estadio.torcida.mover(gol?.s ?? 0, gol && !calmo ? gol.lado : null, gol ? suave(gol.s / 0.3) * (1 - suave((gol.s - 3) / 1)) : 0);
    this.confete.visible = !!gol && gol.s < 3.2 && !calmo;
    if (!gol || !this.confete.visible) return;
    const { o } = this;
    for (let k = 0; k < CONFETES; k++) {
      if (!this.confete.userData.pintado) this.confete.setColorAt(k, new THREE.Color(['#f2b705', '#ffffff', '#3fae9a', '#d8322a'][k % 4]!));
      const x = (ruido(k, 1, 5) - 0.5) * 18 + Math.sin(gol.s * 3 + k) * 0.35;
      const chegou = Math.max(0.05, 1.8 + ruido(k, 3, 5) * 5 - gol.s * (1.1 + ruido(k, 4, 5)));
      o.position.set(x, chegou, gol.z * (FUNDO + 1 - ruido(k, 2, 5) * 8));
      if (chegou > 0.05) o.rotation.set(gol.s * 6 + k, gol.s * 4 + k * 2, k);
      else o.rotation.set(-Math.PI / 2, 0, k);
      o.scale.setScalar(1);
      o.updateMatrix();
      this.confete.setMatrixAt(k, o.matrix);
    }
    this.confete.userData.pintado = true;
    if (this.confete.instanceColor) this.confete.instanceColor.needsUpdate = true;
    this.confete.instanceMatrix.needsUpdate = true;
  }

  /** Os objetos da Comemoração da Loja em volta de quem marcou. */
  private efeito(gol: ReturnType<Visao3D['haGol']>, e: EstadoQuadro): void {
    const j = gol?.autor && gol.palco && gol.s < gol.palco.segura + 0.2 ? e.jogadores.find((x) => !x.saindo && x.slot.lado === gol.autor!.lado && x.slot.indice === gol.autor!.indice) : undefined;
    const b = j && this.bonecos.get(`${j.slot.lado}${j.ocupante ?? j.slot.indice}`);
    this.aderecos.desenhar(b ?? null, b ? pecasDaComemoracao(b.comemoracao, gol!.s, this.op.times[j!.slot.lado]) : [], this.qualidade !== 'BAIXA');
  }

  /** Onde um ponto do campo (0–1), ou o pé de um Jogador, aparece na tela, `alto` unidades acima do chão. */
  naTela(p: Ponto | JogadorNoQuadro, alto = 0): NaTela {
    const pe = 'slot' in p ? this.peDe(p) : null;
    if (pe) this.v.set(pe.x, alto, pe.z);
    else this.v.set(mundoX('slot' in p ? p.pos : p), alto, mundoZ('slot' in p ? p.pos : p));
    const sumiu = 'slot' in p && this.bonecos.get(`${p.slot.lado}${p.ocupante ?? p.slot.indice}`)?.raiz.visible === false;
    const d = this.v.distanceTo(this.camera.position);
    this.v.project(this.camera);
    const [x, y] = [(this.v.x + 1) / 2, (1 - this.v.y) / 2];
    return { x, y, escala: DISTANCIA_DE_REFERENCIA / d, visivel: !sumiu && this.v.z < 1 && x > -0.1 && x < 1.1 && y > -0.05 && y < 1.05 };
  }

  /** Para medir: desenhos e triângulos do último quadro. */
  medidas(): { chamadas: number; triangulos: number; geometrias: number; texturas: number } {
    const { render, memory } = this.renderer.info;
    return { chamadas: render.calls, triangulos: render.triangles, geometrias: memory.geometries, texturas: memory.textures };
  }

  destruir(): void {
    for (const b of this.bonecos.values()) b.destruir();
    this.juiz?.destruir();
    this.aderecos.destruir();
    this.cena.traverse((x) => {
      const m = x as THREE.Mesh;
      if (!m.isMesh && !(x as THREE.LineSegments).isLineSegments) return;
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        (mat as THREE.MeshBasicMaterial).map?.dispose();
        mat.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** Pontos da fita do rastro (um a cada 0,03 s). */
const RASTRO = 9;
