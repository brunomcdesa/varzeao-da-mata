/**
 * Visão 3D da Partida (Ao Vivo e Replay do site). Lê a mesma Timeline do 2D: só muda o desenho deste
 * aparelho. É um arquivo à parte (`visao3d.js`), baixado só por quem escolhe 3D; por isso recebe
 * pronto o que depende do site (as cores de cada boneco) em vez de buscar.
 */
import * as THREE from 'three';
import type { TimeId } from '@liga/shared';
import type { Lado, SlotRef } from '@liga/sim';
import { COR, ruido } from '../pixel.js';
import type { TecnicoEm3D } from '../porCimaDo3D.js';
import type { Visual } from '../sprites.js';
import { gestoDoTecnico } from '../tecnico.js';
import type { EstadoQuadro, JogadorNoQuadro, Ponto, Timeline } from '../timeline.js';
import { Boneco, DEGRAUS } from './boneco.js';
import { cameraEm, noPalco, palcoDoGol, type PalcoDoGol } from './camera.js';
import { Aderecos, pecasDaComemoracao, type Enfeitado } from './aderecos.js';
import { Chuva, LUZ_DO_CLIMA } from './clima.js';
import { daMaoParaABola, lugarDaDefesa, poseDoToque, type Defesa } from './defesas.js';
import { Duelos } from './duelos.js';
import { bolaEm, cenaDaDisputa, naDisputa } from './disputa.js';
import { foraDaArea, semEncostar } from './separar.js';
import { pecasDoTecnico, poseDoTecnico } from './tecnico.js';
import { comemoraEm, comemorarOGol } from './comemoracoes.js';
import { montarEstadio, naTerra, type Estadio } from './estadio.js';
import { BRACO_LEVANTADO, Gestos, abracado, comemorar, correr, naMarcacao, olhaABola, parado, pernasLivres, poseDoGesto, type Gesto, type Pose } from './gestos.js';
import { COMPRIMENTO, FUNDO, LARGURA, MEIO_GOL, alturaDaBola, emJogo, emVivo, limitar, mundoX, mundoZ, suave, velocidade } from './medidas.js';
import { GRAVA, Repeteco, aberturaDoRepeteco } from './repeteco.js';
import type { Qualidade } from './ritmo.js';

export type { Qualidade } from './ritmo.js';

export interface OpcoesDaVisao3D {
  timeline: Timeline;
  times: Record<Lado, TimeId>;
  /** As cores e os itens de um Jogador da Partida, como no 2D. */
  visualDoJogador: (j: JogadorNoQuadro, e: EstadoQuadro) => Visual;
  visualDoJuiz: (e: EstadoQuadro) => Visual;
  visualDoTorcedor: (time: TimeId, nome: string) => Visual;
  /** Os Técnicos à beira do campo e a arquibancada natalina, como no 2D. */
  tecnicos?: Partial<Record<Lado, TecnicoEm3D>>;
  natal?: boolean;
  /** De quem é o Estádio (ADR-0231), como no 2D. */
  estadio?: TimeId | null;
  /** Monta a Marca do Estádio de uma vez (gravação e prévia); no site ela vem aos poucos. */
  marcaNaHora?: boolean;
}

/** Onde um ponto do campo cai na tela: x e y de 0 a 1, e o tamanho relativo (1 no meio da cena). */
export interface NaTela {
  x: number;
  y: number;
  escala: number;
  visivel: boolean;
}

const POEIRAS = 130;
const CONFETES = 220;
/** Distância da câmera até onde o boneco tem contorno. */
const CONTORNO_ATE = 27;
/** Distância a partir da qual o boneco usa a malha simples. */
const LONGE = 21;
/** Distância (do pé à câmera) em que um boneco taparia a cena. */
const PERTO_DEMAIS = 6;
const PERTO_NA_COMEMORACAO = 10;
const MAX_BONECOS = 26;
/** Distância da câmera em que o nome fica no tamanho de sempre. */
const DISTANCIA_DE_REFERENCIA = 20;
/** Com que pressa (por s) o corpo segue a pose da corrida. */
const SEGUE_A_CORRIDA = 24;
/** Gestos de fazer careta. */
const ESFORCO = new Set<Gesto['tipo']>(['CHUTE', 'CARRINHO', 'BOTE', 'DEFESA', 'CABECEIO', 'QUEDA', 'ARREMESSO']);

/** As cores do rastro de fogo do 2D, da bola para o rabo. */
const FOGO = ['#FFF2A8', '#F7C531', '#F08A1C', '#D8322A', '#7A1F2B'];

/** Um gol (ou cobrança da disputa) que ainda está sendo festejado. */
interface Gol {
  s: number;
  /** Quem festeja. */
  lado: Lado;
  autor: SlotRef | null;
  z: number;
  palco: PalcoDoGol | null;
  rede: boolean;
  dura: number;
  /** Onde cai o confete (z), se houver. */
  confete: number | null;
}

