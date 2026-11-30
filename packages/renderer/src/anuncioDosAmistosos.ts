/**
 * Reels dos Amistosos (ADR-0129): na véspera do primeiro Amistoso, conta a novidade. Nos dias da
 * Copa e do Mata-mata, quem está sem jogo oficial faz Amistoso: vale metade para a Habilidade,
 * paga metade das Moedas, não conta na Tabela, na Artilharia nem no Craque, e o cartão fica nele.
 * Narrado pelo Seu Dito, no estilo de cartelas dos outros anúncios.
 */
import { MOEDAS } from '@liga/shared';
import { cenario } from './cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharEscudo, plaquinha } from './desenho.js';
import type { Fala } from './narracao.js';
import { COLUNAS, COR, LINHAS, Pincel } from './pixel.js';
import type { Segmento } from './roteiro.js';
import { desenharEscudoDaLiga, veu } from './video.js';

/** O Narrador do Reels dos Amistosos: Seu Dito, como nos outros anúncios. */
export const NARRADOR_DOS_AMISTOSOS = 'DITO';

// ---------------------------------------------------------------- roteiro

export type CartelaAmistosos = 'ABERTURA' | 'QUEM' | 'VALE' | 'NAO_VALE' | 'ONDE' | 'CHAMADA';
export type SegmentoAmistosos = Segmento & { cartela: CartelaAmistosos };

const CARTELAS: readonly CartelaAmistosos[] = ['ABERTURA', 'QUEM', 'VALE', 'NAO_VALE', 'ONDE', 'CHAMADA'];
const DURACAO_BASE: Record<CartelaAmistosos, number> = { ABERTURA: 4.5, QUEM: 8, VALE: 9, NAO_VALE: 8, ONDE: 7, CHAMADA: 6 };
const CORTE = 0.3;

export class RoteiroAmistosos {
  readonly segmentos: SegmentoAmistosos[];
  readonly duracao: number;

