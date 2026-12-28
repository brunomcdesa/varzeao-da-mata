/**
 * Roteiro dos Reels feitos de cartelas (anúncios, Resumo, Abertura, Fim de Temporada...): uma tela
 * depois da outra, com um corte rápido em preto entre elas. Cada Reels só diz quais cartelas tem e
 * quanto dura cada uma; a conta do tempo mora aqui.
 */
import type { Segmento } from './roteiro.js';

/** O tempo que a fala de cada segmento pede (saída de `exigenciasDaNarracao`). */
export type MinimosDaNarracao = Record<number, { antes?: number }>;

/** Duração do corte em preto entre duas cartelas (s). */
const CORTE = 0.3;
/** Folga depois da fala, para a imagem respirar antes do corte (s). */
const FOLGA_DA_FALA = 0.6;

export interface QuadroDeCartela<S extends Segmento> {
  segmento: S;
  indice: number;
  /** Segundos desde o começo do segmento. */
  tempo: number;
  /** De 0 a 1 dentro do segmento. */
  progresso: number;
  /** Quanto escurecer a tela (0 a 1): o corte entre duas cartelas. */
  escurecer: number;
}

/** Segmentos em sequência, com o corte em preto entre eles. */
export class RoteiroEmSequencia<S extends Segmento> {
  readonly duracao: number;

  constructor(readonly segmentos: readonly S[]) {
    this.duracao = segmentos.at(-1)?.fim ?? 0;
  }

  totalQuadros(fps: number): number {
    return Math.ceil(this.duracao * fps);
  }

  em(tBruto: number): QuadroDeCartela<S> {
    const t = Math.min(Math.max(tBruto, 0), this.duracao - 1e-9);
    const indice = Math.max(0, this.segmentos.findIndex((s) => t < s.fim));
    const segmento = this.segmentos[indice]!;
    const tempo = t - segmento.inicio;
    const meio = CORTE / 2;
    const entrada = indice === 0 || this.emendaComOProximo(indice - 1) ? 1 : Math.min(1, tempo / meio);
    const saida = indice === this.segmentos.length - 1 || this.emendaComOProximo(indice) ? 1 : Math.min(1, (segmento.fim - t) / meio);
    return { segmento, indice, tempo, progresso: tempo / (segmento.fim - segmento.inicio), escurecer: 1 - Math.min(entrada, saida) };
  }

  /** O segmento `indice` passa para o seguinte sem escurecer? */
  protected emendaComOProximo(_indice: number): boolean {
    return false;
  }
}

/** Põe os itens em fila no tempo: cada um dura o que `duracaoDe` disser. */
export function emSequencia<T, S extends Segmento>(itens: readonly T[], duracaoDe: (item: T, indice: number) => number, montar: (item: T, tempo: { inicio: number; fim: number }) => S): S[] {
  let cursor = 0;
  return itens.map((item, i) => {
    const inicio = cursor;
    cursor += duracaoDe(item, i);
    return montar(item, { inicio, fim: cursor });
  });
}

export type SegmentoDeCartela<C extends string> = Segmento & { cartela: C };

/** Um Reels com uma cartela por segmento; cada cartela estica até a fala dela caber. */
export class RoteiroDeCartelas<C extends string> extends RoteiroEmSequencia<SegmentoDeCartela<C>> {
  constructor(cartelas: readonly C[], duracaoBase: Record<C, number>, minimos: MinimosDaNarracao = {}) {
    super(
      emSequencia(
        cartelas,
        (cartela, i) => Math.max(duracaoBase[cartela], (minimos[i]?.antes ?? 0) + FOLGA_DA_FALA),
        (cartela, tempo) => ({ tipo: 'ABERTURA', cartela, ...tempo }),
      ),
    );
  }
}

/** Escurece a tela inteira: o corte entre as cartelas. */
export function escurecerTela(ctx: CanvasRenderingContext2D, quanto: number): void {
  if (quanto <= 0) return;
  ctx.save();
  ctx.globalAlpha = quanto;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}
