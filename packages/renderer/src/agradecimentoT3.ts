import { TIMES_FUNDADORES, type Posicao, type TimeId } from '@liga/shared';
import { NARRADOR_DO_AGRADECIMENTO } from './agradecimentoT1.js';
import { boneco, uniforme } from './apresentacao.js';
import { cenario } from './cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO } from './desenho.js';
import { ALTURA_ESCUDO, LARGURA_ESCUDO, escudo as escudoDoTime } from './escudos.js';
import type { Fala } from './narracao.js';
import { COLUNAS, COR, LINHAS, Pincel } from './pixel.js';
import type { Segmento } from './roteiro.js';
import type { Pose } from './sprites.js';
import { desenharEscudoDaLiga, veu } from './video.js';

export { NARRADOR_DO_AGRADECIMENTO };

export interface DadosDoAgradecimentoT3 {
  /** Jogadores que entraram em campo na Temporada 3. */
  jogadores: number;
  /** Partidas jogadas na Temporada 3, incluindo a Copa. */
  jogos: number;
  /** Gols da Temporada 3, sem os pênaltis da disputa. */
  gols: number;
  /** Times que disputaram a Temporada 3. */
  times: readonly TimeId[];
}

export type CartelaAgradecimentoT3 = 'ABERTURA' | 'NUMEROS' | 'OBRIGADO' | 'T4';
export type SegmentoAgradecimentoT3 = Segmento & { cartela: CartelaAgradecimentoT3 };

const CARTELAS: readonly CartelaAgradecimentoT3[] = ['ABERTURA', 'NUMEROS', 'OBRIGADO', 'T4'];
const DURACAO_BASE: Record<CartelaAgradecimentoT3, number> = { ABERTURA: 5.5, NUMEROS: 8, OBRIGADO: 8.5, T4: 8 };
const CORTE = 0.3;

export class RoteiroAgradecimentoT3 {
  readonly segmentos: SegmentoAgradecimentoT3[];
  readonly duracao: number;

  constructor(
    readonly dados: DadosDoAgradecimentoT3,
    minimos: Record<number, { antes?: number }> = {},
  ) {
    let cursor = 0;
    this.segmentos = CARTELAS.map((cartela, i) => {
      const inicio = cursor;
      cursor += Math.max(DURACAO_BASE[cartela], (minimos[i]?.antes ?? 0) + 0.6);
      return { tipo: 'ABERTURA', cartela, inicio, fim: cursor };
    });
    this.duracao = cursor;
  }

  totalQuadros(fps: number): number {
    return Math.ceil(this.duracao * fps);
  }

  em(tBruto: number): { segmento: SegmentoAgradecimentoT3; indice: number; tempo: number; escurecer: number } {
    const t = Math.min(Math.max(tBruto, 0), this.duracao - 1e-9);
    const indice = Math.max(0, this.segmentos.findIndex((s) => t < s.fim));
    const segmento = this.segmentos[indice]!;
    const tempo = t - segmento.inicio;
    const meio = CORTE / 2;
    const entrada = indice === 0 ? 1 : Math.min(1, tempo / meio);
    const saida = indice === this.segmentos.length - 1 ? 1 : Math.min(1, (segmento.fim - t) / meio);
    return { segmento, indice, tempo, escurecer: 1 - Math.min(entrada, saida) };
  }
}

export function narracaoDoAgradecimentoT3(roteiro: RoteiroAgradecimentoT3): Fala[] {
  const d = roteiro.dados;
  const texto: Record<CartelaAgradecimentoT3, string> = {
    ABERTURA: 'Acabou a temporada três do Varzeão da Mata! Muito obrigado!',
    NUMEROS: `Foram ${d.jogadores} jogadores em campo, ${d.jogos} jogos e ${d.gols} gols, tudo nos comentários de vocês.`,
    OBRIGADO: 'Obrigado a cada um que comentou, confirmou Presença, palpitou, escolheu a Formação e torceu pelo seu Time. A Liga é de vocês.',
    T4: 'E a temporada quatro vem aí: onze em campo, novas posições e formações. Vem jogar com a gente!',
  };
  return roteiro.segmentos.map((s, i): Fala => {
    const animado = s.cartela === 'ABERTURA' || s.cartela === 'T4';
    return { id: `agradecimento-t3-${i}`, texto: texto[s.cartela], inicio: s.inicio + 0.35, limite: s.fim, tom: animado ? 'animado' : 'normal', segmento: i, parte: 'antes' };
  });
}

