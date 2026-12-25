/**
 * Reels que explica o Mundial da Mata (ADR-0211): quem joga, quem já está garantido e as vagas em
 * aberto, a chave e os dias, quem pode entrar em campo e os prêmios. Os Times e os dias vêm do banco
 * na hora de gravar (`dadosDaExplicacaoDoMundial`, no worker); pesos e prêmios, das regras.
 * Narrado pelo Seu Dito, no estilo de cartelas dos outros anúncios.
 */
import { FALA_DO_TIME, MOEDAS, NOME_DO_PREMIO_DO_MUNDIAL, PONTOS_DO_TITULO, rodadaDoMundial, nomeDaFaseDoMundial, type PremioDoMundial, type TimeId, type TituloDoMundial } from '@liga/shared';
import { boneco, entre, lista, uniforme } from './apresentacao.js';
import { cenario } from './cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharEscudo, plaquinha } from './desenho.js';
import { desenharEstrelaSolta } from './escudos.js';
import type { Fala } from './narracao.js';
import { COLUNAS, COR, LINHAS, Pincel } from './pixel.js';
import type { Segmento } from './roteiro.js';
import { desenharEscudoDaLiga, veu } from './video.js';

export const NARRADOR_DA_EXPLICACAO_DO_MUNDIAL = 'DITO';

export interface DadosDaExplicacaoDoMundial {
  edicao: number;
  /** A última Temporada do ciclo (a que está em jogo). */
  temporada: number;
  /** Times que já têm Título no ciclo, em ordem de ranking. */
  garantidos: { time: TimeId; pontos: number; titulos: TituloDoMundial[] }[];
  /** Séries da Temporada em jogo que ainda vão ter campeão. */
  emAberto: ('A' | 'B')[];
  /** Vagas da chave (4, 8, 16...). */
  vagas: number;
  /** Primeiro dia do Mundial, YYYY-MM-DD; uma fase por dia. */
  comeca: string;
  /** Dia do jogo que decide a Série A da Temporada em jogo: até o Corte dele, a Inscrição vale para o Mundial. */
  decisao: string;
}

type TipoDeEstrela = Parameters<typeof desenharEstrelaSolta>[1];
const ESTRELA_DO_TITULO: Record<TituloDoMundial, TipoDeEstrela> = { SUPERCOPA: 'supercopa', A: 'ouro', COPA: 'bronze', B: 'prata' };
const NOME_DO_TITULO: Record<TituloDoMundial, string> = { SUPERCOPA: 'Supercopa', A: 'Série A', COPA: 'Copa', B: 'Série B' };
const TITULOS: readonly TituloDoMundial[] = ['SUPERCOPA', 'A', 'COPA', 'B'];
const PREMIOS: readonly [PremioDoMundial, string][] = [
  ['CHUTEIRA', 'mais gols'],
  ['GARCOM', 'mais assistências'],
  ['MURALHA', 'mais desarmes e bloqueios'],
  ['LUVA', 'menos gols sofridos por jogo'],
];

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** O dia `n` dias depois de `dia`, escrito ("sexta, 01/01") e falado ("sexta-feira, primeiro de janeiro"). */
export function diaDoMundial(dia: string, n = 0): { escrito: string; falado: string } {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  const x = new Date(Date.UTC(a, m - 1, d + n, 12));
  const semana = SEMANA[x.getUTCDay()]!;
  const doMes = x.getUTCDate();
  return {
    escrito: `${semana}, ${String(doMes).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}`,
    falado: `${semana}${['domingo', 'sábado'].includes(semana) ? '' : '-feira'}, ${doMes === 1 ? 'primeiro' : doMes} de ${MESES[x.getUTCMonth()]!}`,
  };
}

/** As fases da chave, uma por dia: Quartas, Semifinal, Final. */
export function fasesDoMundial(d: Pick<DadosDaExplicacaoDoMundial, 'vagas' | 'comeca'>): { nome: string; dia: string; falado: string }[] {
  const fases: { nome: string; dia: string; falado: string }[] = [];
  for (let v = d.vagas; v >= 2; v /= 2) {
    const dia = diaDoMundial(d.comeca, fases.length);
    const nome = nomeDaFaseDoMundial(rodadaDoMundial(v));
    fases.push({ nome: nome === 'Semifinal' ? 'Semifinais' : nome, dia: dia.escrito, falado: dia.falado });
  }
  return fases;
}

