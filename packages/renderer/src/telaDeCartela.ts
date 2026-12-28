/**
 * O que toda cartela nova precisa: fundo do campinho, título na tábua, entrada suave, escudos e
 * bonecos. Os Reels desenham só o conteúdo (Fim da Temporada e Abertura da Temporada, ADR-0225).
 */
import { IDENTIDADE, type Posicao, type TimeId } from '@liga/shared';
import { boneco, entre, uniforme } from './apresentacao.js';
import { cenario } from './cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO } from './desenho.js';
import { ALTURA_ESCUDO, LARGURA_ESCUDO, desenharEstrelaSolta, escudo as escudoDoTime } from './escudos.js';
import { COLUNAS, COR, LINHAS, Pincel } from './pixel.js';
import { desenharEscudoDaLiga, veu } from './video.js';

/** Desenho pronto do `escudos.ts` para uma estrela fora do escudo. */
export type TipoDeEstrela = Parameters<typeof desenharEstrelaSolta>[1];

export const MEIO = COLUNAS / 2;
export const VERDE = '#A5CF8E';
const POSICAO_NA_FILA: readonly Posicao[] = ['ATA', 'MEI', 'ZAG', 'GOL', 'ATA', 'MEI', 'ZAG', 'ATA', 'LAT', 'VOL'];

export class TelaDeCartela {
  readonly pin: Pincel;

  /** `t`: segundos desde o começo da cartela. `tVideo`: segundos do vídeo (o passo dos bonecos). */
  constructor(
    ctx: CanvasRenderingContext2D,
    readonly t: number,
    readonly tVideo: number,
    private readonly escudoDaLiga?: CanvasImageSource,
  ) {
    this.pin = new Pincel(ctx);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cenario(), 0, 0, COLUNAS * this.pin.px, LINHAS * this.pin.px);
    veu(this.pin, 0.84);
  }

  /** Aparece entre `de` e `de + dur`, subindo `dy` pixels. */
  surge(de: number, desenhar: () => void, { dur = 0.4, dy = 10 } = {}): void {
    const a = entre(this.t, de, de + dur);
    if (a <= 0) return;
    const { ctx, px } = this.pin;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(0, Math.round((1 - a) * dy) * px);
    desenhar();
    ctx.restore();
  }

  titulo(txt: string): void {
    this.surge(0, () => {
      this.pin.tabua(MEIO - 118, 26, 236, 34);
      this.display(txt, 43, 24, { largura: 216, cor: COR.amarelo });
    }, { dur: 0.35, dy: -8 });
  }

  /** Texto grande com contorno, que encolhe até caber. */
  display(txt: string, y: number, tamanho: number, o: { x?: number; largura?: number; cor?: string; alinhar?: CanvasTextAlign; espessura?: number; cabe?: string } = {}): void {
    this.pin.texto(txt, o.x ?? MEIO, y, this.pin.caber(o.cabe ?? txt, o.largura ?? 240, tamanho, FONTE_DISPLAY), FONTE_DISPLAY, o.cor ?? COR.placa, {
      contorno: COR.contorno,
      ...(o.alinhar ? { alinhar: o.alinhar } : {}),
      ...(o.espessura ? { espessura: o.espessura } : {}),
    });
  }

  /** Texto corrido, que encolhe até caber. */
  texto(txt: string, y: number, tamanho: number, o: { x?: number; largura?: number; cor?: string; alinhar?: CanvasTextAlign } = {}): void {
    this.pin.texto(txt, o.x ?? MEIO, y, this.pin.caber(txt, o.largura ?? 226, tamanho, FONTE_TEXTO, 700), FONTE_TEXTO, o.cor ?? COR.placa, { peso: 700, ...(o.alinhar ? { alinhar: o.alinhar } : {}) });
  }

  /** Número que conta de 0 até `valor`, a partir de `de`. */
  conta(valor: number, de: number, dur = 1.2): string {
    return milhar(Math.round(valor * Math.min(1, Math.max(0, (this.t - de) / dur))));
  }

  /** Crescer e encolher de leve, para o que chama a atenção. */
  pulso(forca = 0.04): number {
    return 1 + forca * Math.sin(this.t * 6);
  }

  escudo(time: TimeId, cx: number, y: number, escala: number): void {
    const { ctx, px } = this.pin;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(escudoDoTime(time), Math.round((cx - (LARGURA_ESCUDO * escala) / 2) * px), Math.round(y * px), LARGURA_ESCUDO * escala * px, ALTURA_ESCUDO * escala * px);
  }

  escudoGrandeDaLiga(y: number, tamanho: number): void {
    if (this.escudoDaLiga) desenharEscudoDaLiga(this.pin, this.escudoDaLiga, MEIO, y, tamanho);
  }

  estrela(tipo: TipoDeEstrela, x: number, y: number, escala = 1.4): void {
    desenharEstrelaSolta(this.pin.ctx as CanvasRenderingContext2D, tipo, x * this.pin.px, y * this.pin.px, escala * this.pin.px);
  }

  /** Escudos em grade, entrando um a um. */
  grade(times: readonly TimeId[], y: number, o: { colunas: number; passoX: number; passoY: number; escala: number; de: number; nomes?: boolean }): void {
    times.forEach((time, k) => {
      const naLinha = Math.min(o.colunas, times.length - Math.floor(k / o.colunas) * o.colunas);
      const cx = MEIO + ((k % o.colunas) - (naLinha - 1) / 2) * o.passoX;
      const yy = y + Math.floor(k / o.colunas) * o.passoY;
      this.surge(o.de + k * 0.07, () => {
        this.escudo(time, cx, yy, o.escala);
        if (o.nomes) this.texto(IDENTIDADE[time].sigla, yy + ALTURA_ESCUDO * o.escala + 7, 9, { x: cx, largura: o.passoX - 2 });
      }, { dy: 8 });
    });
  }

  /** Um boneco de cada Time, lado a lado, correndo no lugar. */
  fila(times: readonly TimeId[], y: number, escala: number): void {
    const passo = Math.floor(this.tVideo * 4);
    const largura = 12 * escala;
    const vao = times.length > 1 ? (COLUNAS - 16 - times.length * largura) / (times.length - 1) : 0;
    times.forEach((time, k) => {
      const pos = POSICAO_NA_FILA[k % POSICAO_NA_FILA.length]!;
      const pose = pos === 'GOL' ? 'FRENTE_PARADO' : (passo + k) % 2 ? 'FRENTE_CORRE_A' : 'FRENTE_CORRE_B';
      boneco(this.pin, pose, uniforme(time, pos, `fila-${time}-${k}`), Math.round(8 + k * (largura + vao)), y - ((passo + k) % 4 === 0 ? 2 : 0), escala);
    });
  }
}

/** "1151" → "1.151". */
export const milhar = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