export class Visao3D {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly cena = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(46, 9 / 16, 1, 165);
  private readonly sol = new THREE.DirectionalLight('#ffe3ad', 2.1);
  private readonly estadio: Estadio;
  private readonly gestos: Gestos;
  private readonly duelos: Duelos;
  private readonly bonecos = new Map<string, Boneco>();
  private juiz: Boneco | null = null;
  private readonly tecnicos: { lado: Lado; b: Boneco; de: TecnicoEm3D }[] = [];
  private readonly chuva: Chuva | null;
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
  /** Onde o goleiro fica em cada defesa, medido uma vez no boneco dele. */
  private readonly saltos = new WeakMap<Defesa, THREE.Vector3>();
  /** Quanto cada um está fora do lugar da Timeline, para não encostar nos outros. */
  private readonly desvios = new Map<string, Float32Array>();
  private antes: number | null = null;
  private quadroN = 0;
  private qualidade: Qualidade = 'ALTA';
  private largura = 0;
  private readonly corDaTerra: string;
  /** Torrões que a chuteira levantou há pouco. */
  private torroes: { x: number; z: number; s: number; forca: number; terra: boolean }[] = [];
  private readonly noChao = new Map<string, [boolean, boolean]>();
  private readonly repeteco = new Repeteco();
  private abre = 0;
  /** Quanto a bola está indo à frente do pé (0 a 1). */
  private solta = 0;

  constructor(readonly canvas: HTMLCanvasElement, private readonly op: OpcoesDaVisao3D) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const { cena, renderer } = this;
    const clima = op.timeline.t2?.clima ?? 'SOL';
    const luz = LUZ_DO_CLIMA[clima];
    cena.background = new THREE.Color(luz.ceu);
    cena.fog = new THREE.Fog(...luz.neblina);
    this.sol.color.set(luz.sol[0]);
    this.sol.intensity = luz.sol[1];
    cena.add(new THREE.HemisphereLight(...luz.ambiente), this.sol, this.sol.target);
    this.sol.castShadow = true;
    Object.assign(this.sol.shadow.camera, { left: -15, right: 15, top: 18, bottom: -18, near: 1, far: 70 });
    this.sol.shadow.bias = -0.002;
    // Luz de trás: separa o boneco do gramado.
    const contra = new THREE.DirectionalLight(clima === 'SOL' ? '#ffb070' : '#bfe4ff', clima === 'SOL' ? 1.3 : 0.9);
    contra.position.set(-10, 9, -20);
    cena.add(contra);
    renderer.shadowMap.type = THREE.PCFShadowMap;