export interface OpcoesAgradecimentoT3 {
  fonteDisplay?: string;
  fonteTexto?: string;
  escudo?: CanvasImageSource;
}

const VERDE = '#A5CF8E';
const suave = (f: number) => f * f * (3 - 2 * f);
const entre = (f: number, a: number, b: number) => suave(Math.min(1, Math.max(0, (f - a) / (b - a))));
const POSICAO_DA_FILA: readonly Posicao[] = ['ATA', 'MEI', 'ZAG', 'GOL', 'ATA', 'MEI', 'ZAG', 'ATA'];

export function desenharQuadroAgradecimentoT3(ctx: CanvasRenderingContext2D, roteiro: RoteiroAgradecimentoT3, tVideo: number, o: OpcoesAgradecimentoT3 = {}): void {
  const pin = new Pincel(ctx);
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const q = roteiro.em(tVideo);
  const d = roteiro.dados;
  const t = q.tempo;
  const passo = Math.floor(tVideo * 4);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cenario(), 0, 0, COLUNAS * pin.px, LINHAS * pin.px);
  veu(pin, 0.84);

  const titulo = (txt: string) => {
    const a = entre(t, 0, 0.35);
    pin.ctx.globalAlpha = a;
    pin.tabua(COLUNAS / 2 - 118, 26 - (1 - a) * 8, 236, 34);
    pin.texto(txt, COLUNAS / 2, 43 - (1 - a) * 8, pin.caber(txt, 216, 24, display), display, COR.amarelo, { contorno: COR.contorno });
    pin.ctx.globalAlpha = 1;
  };
  const surge = (a: number, desenhar: () => void, dy = 10) => {
    if (a <= 0) return;
    pin.ctx.save();
    pin.ctx.globalAlpha *= a;
    pin.ctx.translate(0, (1 - a) * dy * pin.px);
    desenhar();
    pin.ctx.restore();
  };
  const corre = (k: number): Pose => ((passo + k) % 2 ? 'FRENTE_CORRE_A' : 'FRENTE_CORRE_B');
  const filaDosTimes = (y: number, escala: number) => {
    const largura = 12 * escala;
    const vao = (COLUNAS - 16 - TIMES_FUNDADORES.length * largura) / (TIMES_FUNDADORES.length - 1);
    TIMES_FUNDADORES.forEach((time, k) => {
      const pos = POSICAO_DA_FILA[k]!;
      const salto = (passo + k) % 4 === 0 ? 2 : 0;
      boneco(pin, pos === 'GOL' ? 'FRENTE_PARADO' : corre(k), uniforme(time, pos, `agradecimento-t3-${k}`), 8 + k * (largura + vao), y - salto, escala);
    });
  };
  const escudoDe = (time: TimeId, cx: number, y: number, escala: number) => {
    pin.ctx.imageSmoothingEnabled = false;
    pin.ctx.drawImage(escudoDoTime(time), Math.round((cx - (LARGURA_ESCUDO * escala) / 2) * pin.px), Math.round(y * pin.px), LARGURA_ESCUDO * escala * pin.px, ALTURA_ESCUDO * escala * pin.px);
  };
  const conta = (valor: number, de: number, dur = 1.2) => String(Math.round(valor * Math.min(1, Math.max(0, (t - de) / dur))));

  switch (q.segmento.cartela) {
    case 'ABERTURA': {
      if (o.escudo) surge(entre(t, 0, 0.5), () => desenharEscudoDaLiga(pin, o.escudo!, COLUNAS / 2, 92, 82));
      surge(entre(t, 0.4, 0.9), () => {
        pin.texto('Fim da', COLUNAS / 2, 168, 34, display, COR.placa, { contorno: COR.contorno, espessura: 1.5 });
        pin.texto('Temporada 3', COLUNAS / 2, 208, pin.caber('Temporada 3', 240, 46, display), display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
      });
      surge(entre(t, 1.2, 1.7), () => filaDosTimes(254, 2.5));
      surge(entre(t, 2.0, 2.5), () => {
        const pulso = 1 + 0.04 * Math.sin(t * 6);
        pin.texto('OBRIGADO!', COLUNAS / 2, 354, 40 * pulso, display, '#FFFFFF', { contorno: COR.contorno, espessura: 1.5 });
      });
      break;
    }
    case 'NUMEROS': {
      titulo('A Temporada 3 em números');
      const linhas: [string, number, string][] = [
        ['Jogadores em campo', d.jogadores, 'A Liga é de vocês'],
        ['Jogos', d.jogos, 'Copa e Liga'],
        ['Gols', d.gols, 'cada um narrado'],
      ];
      linhas.forEach(([nome, valor, apoio], k) => {
        const y = 92 + k * 96;
        const de = 0.5 + k * 1.4;
        surge(entre(t, de, de + 0.4), () => {
          pin.tabua(14, y, 242, 84);
          pin.texto(nome, 30, y + 26, pin.caber(nome, 150, 18, display), display, COR.placa, { alinhar: 'left', contorno: COR.contorno });
          pin.texto(apoio, 30, y + 54, pin.caber(apoio, 140, 14, display), display, COR.placaSombra, { alinhar: 'left' });
          pin.texto(conta(valor, de + 0.2), 240, y + 44, pin.caber(String(valor), 80, 40, display), display, COR.amarelo, { alinhar: 'right', contorno: COR.contorno, espessura: 1.5 });
        }, 12);
      });
      surge(entre(t, 5.0, 5.4), () => pin.texto('Tudo nos comentários de vocês', COLUNAS / 2, 398, 13, texto, VERDE, { peso: 700 }));
      break;
    }
    case 'OBRIGADO': {
      surge(entre(t, 0, 0.5), () => {
        const pulso = 1 + 0.03 * Math.sin(t * 5);
        pin.texto('Muito', COLUNAS / 2, 62, 36, display, COR.placa, { contorno: COR.contorno, espessura: 1.5 });
        pin.texto('obrigado!', COLUNAS / 2, 104, 48 * pulso, display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
      });
      surge(entre(t, 0.8, 1.3), () => {
        pin.tabua(14, 134, 242, 112);
        const frases = ['A cada um que comentou,', 'confirmou Presença, palpitou,', 'escolheu a Formação e torceu', 'pelo seu Time.'];
        frases.forEach((f, k) => pin.texto(f, COLUNAS / 2, 158 + k * 22, pin.caber(f, 222, 14, texto, 700), texto, COR.placa, { peso: 700 }));
      });
      const colunas = 4;
      const espaco = d.times.length > 12 ? 58 : 66;
      d.times.forEach((time, k) => {
        const col = k % colunas;
        const lin = Math.floor(k / colunas);
        surge(entre(t, 2.2 + k * 0.08, 2.6 + k * 0.08), () => escudoDe(time, COLUNAS / 2 + (col - (Math.min(d.times.length, colunas) - 1) / 2) * espaco, 276 + lin * 34, 1.4), 8);
      });
      surge(entre(t, 5.4, 5.8), () => pin.texto('A Liga é de vocês', COLUNAS / 2, 430, 15, display, VERDE, { contorno: COR.contorno }));
      break;
    }
    case 'T4': {
      titulo('A Temporada 4 vem aí');
      surge(entre(t, 0.5, 0.9), () => {
        const pulso = 1 + 0.04 * Math.sin(t * 6);
        pin.texto('11', COLUNAS / 2, 140, 124 * pulso, display, COR.amarelo, { contorno: COR.contorno, espessura: 2 });
        pin.texto('EM CAMPO', COLUNAS / 2, 228, 30, display, COR.placa, { contorno: COR.contorno });
      });
      surge(entre(t, 1.8, 2.2), () => {
        pin.tabua(14, 292, 242, 76);
        pin.texto('Novas Posições', COLUNAS / 2, 319, 20, display, COR.placa, { contorno: COR.contorno });
        pin.texto('e Formações', COLUNAS / 2, 346, 20, display, COR.placa, { contorno: COR.contorno });
      });
      if (o.escudo) surge(entre(t, 2.7, 3.2), () => desenharEscudoDaLiga(pin, o.escudo!, COLUNAS / 2, 402, 56));
      break;
    }
  }

  if (q.escurecer > 0) {
    ctx.save();
    ctx.globalAlpha = q.escurecer;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
}