// ---------------------------------------------------------------- roteiro

export type CartelaDoMundial = 'ABERTURA' | 'QUEM' | 'TIMES' | 'CHAVE' | 'ELENCO' | 'PREMIOS' | 'CHAMADA';
export type SegmentoDoMundial = Segmento & { cartela: CartelaDoMundial };

const CARTELAS: readonly CartelaDoMundial[] = ['ABERTURA', 'QUEM', 'TIMES', 'CHAVE', 'ELENCO', 'PREMIOS', 'CHAMADA'];
const DURACAO_BASE: Record<CartelaDoMundial, number> = { ABERTURA: 5, QUEM: 9, TIMES: 10, CHAVE: 9, ELENCO: 9, PREMIOS: 9, CHAMADA: 6 };
const CORTE = 0.3;

export class RoteiroExplicacaoDoMundial {
  readonly segmentos: SegmentoDoMundial[];
  readonly duracao: number;

  constructor(
    readonly dados: DadosDaExplicacaoDoMundial,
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

  em(tBruto: number): { segmento: SegmentoDoMundial; indice: number; tempo: number; escurecer: number } {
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

const NUMERO = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
const falado = (n: number) => NUMERO[n] ?? String(n);
const ordinal = (n: number) => ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto'][n] ?? `${n}º`;
const comArtigo = (t: TimeId) => `${FALA_DO_TIME[t].artigo} ${FALA_DO_TIME[t].curto}`;
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const seriesEmAberto = (d: DadosDaExplicacaoDoMundial) => (d.emAberto.length === 2 ? 'das Séries A e B' : `da Série ${d.emAberto[0]!}`);

export function narracaoDaExplicacaoDoMundial(roteiro: RoteiroExplicacaoDoMundial): Fala[] {
  const d = roteiro.dados;
  const fases = fasesDoMundial(d);
  const garantidos = `${d.garantidos.length === 1 ? 'Um time já está garantido' : `${maiuscula(falado(d.garantidos.length))} times já estão garantidos`}: ${lista(d.garantidos.map((g) => comArtigo(g.time)))}.`;
  const texto: Record<CartelaDoMundial, string> = {
    ABERTURA: `Vem aí o torneio mais raro do Varzeão: o ${ordinal(d.edicao)} Mundial da Mata!`,
    QUEM: 'Ele só acontece a cada quatro temporadas, e só entra time campeão. Cada título vale pontos no ranking: Supercopa vale quatro, Série A e Copa valem três, e Série B vale dois.',
    TIMES: `${garantidos}${d.emAberto.length ? ` Falta definir ${d.emAberto.length === 2 ? 'os campeões' : 'o campeão'} ${seriesEmAberto(d)} desta temporada, ${/^(sábado|domingo)/.test(diaDoMundial(d.decisao).falado) ? 'no' : 'na'} ${diaDoMundial(d.decisao).falado}.` : ''}`,
    CHAVE: `É mata-mata, em jogo único. Empatou, vai pros pênaltis. Começa ${/^(sábado|domingo)/.test(fases[0]!.falado) ? 'no' : 'na'} ${fases[0]!.falado}, uma fase por dia, e a Final é às seis da tarde.`,
    ELENCO: `Só joga quem estiver no elenco no fim da temporada ${falado(d.temporada)}. As transferências já fecharam, mas a inscrição continua aberta. Ainda não joga? Comenta entro, o time e a posição, até meia hora antes da Final da Série A.`,
    PREMIOS: 'O campeão leva a estrela branca, a mais rara de todas, e sessenta moedas pra quem jogou. E tem quatro prêmios individuais: Chuteira, Garçom, Muralha e Luva de Ouro.',
    CHAMADA: 'E aí, quem leva a primeira estrela branca? Comenta o seu palpite!',
  };
  if (d.edicao > 1) texto.CHAMADA = 'E aí, quem leva a estrela branca? Comenta o seu palpite!';
  return roteiro.segmentos.map((s, i): Fala => {
    const animado = s.cartela === 'ABERTURA' || s.cartela === 'CHAMADA';
    return { id: `explicacao-do-mundial-${i}`, texto: texto[s.cartela], inicio: s.inicio + 0.35, limite: s.fim, tom: animado ? 'animado' : 'normal', segmento: i, parte: 'antes' };
  });
}

// ---------------------------------------------------------------- desenho

export interface OpcoesExplicacaoDoMundial {
  fonteDisplay?: string;
  fonteTexto?: string;
  escudo?: CanvasImageSource;
}

export function desenharQuadroExplicacaoDoMundial(ctx: CanvasRenderingContext2D, roteiro: RoteiroExplicacaoDoMundial, tVideo: number, o: OpcoesExplicacaoDoMundial = {}): void {
  const pin = new Pincel(ctx);
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const q = roteiro.em(tVideo);
  const d = roteiro.dados;
  const t = q.tempo;
  const meio = COLUNAS / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cenario(), 0, 0, COLUNAS * pin.px, LINHAS * pin.px);
  veu(pin, 0.84);

  const titulo = (txt: string, y = 34) => {
    const a = entre(t, 0, 0.35);
    pin.ctx.globalAlpha = a;
    pin.tabua(meio - 118, y - (1 - a) * 8, 236, 34);
    pin.texto(txt, meio, y + 17 - (1 - a) * 8, pin.caber(txt, 216, 24, display), display, COR.amarelo, { contorno: COR.contorno });
    pin.ctx.globalAlpha = 1;
  };
  const surge = (de: number, desenhar: () => void, dy = 10) => {
    const a = entre(t, de, de + 0.4);
    if (a <= 0) return;
    pin.ctx.save();
    pin.ctx.globalAlpha *= a;
    pin.ctx.translate(0, Math.round((1 - a) * dy) * pin.px);
    desenhar();
    pin.ctx.restore();
  };
  const forte = (txt: string, x: number, y: number, max: number, largura: number, cor: string = COR.amarelo, alinhar: CanvasTextAlign = 'center') =>
    pin.texto(txt, x, y, pin.caber(txt, largura, max, display), display, cor, { contorno: COR.contorno, alinhar });
  const apoio = (txt: string, x: number, y: number, max: number, largura: number, cor: string = COR.placa, alinhar: CanvasTextAlign = 'center') =>
    pin.texto(txt, x, y, pin.caber(txt, largura, max, texto, 700), texto, cor, { peso: 700, alinhar });
  const estrela = (tipo: TipoDeEstrela, x: number, y: number, k: number) => desenharEstrelaSolta(ctx, tipo, Math.round(x) * pin.px, Math.round(y) * pin.px, k * pin.px);
  /** A estrela branca grande, com faíscas em cruz que acendem uma depois da outra. */
  const estrelaBranca = (cx: number, y: number, k: number, faiscas = 5) => {
    const lado = 7 * k;
    estrela('mundial', cx - lado / 2, y, k);
    const pontos = ([[0, -0.22], [-0.7, 0.85], [-0.75, 0.1], [0.72, 0.02], [0.8, 0.8]] as const).slice(0, faiscas);
    pontos.forEach(([fx, fy], i) => {
      const f = Math.sin(((t / 1.8 + i / pontos.length) % 1) * Math.PI);
      const r = Math.round(f * 4);
      if (r < 1) return;
      const px = Math.round(cx + fx * lado);
      const py = Math.round(y + fy * lado);
      pin.r(px - r, py, 2 * r + 1, 1, '#FFFFFF');
      pin.r(px, py - r, 1, 2 * r + 1, '#FFFFFF');
      if (r > 2) pin.r(px - 1, py - 1, 3, 3, '#FFFFFF');
    });
  };

  switch (q.segmento.cartela) {
    case 'ABERTURA': {
      // A capa sai daqui (1,5 s): tudo já em cena até lá.
      surge(0, () => estrelaBranca(meio, 82, 14), 0);
      surge(0.3, () => {
        pin.texto('Mundial', meio, 220, 60, display, COR.amarelo, { contorno: COR.contorno, espessura: 2 });
        pin.texto('da Mata', meio, 268, 60, display, COR.placa, { contorno: COR.contorno, espessura: 2 });
      });
      surge(0.8, () => {
        pin.tabua(34, 312, 202, 44);
        forte(`${maiuscula(ordinal(d.edicao)).replace(/o$/, 'a')} edição: como funciona`, meio, 335, 18, 180, '#FFFFFF');
      });
      break;
    }
    case 'QUEM': {
      titulo('Só campeão joga');
      surge(0.4, () => {
        apoio('Acontece a cada 4 Temporadas.', meio, 88, 13, 240);
        apoio('Todo Time com Título no período entra.', meio, 106, 13, 240);
      });
      TITULOS.forEach((tipo, k) => {
        surge(3 + k * 0.7, () => {
          const y = 126 + k * 58;
          pin.tabua(14, y, 242, 50);
          estrela(ESTRELA_DO_TITULO[tipo], 25, y + 11, 4);
          forte(NOME_DO_TITULO[tipo], 66, y + 26, 24, 118, COR.amarelo, 'left');
          plaquinha(pin, 206, y + 9, 30, 32, String(PONTOS_DO_TITULO[tipo]), display);
          apoio('pts', 236, y + 27, 12, 24);
        }, 8);
      });
      surge(6.4, () => apoio('Mais pontos, melhor lugar na chave', meio, 374, 13, 236, '#A5CF8E'));
      break;
    }
    case 'TIMES': {
      titulo(`${d.garantidos.length} já garantidos`);
      const vagas: (DadosDaExplicacaoDoMundial['garantidos'][number] | 'A' | 'B')[] = [...d.garantidos, ...d.emAberto];
      const linhas = Math.ceil(vagas.length / 2);
      const passo = Math.min(76, Math.floor(304 / linhas));
      const k2 = passo >= 70 ? 2 : 1;
      vagas.forEach((v, i) => {
        const x = 12 + (i % 2) * 125;
        const y = 82 + Math.floor(i / 2) * passo;
        const aberta = typeof v === 'string';
        surge(aberta ? 5.2 + (i - d.garantidos.length) * 0.5 : 0.5 + i * 0.6, () => {
          const alto = passo - 6;
          const cy = y + alto / 2;
          if (aberta) {
            pin.placa(x, y, 121, alto, { fundo: COR.mataClara, luz: COR.folha, sombra: COR.mataMedia, degrau: 3 });
            forte('?', x + 25, cy + 1, 40, 40, '#FFFFFF');
            forte(`Série ${v}`, x + 49, cy - 9, 20, 66, COR.amarelo, 'left');
            forte(`sai ${diaDoMundial(d.decisao).escrito}`, x + 49, cy + 11, 15, 66, '#FFFFFF', 'left');
            return;
          }
          pin.tabua(x, y, 121, alto);
          desenharEscudo(pin, v.time, x + (k2 === 2 ? 5 : 14), cy - 12 * k2, k2, { estrelas: false });
          forte(FALA_DO_TIME[v.time].curto, x + 49, cy - 18, 18, 66, COR.placa, 'left');
          v.titulos.slice(0, 4).forEach((tipo, n) => estrela(ESTRELA_DO_TITULO[tipo], x + 49 + n * 16, cy - 6, 2));
          forte(`${v.pontos} pontos`, x + 49, cy + 20, 15, 66, COR.placaSombra, 'left');
        }, 8);
      });
      break;
    }
    case 'CHAVE': {
      titulo('Mata-mata');
      const fases = fasesDoMundial(d);
      const passo = Math.min(76, Math.floor(228 / fases.length));
      fases.forEach((f, k) => {
        const final = k === fases.length - 1;
        surge(3.4 + k * 0.9, () => {
          const y = 158 + k * passo;
          const alto = passo - 8;
          pin.tabua(14, y, 242, alto);
          if (final) estrela('mundial', 26, y + alto / 2 - 14, 4);
          else plaquinha(pin, 40, y + alto / 2 - 16, 28, 34, String(k + 1), display);
          forte(f.nome, 70, y + alto / 2 - 9, 26, 176, COR.amarelo, 'left');
          // Data na fonte do título: na de texto, o 2 parece 8.
          forte(final ? `${f.dia}, às 18h` : f.dia, 70, y + alto / 2 + 15, 19, 176, '#FFFFFF', 'left');
        }, 8);
      });
      if (d.emAberto.length) surge(6.6, () => forte(`Com menos de ${d.vagas} Times, o topo do ranking pula as ${fases[0]!.nome}`, meio, 394, 14, 240, COR.placa));
      surge(0.4, () => {
        pin.placa(14, 82, 242, 62, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
        pin.texto('Jogo único', meio, 102, 24, display, COR.tinta);
        apoio('Empatou? Vai direto pros pênaltis', meio, 126, 13, 224, COR.tinta);
      });
      break;
    }
    case 'ELENCO': {
      titulo('Quem pode jogar');
      const time = d.garantidos[0]?.time ?? 'JAC';
      surge(0.4, () => {
        pin.tabua(14, 82, 242, 122);
        (['ZAG', 'GOL', 'ATA'] as const).forEach((p, k) => {
          const pula = Math.floor(tVideo * 3 + k) % 2 === 0;
          boneco(pin, pula ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO', uniforme(time, p, `mundial-${k}`), 57 + k * 56, 88, 4);
        });
        forte(`Elenco do fim da T${d.temporada}`, meio, 168, 23, 222);
        apoio('quem chegar depois não joga o Mundial', meio, 190, 12, 224);
      });
      surge(4, () => {
        pin.placa(14, 216, 242, 124, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
        pin.texto('Ainda não joga?', meio, 238, pin.caber('Ainda não joga?', 220, 25, display), display, COR.tinta);
        pin.texto(`Inscreva-se até ${diaDoMundial(d.decisao).escrito}`, meio, 264, pin.caber(`Inscreva-se até ${diaDoMundial(d.decisao).escrito}`, 222, 20, display), display, '#8C2F1B');
        apoio('meia hora antes da Final da Série A', meio, 284, 13, 224, COR.tinta);
        apoio('ENTRO + Time + Posição', meio, 309, 14, 224, '#8C2F1B');
        apoio('comente aqui, se tiver vaga no Time', meio, 326, 11, 224, COR.madeiraEscura);
      });
      surge(6.4, () => apoio('Transferências: só depois da Supercopa', meio, 360, 12, 238));
      break;
    }
    case 'PREMIOS': {
      titulo('O que vale');
      surge(0.4, () => {
        pin.tabua(14, 82, 242, 96);
        estrelaBranca(56, 102, 8, 3);
        forte('Estrela branca', 104, 108, 23, 144, '#FFFFFF', 'left');
        apoio('a mais rara, no escudo', 104, 130, 12, 144, COR.placa, 'left');
        forte(`+${MOEDAS.TITULO_MUNDIAL} Moedas pra quem jogou`, 104, 153, 17, 144, COR.amarelo, 'left');
      });
      PREMIOS.forEach(([p, porque], k) => {
        surge(4.6 + k * 0.6, () => {
          const y = 188 + k * 44;
          pin.tabua(14, y, 242, 39);
          forte(NOME_DO_PREMIO_DO_MUNDIAL[p], 26, y + 12, 18, 160, COR.amarelo, 'left');
          apoio(porque, 26, y + 28, 11, 176, COR.placa, 'left');
          forte(`+${MOEDAS.PREMIO_MUNDIAL}`, 228, y + 13, 22, 36, '#FFFFFF');
          apoio('Moedas', 228, y + 29, 10, 44);
        }, 6);
      });
      break;
    }
    case 'CHAMADA': {
      surge(0, () => estrelaBranca(meio, 60, 10));
      surge(0.3, () => {
        pin.texto('Quem leva?', meio, 162, 50, display, COR.amarelo, { contorno: COR.contorno, espessura: 2 });
      });
      surge(0.9, () => {
        pin.tabua(14, 200, 242, 74);
        forte('Comente o seu palpite', meio, 226, 26, 222, '#FFFFFF');
        forte(`Começa ${diaDoMundial(d.comeca).escrito}`, meio, 254, 19, 222);
      });
      if (o.escudo) surge(1.6, () => desenharEscudoDaLiga(pin, o.escudo!, meio, 338, 92));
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