    this.estadio = montarEstadio(cena, op.times, op.visualDoTorcedor, { clima, natal: op.natal === true, estadio: op.estadio ?? null, marcaNaHora: op.marcaNaHora === true });
    this.chuva = clima === 'CHUVA' ? new Chuva(cena) : null;
    this.duelos = new Duelos(op.timeline);
    this.gestos = new Gestos(op.timeline);
    this.chaoDaSombra = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA + 6, COMPRIMENTO + 8), new THREE.ShadowMaterial({ color: '#0a1d2b', opacity: luz.sombra }));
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
    this.corDaTerra = { SOL: '#dcae7c', NUBLADO: '#c0997a', CHUVA: '#a9c0c8', LAMA: '#6d4826' }[clima];
    this.poeira = instancias(new THREE.IcosahedronGeometry(0.15, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }), POEIRAS);
    this.confete = instancias(new THREE.PlaneGeometry(0.16, 0.26), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CONFETES);
    this.confete.visible = false;
    this.aderecos = new Aderecos(cena);
    this.estalo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.5, 10, 1), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.marca = new THREE.Mesh(plano(new THREE.RingGeometry(0.62, 0.8, 28)), new THREE.MeshBasicMaterial({ color: COR.amarelo }));
    this.marca.position.y = 0.04;
    cena.add(this.estalo, this.marca);
    this.cartao.position.set(0, -0.46, 0);
    for (const lado of ['mandante', 'visitante'] as const) {
      const de = op.tecnicos?.[lado];
      if (!de) continue;
      const b = new Boneco(de.visual, null, false, lado === 'mandante' ? 0.4 : 0.6);
      // Na frente do banco do seu Time.
      b.raiz.position.set(-LARGURA / 2 - 1.05, 0, (lado === 'mandante' ? -1 : 1) * 10.5 + 1.2);
      b.rumo = Math.PI / 2;
      cena.add(b.raiz);
      this.tecnicos.push({ lado, b, de });
    }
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
    for (const b of [...this.bonecos.values(), ...this.tecnicos.map((x) => x.b), ...(this.juiz ? [this.juiz] : [])]) b.comContorno(q !== 'BAIXA');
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

  desenhar(quadro: EstadoQuadro, t: number, o: { seguido?: SlotRef | null; semMovimento?: boolean } = {}): void {
    const { timeline: tl } = this.op;
    const disputa = naDisputa(tl, t) ? cenaDaDisputa(tl) : null;
    const e = disputa ? disputa.estado(quadro, t) : this.duelos.estado(quadro, t);
    this.quadroN++;
    // Pulo na barra (ou começo): tudo vai direto para o lugar, sem deslizar.
    const passo = this.antes === null ? Infinity : t - this.antes;
    const pulou = passo < 0 || passo > emJogo(1.5);
    const dt = pulou ? 0 : emVivo(passo);
    this.antes = t;
    const s = emVivo(t);

    const golHa = this.haGol(t);
    const gestos = disputa ? disputa.gestos(t) : this.duelos.gestos(t, this.gestos.em(t));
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
    let comABola: { b: Boneco; g: Gesto } | null = null;
    const lugares = this.separar(e, gestos, golHa, pulou ? 1 : 1 - Math.exp(-dt * 9));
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
      if (bruto?.defesa) this.vaiNaBola(b, bruto, emVivo(t - bruto.contato));
      if (bruto && (bruto.tipo === 'REPOE' || bruto.defesa?.segura != null)) comABola = { b, g: bruto };
      this.animar(b, j, e, t, dt, pulou || novo, bruto, golHa, dono && dono.slot.lado !== j.slot.lado && j.posicao !== 'GOL' ? 1 - suave((perto2(j) - 1.6) / 2.2) : 0);
      const cx = b.raiz.position.x + b.atual.dx * Math.cos(b.rumo) + b.atual.dz * Math.sin(b.rumo);
      const cz = b.raiz.position.z - b.atual.dx * Math.sin(b.rumo) + b.atual.dz * Math.cos(b.rumo);
      // Quem comemora nunca some: é para ele que a câmera chega perto.
      const comemorando = !!golHa?.palco && noPalco(golHa.palco, golHa.s) > 0.3 && golHa.autor?.lado === j.slot.lado && golHa.autor.indice === j.slot.indice;
      if (!comemorando && tapa(b.raiz.position)) b.raiz.visible = false;
      // De longe o contorno não aparece, e é metade do peso do boneco.
      const longe = Math.hypot(b.raiz.position.x - cam.pos[0], cam.pos[1], b.raiz.position.z - cam.pos[2]);
      b.comContorno(this.qualidade !== 'BAIXA' && longe < CONTORNO_ATE);
      b.deLonge(longe > (this.qualidade === 'BAIXA' ? LONGE / 2 : LONGE));
      if (!pulou && b.raiz.visible) this.pisou(b, `${j.slot.lado}${j.slot.indice}`, s);
      // O pé de apoio arranca terra na hora do chute.
      if (bruto?.tipo === 'CHUTE' && !pulou && t >= bruto.contato && t - passo < bruto.contato) this.levanta(cx, cz, s, 1.5);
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
            this.poeira.setColorAt(po, this.cor.set(this.corDaTerra));
            this.poeira.setMatrixAt(po++, this.o.matrix);
          }
        }
      }
    }
    for (const b of this.bonecos.values()) if (b.visto !== this.quadroN) b.raiz.visible = false;
    po = this.poeiraDaCorrida(s, po);
    if (this.poeira.instanceColor) this.poeira.instanceColor.needsUpdate = true;
    this.poeira.count = po;
    this.poeira.instanceMatrix.needsUpdate = true;
    const enfeites: Enfeitado[] = this.desenharTecnicos(e, s, dt, pulou, porSombra);
    this.desenharJuiz(e, s, dt, pulou, porSombra);
    if (this.juiz?.raiz.visible && tapa(this.juiz.raiz.position)) this.juiz.raiz.visible = false;

    // Bola.
    const pb = this.ondeABola(e.bola, e.bolaAltura, e.bolaNaCabeca ?? 0, golHa, this.v);
    pb.y += bolaEm(tl, t).sobe;
    // Condução: a bola anda de toque em toque, no ritmo da passada, e não colada no pé.
    const leva = dono && this.bonecoDe(dono, e);
    const anda = leva && !gestos.has(`${dono!.slot.lado}${dono!.slot.indice}`) ? limitar((velocidade(dono!.vel) - 2) / 4) : 0;
    this.solta += (anda - this.solta) * (pulou ? 1 : 1 - Math.exp(-dt * (anda ? 5 : 14)));
    if (leva) {
      const longe = this.solta * (0.16 + 0.34 * Math.abs(Math.sin(leva.fase / 2)));
      pb.x += Math.sin(leva.rumo) * longe;
      pb.z += Math.cos(leva.rumo) * longe;
    }
    if (comABola) this.naMaoDoGoleiro(comABola, t, pb);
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
    // Com a janelinha do gol aberta à esquerda, a cena vai um pouco para a direita e quem marcou não fica atrás dela.
    this.abre = this.janelinha(t, o.semMovimento === true);
    if (cam.sobe || this.abre) this.camera.setViewOffset(9, 16, -1.15 * this.abre, 16 * cam.sobe, 9, 16);
    else this.camera.clearViewOffset();
    this.camera.updateMatrixWorld();
    // Preso numa grade, para a beira da sombra não tremer enquanto a câmera anda.
    const [sx, sz] = [Math.round(cam.alvo[0]), Math.round(cam.alvo[2])];
    this.sol.target.position.set(sx, 0, sz);
    this.sol.position.set(sx + 20, 19, sz + 8);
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
    this.efeito(golHa, e, enfeites);
    this.chuva?.mover(s, cam.alvo);
    this.estadio.pisca?.piscar(t);
    const seguido = o.seguido ? e.jogadores.find((j) => !j.saindo && j.slot.lado === o.seguido!.lado && j.slot.indice === o.seguido!.indice) : undefined;
    this.marca.visible = !!seguido;
    if (seguido) this.marca.position.copy(this.peDe(seguido)!).setY(0.04);
    this.estadio.bandeiras(s);
    for (const x of this.estadio.bichos) x.mover(s);
    // Só a torcida que está na frente da câmera.
    const vai = Math.sign(cam.alvo[2] - cam.pos[2]);
    const vira = Math.abs(cam.alvo[0] - cam.pos[0]) > 5;
    this.estadio.torcida.forEach((q, i) => (q.grupo.visible = i === 2 || vira || (i === 0) === vai < 0));
    this.renderer.render(this.cena, this.camera);
    if (!o.semMovimento) this.deNovo(t, pb);
  }

  /** Quanto da janelinha do gol está aberto agora. */
  private janelinha(t: number, calmo: boolean): number {
    if (calmo || this.qualidade === 'BAIXA' || naDisputa(this.op.timeline, t)) return 0;
    for (const [k, j] of this.op.timeline.janelas.entries()) {
      const s = emVivo(t - j.resolucao);
      if (j.lance.tipo === 'GOL' && this.repeteco.aberto(k, s)) return aberturaDoRepeteco(s);
    }
    return 0;
  }

  /** O gol visto do outro lado: grava durante o lance e passa devagar na comemoração. */
  private deNovo(t: number, bola: THREE.Vector3): void {
    // Na qualidade média, grava um quadro sim, um não.
    if (this.qualidade === 'BAIXA' || (this.qualidade === 'MEDIA' && this.quadroN % 2) || naDisputa(this.op.timeline, t)) return;
    for (const [k, j] of this.op.timeline.janelas.entries()) {
      if (j.lance.tipo !== 'GOL') continue;
      const s = emVivo(t - j.resolucao);
      if (s < GRAVA.de || s > 5) continue;
      if (s <= GRAVA.ate) {
        const [entrou, chute] = [this.op.timeline.bolaNoInstante(j.resolucao).pos, this.op.timeline.bolaNoInstante(j.resolucao - emJogo(0.7)).pos];
        // Sem o papel picado: de perto ele taparia a lente.
        const papel = this.confete.visible;
        this.confete.visible = false;
        this.repeteco.gravar(this.renderer, this.cena, k, s, entrou.y < 0.5 ? -1 : 1, bola, mundoX(chute));
        this.confete.visible = papel;
      } else if (this.repeteco.aberto(k, s)) this.repeteco.passar(this.renderer, s);
    }
  }

  /** Cada passada forte levanta um torrão onde o pé saiu do chão. */
  private pisou(b: Boneco, quem: string, s: number): void {
    const antes = this.noChao.get(quem) ?? [true, true];
    const agora: [boolean, boolean] = [b.passos.pes[0].noChao, b.passos.pes[1].noChao];
    this.noChao.set(quem, agora);
    const v = b.passos.v;
    b.passos.pes.forEach((pe, i) => {
      if (antes[i] && !agora[i] && v > 5.5) this.levanta(pe.px, pe.pz, s, limitar((v - 4) / 8, 0.3, 1));
    });
  }
  private levanta(x: number, z: number, s: number, forca: number): void {
    this.torroes.push({ x, z, s, forca, terra: naTerra(x, z) });
    if (this.torroes.length > 30) this.torroes.shift();
  }
  /** Na terra sobe poeira; na grama, voam uns fiapos. Devolve quantas instâncias da poeira já usou. */
  private poeiraDaCorrida(s: number, po: number): number {
    this.torroes = this.torroes.filter((p) => s >= p.s && s - p.s < 0.7);
    const { o } = this;
    for (const p of this.torroes) {
      const [d, n] = [s - p.s, p.terra ? 4 : 3];
      for (let k = 0; k < n && po < POEIRAS; k++) {
        const a = k * 2.1 + p.x * 7 + p.z * 3;
        const abre = d * (p.terra ? 1.1 : 1.8) * p.forca;
        o.position.set(p.x + Math.cos(a) * abre, p.terra ? 0.1 + d * (0.7 + k * 0.2) * p.forca : Math.max(0.03, 0.05 + d * (2.2 + k * 0.5) - 5.5 * d * d), p.z + Math.sin(a) * abre);
        o.rotation.set(d * 9 + k, k, d * 7);
        o.scale.setScalar(p.terra ? (0.3 + d * 1.7) * p.forca * Math.max(0.01, 1 - (d / 0.7) ** 2) : 0.3 * (1 - d / 0.75));
        o.updateMatrix();
        this.poeira.setColorAt(po, this.cor.set(p.terra ? this.corDaTerra : k % 2 ? '#2f5f22' : '#6b4526'));
        this.poeira.setMatrixAt(po++, o.matrix);
      }
    }
    o.rotation.set(0, 0, 0);
    return po;
  }

  /**
   * Bonecos não entram um no outro: quem está perto demais dá um passo para o lado. Quem está com a bola
   * ou no meio de um gesto não sai do lugar, para o pé continuar encontrando a bola.
   */
  private separar(e: EstadoQuadro, gestos: Map<string, Gesto>, gol: ReturnType<Visao3D['haGol']>, k: number): Float32Array {
    const p = semEncostar(e, gestos, this.desvios, k);
    const n = e.jogadores.length;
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

  /** O gol mais recente que ainda está na tela; na disputa, a cobrança que acabou de se resolver ou a festa do fim. */
  private haGol(t: number): Gol | null {
    if (naDisputa(this.op.timeline, t)) {
      const f = cenaDaDisputa(this.op.timeline).festa(t);
      return f && { s: f.s, lado: f.lado, autor: null, z: -1, palco: null, rede: f.rede, dura: f.dura, confete: f.fim ? -20 : null };
    }
    for (const j of this.op.timeline.janelas) {
      if (j.lance.tipo !== 'GOL') continue;
      const s = emVivo(t - j.resolucao);
      if (s < 0 || s > (this.op.timeline.visualT5 ? 5.2 : 4.5)) continue;
      const bola = this.op.timeline.bolaNoInstante(j.resolucao).pos;
      return { s, lado: j.lance.ataque, autor: j.lance.finalizador ?? null, z: bola.y < 0.5 ? -1 : 1, palco: palcoDoGol(this.op.timeline, j), rede: true, dura: this.op.timeline.visualT5 ? 3.7 : 2.8, confete: (bola.y < 0.5 ? -1 : 1) * (FUNDO - 3) };
    }
    return null;
  }

  private ondeABola(p: Ponto, altura: number, cabeca: number, gol: ReturnType<Visao3D['haGol']>, para: THREE.Vector3): THREE.Vector3 {
    para.set(mundoX(p), alturaDaBola(altura, cabeca), mundoZ(p));
    // No gol a bola passa da linha, bate na rede e cai.
    if (gol?.rede && Math.abs(para.x) < MEIO_GOL && Math.abs(para.z - gol.z * FUNDO) < 2.4) para.z = gol.z * (FUNDO + 1.45 * suave(gol.s / 0.12));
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
    if (gesto && g!.defesa) alvo = g!.defesa.rumo;
    if (g && gesto && (g.tipo === 'CHUTE' || g.tipo === 'PASSE' || g.tipo === 'REPOE' || g.tipo === 'CABECEIO' || g.tipo === 'ARREMESSO')) {
      // Vira o corpo para onde a bola vai.
      const [de, ate] = [bolaEm(this.op.timeline, g.contato).pos, bolaEm(this.op.timeline, g.contato + emJogo(0.3)).pos];
      if (Math.hypot(ate.x - de.x, ate.y - de.y) > 0.01) alvo = Math.atan2(mundoX(ate) - mundoX(de), mundoZ(ate) - mundoZ(de));
    }
    const preso = !!gesto && ((g!.tipo === 'DEFESA' && t < g!.contato + emJogo(0.6)) || g!.tipo === 'QUEDA' || g!.tipo === 'CARRINHO') && t > g!.contato - emJogo(0.15)
      // Driblado, só se vira depois que a bola passou.
      || !!gesto && (g!.tipo === 'CANETADO' || g!.tipo === 'ENCOBERTO') && Math.abs(t - g!.contato - 1) < emJogo(0.2);
    const autor = gol?.autor;
    const f = gol?.palco && autor && autor.lado === j.slot.lado && autor.indice === j.slot.indice && !gesto ? noPalco(gol.palco, gol.s) : 0;
    const ehAutor = f > 0.05;
    // Vira para a câmera, que fica do lado de cá do gol.
    if (ehAutor) alvo = gol!.z < 0 ? 0.2 : Math.PI + 0.2;
    // Na festa do fim da disputa, todo mundo para a câmera.
    const naFesta = !!e.penaltis?.vencedor && e.penaltis.vencedor === j.slot.lado;
    if (naFesta && v <= 2) alvo = 0.15;
    // O Time que marcou festeja junto; quem levou o gol baixa a cabeça.
    const clima = gol && !j.saindo ? suave(gol.s / 0.25) * (1 - suave((gol.s - gol.dura) / Math.min(0.7, gol.dura * 0.25))) : 0;
    const festeja = clima > 0 && gol!.lado === j.slot.lado;
    // Rosto: alegria no gol, dentes cerrados no esforço, cansaço no fim do jogo; e todo mundo pisca.
    const cansado = suave((e.minuto - 55) / 35);
    const esforco = !!gesto && gesto.peso > 0.4 && ESFORCO.has(g!.tipo);
    const pisca = (s + semente * 5) % (2.6 + (semente % 1.7)) < 0.11;
    b.usarRosto(festeja && clima > 0.3 ? 'FELIZ' : (clima > 0.3 && !festeja) || esforco || v > 9.5 || b.marca > 0.6 ? 'BRAVO' : pisca || (cansado > 0.5 && v < 5 && Math.sin(semente * 5) > 0.15) ? 'CANSADO' : 'SERIO');
    if (!preso) {
      const falta = Math.atan2(Math.sin(alvo - b.rumo), Math.cos(alvo - b.rumo));
      const virou = falta * (naHora ? 1 : 1 - Math.exp(-dt * 11));
      b.rumo += virou;
      // Na curva, o corpo cai para dentro dela.
      const cai = naHora || dt <= 0 ? 0 : limitar((virou / dt) * v * 0.006, -0.3, 0.3);
      b.curva += (cai - b.curva) * (naHora ? 1 : 1 - Math.exp(-dt * 7));
    }
    // Pernas.
    const naBase = j.posicao === 'GOL' && Math.abs(e.bola.y - j.pos.y) < 0.38;
    const chuta = gesto && (g!.tipo === 'CHUTE' || g!.tipo === 'PASSE') && t < g!.contato ? emVivo(g!.contato - t) : null;
    const { passos } = b;
    passos.andar(b.raiz.position.x, b.raiz.position.z, b.rumo, naHora ? 0 : dt, 0.18 + 0.1 * b.marca + (naBase ? 0.1 : 0), chuta);
    b.fase = passos.bracos();
    b.ventar(s, dt, naHora);
    /** Para onde o boneco vai de verdade, em relação ao corpo. */
    const [anda, indo] = [passos.v, Math.atan2(passos.vx, passos.vz) - b.rumo];
    let pose: Pose;
    let firme = true;
    const disputa = e.penaltis ? cenaDaDisputa(this.op.timeline) : null;
    if (ehAutor) pose = comemorarOGol(b.comemoracao, gol!.s, this.op.times[j.slot.lado], v, comemoraEm(this.op.timeline.visualT5));
    else if (festeja && v <= 2) pose = comemorar(s, semente);
    else if (anda > 0.5 && !naBase) pose = { ...correr(naHora ? b.fase : passos.bracos(1 / SEGUE_A_CORRIDA), anda, Math.cos(indo), -Math.sin(indo), b.jeito), y: passos.sobe() };
    else if (disputa?.naFila(j, t)) pose = abracado(s, semente);
    else pose = parado(s, naBase, semente, cansado);
    if (ehAutor ? gol!.s >= comemoraEm(this.op.timeline.visualT5).de || anda < 0.6 : festeja && v <= 2) firme = false;
    // Arranca caindo para a frente e freia jogando o corpo para trás.
    else {
      const [s0, c0] = [Math.sin(b.rumo), Math.cos(b.rumo)];
      const [frente, lado] = [passos.ax * s0 + passos.az * c0, passos.ax * c0 - passos.az * s0];
      // Freando, senta no quadril; mudando de direção, joga o corpo para o lado novo.
      pose = { ...pose, tx: (pose.tx ?? 0) + limitar(frente * 0.011, -0.26, 0.3), hx: (pose.hx ?? 0) - limitar(frente * 0.006, -0.12, 0.16), y: (pose.y ?? 0) - limitar(-frente * 0.004, 0, 0.12) - limitar(Math.abs(lado) * 0.0025, 0, 0.08), rz: (pose.rz ?? 0) - limitar(lado * 0.005, -0.16, 0.16) };
    }
    if (!ehAutor && !j.saindo) {
      b.marca += (marca * (1 - limitar((v - 6) / 3)) - b.marca) * (naHora ? 1 : 1 - Math.exp(-dt * 6));
      pose = naMarcacao({ ...pose, rz: (pose.rz ?? 0) - b.curva }, b.marca);
    }
    if (clima > 0 && !ehAutor && v > 2 && festeja) pose = { ...pose, aE: 2.4, aD: 2.4, oE: 0, oD: 0, cE: -0.5, cD: -0.5, hx: -0.15 };
    else if (clima > 0 && !festeja) pose = { ...pose, hx: 0.4 * clima, tx: (pose.tx ?? 0) + 0.12 * clima };
    if (gesto && g) {
      const p = gesto.pose;
      const mistura: Pose = {};
      for (const k of new Set([...Object.keys(pose), ...Object.keys(p)]) as Set<keyof Pose>) mistura[k] = (pose[k] ?? 0) * (1 - gesto.peso) + (p[k] ?? 0) * gesto.peso;
      pose = mistura;
    }
    b.mover(pose, naHora ? 1 : 1 - Math.exp(-dt * (gesto && gesto.peso > 0.5 ? 50 : ehAutor ? 32 : anda > 1.5 && firme ? SEGUE_A_CORRIDA : 14)));
    const [le, ld] = gesto && g ? pernasLivres(g) : [0, 0];
    b.pisar(firme ? [1 - le * (gesto?.peso ?? 0), 1 - ld * (gesto?.peso ?? 0)] : [0, 0], naHora ? 1 : 1 - Math.exp(-dt * 16));
  }

  /** Leva o goleiro até onde a luva (ou o pé) encontra a bola, e o põe na altura certa do salto. */
  private vaiNaBola(b: Boneco, g: Gesto, tau: number): void {
    const d = g.defesa!;
    let a = this.saltos.get(d);
    if (!a) {
      const D = d.lado > 0;
      const m = b.medir(poseDoToque(d), d.rumo, d.tipo === 'PE' ? (D ? 'PE_D' : 'PE_E') : d.tipo === 'VOO' && d.umaMao ? (D ? 'MAO_E' : 'MAO_D') : 'MAOS');
      const q = daMaoParaABola(d);
      this.saltos.set(d, (a = new THREE.Vector3(d.toca ? d.alvo.x - m.x - q.x : d.alvo.x, Math.max(0, d.alvo.y - m.y - q.y), d.alvo.z - m.z - q.z)));
    }
    const { fica, sobe } = lugarDaDefesa(d, tau);
    const p = b.raiz.position;
    p.set(p.x + (a.x - p.x) * fica, a.y * sobe * (tau < 0 || d.segura !== null || fica > 0 ? 1 : 0), p.z + (a.z - p.z) * fica);
  }

  /** Defesa segura: a bola fica nas luvas até a reposição. */
  private naMaoDoGoleiro({ b, g }: { b: Boneco; g: Gesto }, t: number, pb: THREE.Vector3): void {
    const tau = emVivo(t - g.contato);
    const repoe = g.tipo === 'REPOE';
    const peso = repoe ? 1 - suave(tau / 0.14) : suave(tau / 0.07) * (1 - suave((tau - g.defesa!.segura!) / 0.14));
    if (peso <= 0) return;
    const m = b.maos(new THREE.Vector3());
    if (repoe) m.lerp(b.maos(new THREE.Vector3(), true), suave((tau + 0.36) / 0.14));
    pb.lerp(m, peso);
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
    const lugar = e.penaltis ? { x: mundoX(j.pos), z: mundoZ(j.pos) } : foraDaArea(mundoX(j.pos), mundoZ(j.pos));
    b.raiz.position.set(lugar.x, 0, lugar.z);
    const v = velocidade(j.vel);
    const vai = Math.atan2(j.vel.x * LARGURA, j.vel.y * COMPRIMENTO);
    const alvo = v > 4 ? vai : Math.atan2(mundoX(j.olhar) - mundoX(j.pos), mundoZ(j.olhar) - mundoZ(j.pos));
    b.rumo += Math.atan2(Math.sin(alvo - b.rumo), Math.cos(alvo - b.rumo)) * (pulou ? 1 : 1 - Math.exp(-dt * 9));
    b.passos.andar(lugar.x, lugar.z, b.rumo, pulou ? 0 : dt);
    b.fase = b.passos.bracos();
    const anda = b.passos.v;
    const sinal = j.acao === 'APITO' || j.acao === 'CARTAO' || j.acao === 'PLACA';
    const base = anda > 0.5 ? { ...correr(b.fase, anda, Math.cos(vai - b.rumo)), y: b.passos.sobe() } : parado(s, false, 1);
    b.mover(sinal ? { ...base, ...BRACO_LEVANTADO, cD: 0 } : base, pulou ? 1 : 1 - Math.exp(-dt * 14));
    b.pisar([1, 1], pulou ? 1 : 1 - Math.exp(-dt * 16));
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
    const fogo = this.fogoNoChute(e);
    if (this.rastro.userData.fogo !== fogo) {
      this.rastro.userData.fogo = fogo;
      const cor = this.rastro.geometry.getAttribute('color') as THREE.BufferAttribute;
      for (let k = 0; k < RASTRO; k++) for (const x of [0, 1]) {
        const { r, g, b } = this.cor.set(fogo ? FOGO[Math.min(FOGO.length - 1, Math.floor((k * FOGO.length) / RASTRO))]! : '#ffffff');
        cor.setXYZW(k * 2 + x, r, g, b, (1 - k / (RASTRO - 1)) ** (fogo ? 0.5 : 1.5) * (fogo ? 1 : 0.7));
      }
      cor.needsUpdate = true;
    }
    // O fogo é mais comprido que o rastro branco.
    const cada = fogo ? 0.045 : 0.03;
    let comprido = 0;
    const fora = new THREE.Vector3();
    p.copy(this.bola.position);
    for (let k = 0; k < RASTRO; k++) {
      const b = bolaEm(tl, t - emJogo(k * cada));
      q.set(mundoX(b.pos), alturaDaBola(b.altura, b.cabeca) + b.sobe, mundoZ(b.pos));
      // A bola pode estar fora do lugar da Timeline (contorno de um rival, mão do goleiro): a fita vai junto.
      if (k === 0) fora.subVectors(this.bola.position, q);
      q.add(fora);
      const d = q.distanceTo(p);
      comprido += d;
      if (d > 1e-4) lado.subVectors(p, q).cross(this.o.position.subVectors(para, q)).normalize();
      const w = (fogo === 'GOL' ? 0.6 : fogo ? 0.42 : 0.2) * (1 - k / RASTRO);
      pos.setXYZ(k * 2, q.x + lado.x * w, q.y + lado.y * w, q.z + lado.z * w);
      pos.setXYZ(k * 2 + 1, q.x - lado.x * w, q.y - lado.y * w, q.z - lado.z * w);
      p.copy(q);
    }
    pos.needsUpdate = true;
    // O branco, só quando a bola anda rápido: passe longo e chute (mais de 15 unidades por s). O fogo, em
    // todo chute do dono, mesmo o fraco.
    const minima = fogo ? 2 : 15;
    const veloz = comprido / (RASTRO * cada);
    this.rastro.visible = !e.pausa && !(gol && gol.s > 0.2) && veloz > minima && veloz < 170;
    (this.rastro.material as THREE.MeshBasicMaterial).opacity = limitar((veloz - minima) / (fogo ? 4 : 10));
  }

  /** Rastro de fogo da Loja (ADR-0224): em todo chute de quem tem o Item; no gol, maior. */
  private fogoNoChute(e: EstadoQuadro): 'CHUTE' | 'GOL' | null {
    const { chute } = e;
    const autor = chute && e.jogadores.find((x) => !x.saindo && x.slot.lado === chute.de.lado && x.slot.indice === chute.de.indice);
    return autor && this.op.visualDoJogador(autor, e).rastroDeFogo ? (chute.gol ? 'GOL' : 'CHUTE') : null;
  }

  /** Os Técnicos à beira do campo, com os objetos da Loja deles. */
  private desenharTecnicos(e: EstadoQuadro, s: number, dt: number, pulou: boolean, porSombra: (x: number, z: number, alto: number) => void): Enfeitado[] {
    return this.tecnicos.map(({ lado, b, de }) => {
      const p = b.raiz.position;
      const gesto = gestoDoTecnico(e, lado);
      const alvo = Math.atan2(mundoX(e.bola) - p.x, mundoZ(e.bola) - p.z);
      b.rumo += Math.atan2(Math.sin(alvo - b.rumo), Math.cos(alvo - b.rumo)) * (pulou ? 1 : 1 - Math.exp(-dt * 4));
      b.usarRosto(gesto === 'VIBRA' ? 'FELIZ' : 'SERIO');
      b.mover(poseDoTecnico(gesto, s, !!de.itens?.PRANCHETA || !!de.itens?.MAO), pulou ? 1 : 1 - Math.exp(-dt * 10));
      porSombra(p.x, p.z, b.atual.y);
      return { b, chaoParado: true, pecas: pecasDoTecnico(de.itens, { camisa: de.visual.camisa, detalhe: de.detalhe, doTime: de.doTime }, gesto) };
    });
  }

  /** Gol: a rede estufa, sobe confete e a torcida pula. */
  private festa(gol: ReturnType<Visao3D['haGol']>, calmo: boolean): void {
    for (const r of this.estadio.redes) {
      const a = r.malha.geometry.getAttribute('position') as THREE.BufferAttribute;
      const mexe = !!gol?.rede && gol.z === r.lado && gol.s < 1.6;
      if (!mexe && !r.malha.userData.mexida) continue;
      r.malha.userData.mexida = mexe;
      const v = a.array as Float32Array;
      v.set(r.base);
      if (mexe) {
        const forca = 1.35 * Math.exp(-gol.s * 2.1) * Math.cos(gol.s * 13);
        const { x, y } = this.bola.position;
        for (let k = 0; k < v.length; k += 3) if (Math.abs(v[k + 2]!) > FUNDO + 0.5) v[k + 2]! += r.lado * forca * Math.exp(-((v[k]! - x) ** 2 + (v[k + 1]! - y) ** 2) / 2.6);
      }
      a.needsUpdate = true;
    }
    for (const q of this.estadio.torcida) q.mover(gol?.s ?? 0, gol && !calmo ? gol.lado : null, gol ? suave(gol.s / 0.3) * (1 - suave((gol.s - gol.dura - 0.2) / (gol.dura < 2 ? 0.4 : 1))) : 0);
    this.confete.visible = !!gol && gol.confete !== null && gol.s < 3.2 && !calmo;
    if (!gol || gol.confete === null || !this.confete.visible) return;
    const { o } = this;
    for (let k = 0; k < CONFETES; k++) {
      if (!this.confete.userData.pintado) this.confete.setColorAt(k, new THREE.Color(['#f2b705', '#ffffff', '#3fae9a', '#d8322a'][k % 4]!));
      const x = (ruido(k, 1, 5) - 0.5) * 18 + Math.sin(gol.s * 3 + k) * 0.35;
      const chegou = Math.max(0.05, 1.8 + ruido(k, 3, 5) * 5 - gol.s * (1.1 + ruido(k, 4, 5)));
      o.position.set(x, chegou, gol.confete + gol.z * (4 - ruido(k, 2, 5) * 8));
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
  private efeito(gol: ReturnType<Visao3D['haGol']>, e: EstadoQuadro, enfeites: Enfeitado[]): void {
    const j = gol?.autor && gol.palco && gol.s < gol.palco.segura + 0.2 ? e.jogadores.find((x) => !x.saindo && x.slot.lado === gol.autor!.lado && x.slot.indice === gol.autor!.indice) : undefined;
    const b = j && this.bonecos.get(`${j.slot.lado}${j.ocupante ?? j.slot.indice}`);
    const grupos = b ? [{ b, pecas: pecasDaComemoracao(b.comemoracao, gol!.s, this.op.times[j!.slot.lado], comemoraEm(this.op.timeline.visualT5)) }, ...enfeites] : enfeites;
    this.aderecos.desenhar(grupos, this.qualidade !== 'BAIXA');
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
    return { x, y, escala: DISTANCIA_DE_REFERENCIA / d, visivel: !sumiu && !(this.abre > 0.3 && x < 0.42 && y > 0.14 && y < 0.35) && this.v.z < 1 && x > -0.1 && x < 1.1 && y > -0.05 && y < 1.05 };
  }

  /** Para medir: desenhos e triângulos do último quadro. */
  medidas(): { chamadas: number; triangulos: number; geometrias: number; texturas: number } {
    const { render, memory } = this.renderer.info;
    return { chamadas: render.calls, triangulos: render.triangles, geometrias: memory.geometries, texturas: memory.textures };
  }

  destruir(): void {
    this.estadio.parar();
    for (const b of this.bonecos.values()) b.destruir();
    this.juiz?.destruir();
    for (const { b } of this.tecnicos) b.destruir();
    this.aderecos.destruir();
    this.repeteco.destruir();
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

/** Pontos da fita do rastro (um a cada 0,03 s; no fogo, 0,045 s). */
const RASTRO = 9;
