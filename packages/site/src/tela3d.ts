/**
 * A Visão 3D dentro da transmissão: um canvas do WebGL embaixo do canvas de sempre, que passa a levar só
 * nomes, placar e letreiros. Se o aparelho não der conta, a transmissão volta sozinha ao 2D.
 */
import { Ritmo, coresPara3D, desenharPorCimaDo3D, lugarDoSeguido, visualDoJogador, type Timeline } from '@liga/renderer';
import type { Visao3D } from '@liga/renderer/visao3d';
import { carregarVisao3d } from './carregarVisao3d.js';

const CHAVE = 'varzeao:visao';
/** O 2D desenha 2 pontos por pixel da arte; por cima do 3D os nomes pequenos pedem 3. */
const TELA = { d2: 540, d3: 810 };

const LETRAS = ['400 40px "Jersey 10"', '600 40px "Pixelify Sans"'];

export function prefere3d(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '3D';
  } catch {
    return false;
  }
}

export function guardarPreferencia(sim: boolean): void {
  try {
    localStorage.setItem(CHAVE, sim ? '3D' : '2D');
  } catch {
    // Navegação privada: vale só para esta visita.
  }
}

/** O aparelho desenha em 3D? Sem isso a chave 2D | 3D nem aparece. */
export function temWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export type Recado = 'CARREGANDO' | 'PRONTO' | 'FALHOU' | 'LENTO';
type OpcoesDoQuadro = Parameters<typeof desenharPorCimaDo3D>[4];

export class Tela3D {
  private visao: Visao3D | null = null;
  private tela: HTMLCanvasElement | null = null;
  private ritmo = new Ritmo();
  private medidor: ResizeObserver | null = null;
  private antes = 0;
  /** Muda a cada liga/desliga: um carregamento que chega atrasado é descartado. */
  private pedido = 0;
  ligada = false;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly timeline: Timeline, private readonly opcoes: () => OpcoesDoQuadro, private readonly avisar: (r: Recado) => void) {}

  async ligar(): Promise<void> {
    if (this.ligada) return;
    this.ligada = true;
    const pedido = ++this.pedido;
    this.avisar('CARREGANDO');
    try {
      // Placas e números são desenhados uma vez só: a letra tem que estar pronta antes.
      const [Motor] = await Promise.all([carregarVisao3d(), ...LETRAS.map((l) => document.fonts.load(l))]);
      if (pedido !== this.pedido) return;
      const tela = document.createElement('canvas');
      tela.className = 'tela-3d';
      tela.setAttribute('aria-hidden', 'true');
      tela.addEventListener('webglcontextlost', () => {
        if (this.tela === tela) this.desistir('FALHOU');
      });
      const { timeline } = this;
      const { times } = timeline.resultado;
      this.visao = new Motor(tela, { timeline, times, ...coresPara3D(timeline, this.opcoes()), visualDoTorcedor: (time, nome) => visualDoJogador(time, 'MEI', nome) });
      this.tela = tela;
      this.canvas.before(tela);
      this.canvas.classList.add('sobre-3d');
      this.tamanho(TELA.d3);
      this.ritmo = new Ritmo();
      this.antes = 0;
      this.medidor = new ResizeObserver(() => this.encaixar());
      this.medidor.observe(this.canvas);
      this.encaixar();
      this.avisar('PRONTO');
    } catch (e) {
      if (pedido !== this.pedido) return;
      console.warn('Visão 3D não abriu', e);
      this.desistir('FALHOU');
    }
  }

  desligar(): void {
    this.pedido++;
    this.ligada = false;
    this.medidor?.disconnect();
    const { tela, visao } = this;
    this.tela = this.visao = this.medidor = null;
    visao?.destruir();
    tela?.remove();
    if (tela) {
      this.canvas.classList.remove('sobre-3d');
      this.tamanho(TELA.d2);
    }
  }

  /** Desenha o quadro em 3D. `false` = o 2D cuida deste (carregando, disputa de pênaltis…). */
  desenhar(ctx: CanvasRenderingContext2D, t: number, agora: number): boolean {
    const { visao, timeline } = this;
    // A disputa de pênaltis ainda é só do 2D.
    if (!visao || t > timeline.duracaoDoJogo) {
      this.antes = 0;
      return false;
    }
    if (this.antes) {
      const mudou = this.ritmo.quadro(agora - this.antes);
      if (mudou === 'BAIXOU') visao.usarQualidade(this.ritmo.qualidade);
      if (mudou === 'DESISTE') {
        this.desistir('LENTO');
        return false;
      }
    }
    this.antes = agora;
    const o = this.opcoes();
    const e = timeline.estado(t);
    visao.desenhar(e, t, { seguido: o.seguindo ? lugarDoSeguido(timeline, t, o.seguindo) : null, semMovimento: o.semMovimento ?? false });
    desenharPorCimaDo3D(ctx, timeline, t, e, o, (p, alto) => visao.naTela(p, alto));
    return true;
  }

  private desistir(r: Recado): void {
    this.desligar();
    this.avisar(r);
  }

  private tamanho(largura: number): void {
    this.canvas.width = largura;
    this.canvas.height = (largura * 16) / 9;
  }

  private encaixar(): void {
    const { canvas, tela } = this;
    if (!tela || !canvas.offsetWidth) return;
    Object.assign(tela.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.offsetWidth}px`, height: `${canvas.offsetHeight}px` });
    this.visao?.ajustar(canvas.offsetWidth);
  }
}