  constructor(minimos: Record<number, { antes?: number }> = {}) {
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

  em(tBruto: number): { segmento: SegmentoAmistosos; indice: number; tempo: number; escurecer: number } {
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

// ---------------------------------------------------------------- narração

const TEXTO: Record<CartelaAmistosos, string> = {
  ABERTURA: 'Novidade no Varzeão da Mata: chegaram os Amistosos!',
  QUEM: 'Nos dias da Copa e do Mata-mata, todo time sem jogo oficial no dia entra em campo num Amistoso. Quem caiu na Copa ou ficou fora do Mata-mata continua jogando.',
  VALE: `O Amistoso vale pro seu jogador: as habilidades sobem pela metade, e cada gol dá ${MOEDAS.GOL_NO_AMISTOSO} moedas e cada assistência, ${MOEDAS.ASSISTENCIA_NO_AMISTOSO}. O palpite também vale.`,
  NAO_VALE: 'Mas não vale pontos: fica fora da tabela, da artilharia e do craque. E o cartão fica no Amistoso, ninguém sai suspenso.',
  ONDE: 'Tem ao vivo no site e no app, replay e reels de cada Amistoso, com a aba Amistosos em Jogos.',
  CHAMADA: 'Os primeiros já são amanhã. Bora pra resenha!',
};

export function narracaoDosAmistosos(roteiro: RoteiroAmistosos): Fala[] {
  return roteiro.segmentos.map((s, i): Fala => {
    const animado = s.cartela === 'ABERTURA' || s.cartela === 'CHAMADA';
    return { id: `amistosos-${i}`, texto: TEXTO[s.cartela], inicio: s.inicio + 0.35, limite: s.fim, tom: animado ? 'animado' : 'normal', segmento: i, parte: 'antes' };
  });
}

// ---------------------------------------------------------------- desenho

export interface OpcoesAmistosos {
  fonteDisplay?: string;
  fonteTexto?: string;
  escudo?: CanvasImageSource;
}

const VERDE = '#A5CF8E';
const VERMELHO = '#E0533D';
const suave = (f: number) => f * f * (3 - 2 * f);
const entre = (f: number, a: number, b: number) => suave(Math.min(1, Math.max(0, (f - a) / (b - a))));

export function desenharQuadroAmistosos(ctx: CanvasRenderingContext2D, roteiro: RoteiroAmistosos, tVideo: number, o: OpcoesAmistosos = {}): void {
  const pin = new Pincel(ctx);
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const q = roteiro.em(tVideo);
  const t = q.tempo;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cenario(), 0, 0, COLUNAS * pin.px, LINHAS * pin.px);
  veu(pin, 0.84);

  const titulo = (txt: string, y = 34) => {
    const a = entre(t, 0, 0.35);
    pin.ctx.globalAlpha = a;
    pin.tabua(COLUNAS / 2 - 118, y - (1 - a) * 8, 236, 34);
    pin.texto(txt, COLUNAS / 2, y + 17 - (1 - a) * 8, pin.caber(txt, 216, 24, display), display, COR.amarelo, { contorno: COR.contorno });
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
  /** Uma linha com marca (✓ verde ou ✗ vermelho), texto grande e explicação pequena. */
  const linhas = (lista: readonly [string, string, string, string][], y0: number, passo: number, de: number, intervalo: number) =>
    lista.forEach(([marca, cor, a, b], k) => {
      const y = y0 + k * passo;
      surge(entre(t, de + k * intervalo, de + 0.4 + k * intervalo), () => {
        pin.tabua(14, y, 242, passo - 8);
        pin.texto(marca, 36, y + (passo - 8) / 2 + 1, 22, display, cor, { contorno: COR.contorno });
        pin.texto(a, 58, y + (passo - 8) / 2 - 6, pin.caber(a, 190, 18, display), display, COR.amarelo, { alinhar: 'left', contorno: COR.contorno });
        pin.texto(b, 58, y + (passo - 8) / 2 + 14, pin.caber(b, 190, 11, texto, 700), texto, COR.placaSombra, { alinhar: 'left', peso: 700 });
      }, 8);
    });

  switch (q.segmento.cartela) {
    case 'ABERTURA': {
      if (o.escudo) surge(entre(t, 0, 0.5), () => desenharEscudoDaLiga(pin, o.escudo!, COLUNAS / 2, 96, 88));
      surge(entre(t, 0.4, 0.9), () => {
        pin.texto('Amistosos!', COLUNAS / 2, 190, pin.caber('Amistosos!', 240, 42, display), display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
      });
      surge(entre(t, 1.2, 1.7), () => {
        pin.placa(32, 226, 206, 40, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
        pin.texto('ninguém fica parado', COLUNAS / 2, 247, pin.caber('ninguém fica parado', 190, 17, display), display, COR.tinta);
      });
      break;
    }
    case 'QUEM': {
      titulo('Quem joga');
      // Dois Times "eliminados" se encontram num Amistoso.
      surge(entre(t, 0.4, 0.9), () => {
        pin.tabua(24, 90, 222, 92);
        desenharEscudo(pin, 'TAT', 44, 104, 2, { estrelas: false });
        desenharEscudo(pin, 'ARA', 182, 104, 2, { estrelas: false });
        pin.texto('×', COLUNAS / 2, 136, 22, display, COR.amarelo, { contorno: COR.contorno });
      });
      surge(entre(t, 1.0, 1.4), () => {
        pin.placa(COLUNAS / 2 - 44, 166, 88, 20, { fundo: COR.placa, sombra: COR.placaSombra, degrau: 2 });
        pin.texto('Amistoso', COLUNAS / 2, 176, 14, display, COR.tinta);
      });
      linhas(
        [
          ['✓', VERDE, 'Caiu na Copa?', 'joga Amistoso nos outros dias dela'],
          ['✓', VERDE, 'Fora do Mata-mata?', 'joga Amistoso na Semifinal e na Final'],
        ],
        214,
        66,
        1.8,
        1.6,
      );
      break;
    }
    case 'VALE': {
      titulo('O que vale');
      linhas(
        [
          ['✓', VERDE, 'Habilidade sobe', 'pela metade do jogo oficial'],
          ['✓', VERDE, `Gol: ${MOEDAS.GOL_NO_AMISTOSO} Moedas`, `assistência: ${MOEDAS.ASSISTENCIA_NO_AMISTOSO} · sem Salário a mais`],
          ['✓', VERDE, 'Palpite vale', 'no site, como nos outros jogos'],
        ],
        92,
        78,
        0.8,
        2.2,
      );
      break;
    }
    case 'NAO_VALE': {
      titulo('O que não vale');
      linhas(
        [
          ['✗', VERMELHO, 'Pontos na Tabela', 'Amistoso fica fora da tabela'],
          ['✗', VERMELHO, 'Artilharia e Craque', 'nem Seleção da Rodada'],
          ['✗', VERMELHO, 'Suspensão', 'o cartão fica no Amistoso'],
        ],
        92,
        78,
        0.7,
        1.8,
      );
      break;
    }
    case 'ONDE': {
      titulo('Onde ver');
      linhas(
        [
          ['▶', COR.amarelo, 'Ao Vivo', 'no site e no App, com Replay'],
          ['▶', COR.amarelo, 'Reels de cada um', 'melhores momentos aqui no perfil'],
          ['▶', COR.amarelo, 'Aba Amistosos', 'em Jogos, no site e no App'],
        ],
        92,
        78,
        0.6,
        1.6,
      );
      break;
    }
    case 'CHAMADA': {
      const a = entre(t, 0, 0.5);
      pin.ctx.globalAlpha = a;
      pin.texto('Começa amanhã!', COLUNAS / 2, 64, pin.caber('Começa amanhã!', 240, 32, display), display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
      pin.ctx.globalAlpha = 1;
      surge(entre(t, 0.5, 0.9), () => {
        pin.tabua(24, 96, 222, 44);
        plaquinha(pin, 50, 103, 28, 30, '⚽', display);
        pin.texto('nos dias da Copa', 150, 119, pin.caber('nos dias da Copa', 150, 15, display), display, '#FFFFFF', { contorno: COR.contorno });
      });
      surge(entre(t, 1.2, 1.6), () => {
        pin.tabua(24, 160, 222, 44);
        pin.texto('@varzeao_da_mata', COLUNAS / 2, 183, pin.caber('@varzeao_da_mata', 200, 16, display), display, '#FFFFFF', { contorno: COR.contorno });
      });
      if (o.escudo) surge(entre(t, 1.8, 2.4), () => desenharEscudoDaLiga(pin, o.escudo!, COLUNAS / 2, 290, 90));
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
