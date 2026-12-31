/**
 * Reels que explica a chave do Mundial da Mata (ADR-0211), com a lista de campeões já fechada: os
 * pontos de cada Título, o ranking, quem enfrenta quem, o que muda com a quantidade de Times (par,
 * ímpar ou chave cheia) e por que a chave desta edição ficou assim. Tudo sai das mesmas funções que
 * criam os jogos (`chaveDoMundial`, `ordemDaChave`); o ranking vem do banco (`dadosDaChaveDoMundial`,
 * no worker). Vale para chave de 8 vagas (de 5 a 8 Times). Narrado pelo Seu Dito.
 */
import {
  FALA_DO_TIME,
  PONTOS_DO_TITULO,
  chaveDoMundial,
  horariosDaFaseDoMundial,
  nomeDaFaseDoMundial,
  ordemDaChave,
  rodadaDoMundial,
  vagasDaChave,
  type TimeId,
  type TituloDoMundial,
} from '@liga/shared';
import { entre, lista } from './apresentacao.js';
import { cenario } from './cenario.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharEscudo, plaquinha } from './desenho.js';
import { desenharEstrelaSolta } from './escudos.js';
import { ESTRELA_DO_TITULO, NOME_DO_TITULO, diaDoMundial, type TipoDeEstrela } from './explicacaoDoMundial.js';
import type { Fala } from './narracao.js';
import { COLUNAS, COR, LINHAS, Pincel } from './pixel.js';
import { RoteiroDeCartelas, escurecerTela, type MinimosDaNarracao } from './roteiroDeCartelas.js';
import { desenharEscudoDaLiga, veu } from './video.js';

export const NARRADOR_DA_CHAVE_DO_MUNDIAL = 'DITO';
const VAGAS = 8;

export interface LinhaDaChaveDoMundial {
  time: TimeId;
  pontos: number;
  titulos: { tipo: TituloDoMundial; temporada: number }[];
}
export interface DadosDaChaveDoMundial {
  edicao: number;
  /** Os campeões do ciclo, na ordem do ranking (de 5 a 8). */
  ranking: LinhaDaChaveDoMundial[];
  /** Primeiro dia do Mundial, YYYY-MM-DD. */
  comeca: string;
}

// ---------------------------------------------------------------- roteiro

export type CartelaDaChave = 'ABERTURA' | 'PONTOS' | 'RANKING' | 'REGRA' | 'QUANTOS' | 'CHAVE' | 'PORQUE' | 'CHAMADA';
const DURACAO_BASE: Record<CartelaDaChave, number> = { ABERTURA: 4, PONTOS: 8, RANKING: 11, REGRA: 9, QUANTOS: 12, CHAVE: 10, PORQUE: 9, CHAMADA: 5 };

/** Quantos passam direto pela 1ª fase. */
export const folgasDaChave = (times: number): number => vagasDaChave(times) - times;

export class RoteiroChaveDoMundial extends RoteiroDeCartelas<CartelaDaChave> {
  constructor(
    readonly dados: DadosDaChaveDoMundial,
    minimos: MinimosDaNarracao = {},
  ) {
    const n = dados.ranking.length;
    if (vagasDaChave(n) !== VAGAS) throw new Error(`Reels da chave do Mundial: só para 5 a 8 Times (veio ${n})`);
    // Sem folga, não há o que justificar.
    const cartelas = (Object.keys(DURACAO_BASE) as CartelaDaChave[]).filter((c) => c !== 'PORQUE' || folgasDaChave(n) > 0);
    super(cartelas, DURACAO_BASE, minimos);
  }
}

// ---------------------------------------------------------------- narração

const NUMERO = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
const falado = (n: number) => NUMERO[n] ?? String(n);
const pontosFalados = (n: number) => `${falado(n)} ponto${n === 1 ? '' : 's'}`;
const curto = (t: TimeId) => FALA_DO_TIME[t].curto;
const comArtigo = (t: TimeId) => `${FALA_DO_TIME[t].artigo} ${curto(t)}`;
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** O primeiro par de vizinhos no ranking com os mesmos pontos: o exemplo do desempate. */
function exemploDoDesempate(ranking: readonly LinhaDaChaveDoMundial[]): readonly [LinhaDaChaveDoMundial, LinhaDaChaveDoMundial] | null {
  const i = ranking.findIndex((l, k) => ranking[k + 1]?.pontos === l.pontos);
  return i < 0 ? null : [ranking[i]!, ranking[i + 1]!];
}

/** O último que folga e o primeiro que joga: a diferença entre eles é o motivo da folga. */
export function corteDaFolga(ranking: readonly LinhaDaChaveDoMundial[]): { folga: LinhaDaChaveDoMundial; joga: LinhaDaChaveDoMundial; vantagem: number } {
  const n = folgasDaChave(ranking.length);
  const [folga, joga] = [ranking[n - 1]!, ranking[n]!];
  return { folga, joga, vantagem: folga.pontos - joga.pontos };
}

/** "três da Copa e quatro da Supercopa"; Título repetido vira "dois títulos da Série A, três pontos cada". */
function conta(l: LinhaDaChaveDoMundial): string {
  const tipos = [...new Set(l.titulos.map((t) => t.tipo))];
  if (tipos.length === 1 && l.titulos.length > 1) return `${falado(l.titulos.length)} títulos da ${NOME_DO_TITULO[tipos[0]!]}, ${pontosFalados(PONTOS_DO_TITULO[tipos[0]!])} cada`;
  return lista(l.titulos.map((t) => `${falado(PONTOS_DO_TITULO[t.tipo])} da ${NOME_DO_TITULO[t.tipo]}`));
}

export function narracaoDaChaveDoMundial(roteiro: RoteiroChaveDoMundial): Fala[] {
  const { ranking, edicao } = roteiro.dados;
  const n = ranking.length;
  const folgas = folgasDaChave(n);
  const times = ranking.map((l) => l.time);
  const exemplo = exemploDoDesempate(ranking);
  const jogos = chaveDoMundial(times).filter((p): p is readonly [TimeId, TimeId] => p[1] !== null);
  const quemFolga = lista(times.slice(0, folgas).map(comArtigo));
  const texto = (c: CartelaDaChave): string => {
    switch (c) {
      case 'ABERTURA':
        return 'Não entendeu a chave do Mundial da Mata? Eu te explico!';
      case 'PONTOS':
        return 'Ninguém escolhe os confrontos: quem monta a chave são os títulos das últimas quatro temporadas. Supercopa vale quatro pontos, Série A e Copa valem três, e Série B vale dois.';
      case 'RANKING': {
        const caso = exemplo ? ` Foi assim que ${comArtigo(exemplo[0].time)} ficou na frente ${FALA_DO_TIME[exemplo[1].time].artigo === 'a' ? 'da' : 'do'} ${curto(exemplo[1].time)}.` : '';
        return `Somando tudo, sai o ranking. No empate, fica na frente quem tem mais títulos e, depois, quem ganhou o título mais recente.${caso}`;
      }
      case 'REGRA':
        return 'São oito vagas, e o melhor pega o pior: primeiro contra oitavo, segundo contra sétimo, e assim vai. Líder e vice só se cruzam na Final.';
      case 'QUANTOS':
        return 'Com oito times, ninguém folga. Faltou time? Quem ficaria sem adversário passa direto, começando pelo líder. Com sete, folga um. Com seis, que é par, folgam dois. Com cinco, três. Não importa ser par ou ímpar, e sim quantas vagas sobram.';
      case 'CHAVE':
        return `Neste Mundial são ${falado(n)} campeões. ${folgas ? `${maiuscula(quemFolga)} ${folgas === 1 ? 'folga' : 'folgam'} nas Quartas. ` : ''}Os jogos são: ${lista(jogos.map(([a, b]) => `${curto(a)} contra ${curto(b)}`))}.`;
      case 'PORQUE': {
        const { folga, joga, vantagem } = corteDaFolga(ranking);
        const fim = vantagem > 0 ? `Por ${pontosFalados(vantagem)}, a folga ficou com ${comArtigo(folga.time)}.` : `Empate em pontos: no desempate, a folga ficou com ${comArtigo(folga.time)}.`;
        return `E por que ${comArtigo(folga.time)}? ${maiuscula(conta(folga))}: ${pontosFalados(folga.pontos)}. ${maiuscula(comArtigo(joga.time))} tem ${conta(joga)}: ${pontosFalados(joga.pontos)}. ${fim}`;
      }
      case 'CHAMADA':
        return `A chave completa tá no site, em Jogos, Mundial. E aí, quem leva ${edicao === 1 ? 'a primeira estrela branca' : 'a estrela branca'}?`;
    }
  };
  return roteiro.segmentos.map((s, i): Fala => {
    const animado = s.cartela === 'ABERTURA' || s.cartela === 'CHAMADA';
    return { id: `chave-do-mundial-${i}`, texto: texto(s.cartela), inicio: s.inicio + 0.35, limite: s.fim, tom: animado ? 'animado' : 'normal', segmento: i, parte: 'antes' };
  });
}

// ---------------------------------------------------------------- desenho

export interface OpcoesChaveDoMundial {
  fonteDisplay?: string;
  fonteTexto?: string;
  escudo?: CanvasImageSource;
}

const VERDE_CLARO = '#A5CF8E';
const VERMELHO = '#8C2F1B';

export function desenharQuadroChaveDoMundial(ctx: CanvasRenderingContext2D, roteiro: RoteiroChaveDoMundial, tVideo: number, o: OpcoesChaveDoMundial = {}): void {
  const pin = new Pincel(ctx);
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const q = roteiro.em(tVideo);
  const { ranking, comeca } = roteiro.dados;
  const n = ranking.length;
  const folgas = folgasDaChave(n);
  const dura = q.segmento.fim - q.segmento.inicio;
  const t = q.tempo;
  const meio = COLUNAS / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cenario(), 0, 0, COLUNAS * pin.px, LINHAS * pin.px);
  veu(pin, 0.84);

  /** `de` é a fração da cartela em que o item entra: acompanha a fala mesmo quando a cartela estica. */
  const surge = (de: number, desenhar: () => void, dy = 8) => {
    const a = entre(t, de * dura, de * dura + 0.4);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(0, Math.round((1 - a) * dy) * pin.px);
    desenhar();
    ctx.restore();
  };
  const forte = (txt: string, x: number, y: number, max: number, largura: number, cor: string = COR.amarelo, alinhar: CanvasTextAlign = 'center') =>
    pin.texto(txt, x, y, pin.caber(txt, largura, max, display), display, cor, { contorno: COR.contorno, alinhar });
  const tinta = (txt: string, x: number, y: number, max: number, largura: number, cor: string = COR.tinta) => pin.texto(txt, x, y, pin.caber(txt, largura, max, display), display, cor);
  const apoio = (txt: string, x: number, y: number, max: number, largura: number, cor: string = COR.placa, alinhar: CanvasTextAlign = 'center') =>
    pin.texto(txt, x, y, pin.caber(txt, largura, max, texto, 700), texto, cor, { peso: 700, alinhar });
  const estrela = (tipo: TipoDeEstrela, x: number, y: number, k: number) => desenharEstrelaSolta(ctx, tipo, Math.round(x) * pin.px, Math.round(y) * pin.px, k * pin.px);
  const clara = (x: number, y: number, w: number, h: number) => pin.placa(x, y, w, h, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
  const verde = (x: number, y: number, w: number, h: number) => pin.placa(x, y, w, h, { fundo: COR.mataClara, luz: COR.folha, sombra: COR.mataMedia, degrau: 3 });
  /** "8º" com o "o" pequeno e no alto: no tamanho do número, a fonte do título deixa parecendo 80. */
  const posicaoNaChave = (p: number, x: number, y: number, tam: number, cor: string, contorno?: string) => {
    const extra = contorno ? { contorno } : {};
    pin.texto(String(p), x - tam * 0.12, y, tam, display, cor, extra);
    pin.texto('o', x + tam * 0.3, y - tam * 0.2, Math.round(tam * 0.6), display, cor, extra);
  };
  const titulo = (txt: string) =>
    surge(0, () => {
      pin.tabua(meio - 118, 34, 236, 34);
      forte(txt, meio, 51, 24, 216);
    });

  switch (q.segmento.cartela) {
    case 'ABERTURA': {
      // A capa sai daqui (1,5 s): tudo em cena até lá.
      surge(0, () => estrela('mundial', meio - 42, 84, 12), 0);
      surge(0.06, () => {
        pin.texto('A chave', meio, 206, 60, display, COR.amarelo, { contorno: COR.contorno, espessura: 2 });
        pin.texto('do Mundial', meio, 254, pin.caber('do Mundial', 236, 60, display), display, COR.placa, { contorno: COR.contorno, espessura: 2 });
      });
      surge(0.14, () => {
        pin.tabua(34, 300, 202, 44);
        forte('Por que ficou assim?', meio, 323, 24, 180, '#FFFFFF');
      });
      break;
    }
    case 'PONTOS': {
      titulo('Título vale ponto');
      surge(0.05, () => {
        apoio('Ninguém escolhe os confrontos:', meio, 88, 13, 240);
        apoio('os Títulos das 4 Temporadas montam a chave', meio, 106, 13, 246);
      });
      (['SUPERCOPA', 'A', 'COPA', 'B'] as const).forEach((tipo, k) =>
        surge(0.5 + k * 0.1, () => {
          const y = 126 + k * 58;
          pin.tabua(14, y, 242, 50);
          estrela(ESTRELA_DO_TITULO[tipo], 25, y + 11, 4);
          forte(NOME_DO_TITULO[tipo], 66, y + 26, 24, 118, COR.amarelo, 'left');
          plaquinha(pin, 206, y + 9, 30, 32, String(PONTOS_DO_TITULO[tipo]), display);
          apoio('pts', 236, y + 27, 12, 24);
        }),
      );
      break;
    }
    case 'RANKING': {
      titulo('O ranking');
      const passo = 34;
      ranking.forEach((l, i) =>
        surge(0.03 + i * 0.03, () => {
          const y = 76 + i * passo;
          const cy = y + 16;
          pin.tabua(14, y, 242, passo - 3);
          posicaoNaChave(i + 1, 32, cy, 20, '#FFFFFF', COR.contorno);
          desenharEscudo(pin, l.time, 48, cy - 12, 1, { estrelas: false });
          forte(curto(l.time), 78, cy, 18, 62, COR.placa, 'left');
          l.titulos.slice(0, 2).forEach((x, k) => {
            const ex = 146 + k * 34;
            estrela(ESTRELA_DO_TITULO[x.tipo], ex, cy - 7, 2);
            forte(`T${x.temporada}`, ex + 16, cy, 14, 16, '#FFFFFF', 'left');
          });
          forte(`${l.pontos} pts`, 248, cy, 18, 34, COR.amarelo, 'right');
        }),
      );
      const base = 76 + n * passo + 4;
      surge(0.36, () => {
        clara(14, base, 242, 50);
        tinta('Empatou em pontos?', meio, base + 15, 20, 220, VERMELHO);
        apoio('vale mais Títulos, depois o mais recente', meio, base + 35, 12, 226, COR.tinta);
      });
      break;
    }
    case 'REGRA': {
      titulo('O melhor pega o pior');
      const ordem = ordemDaChave(VAGAS);
      // Entram na ordem da fala: 1º, 2º, 3º e 4º.
      const quando = [0, 0.3, 0.42, 0.55, 0.68];
      for (let i = 0; i < 4; i++) {
        const [a, b] = [ordem[2 * i]!, ordem[2 * i + 1]!].sort((x, y) => x - y) as [number, number];
        const y = 84 + i * 56 + (i > 1 ? 34 : 0);
        surge(quando[a]!, () => {
          pin.tabua(34, y, 202, 48);
          plaquinha(pin, 78, y + 9, 52, 30, '', display);
          posicaoNaChave(a, 78, y + 25, 26, COR.tinta);
          forte('×', meio, y + 25, 26, 30, '#FFFFFF');
          plaquinha(pin, 192, y + 9, 52, 30, '', display);
          posicaoNaChave(b, 192, y + 25, 26, COR.tinta);
        });
      }
      surge(0.8, () => {
        verde(34, 197, 202, 24);
        forte('Líder e vice: só na Final', meio, 210, 18, 186, '#FFFFFF');
      });
      surge(0.8, () => apoio('Cada metade da chave manda um pra Final', meio, 356, 12, 240, VERDE_CLARO));
      break;
    }
    case 'QUANTOS': {
      titulo('Par ou ímpar?');
      surge(0.02, () => {
        apoio('Vaga sem Time vira folga:', meio, 86, 14, 240);
        apoio('o adversário dela passa direto', meio, 104, 14, 240);
      });
      const quando: Record<number, number> = { 8: 0.08, 7: 0.52, 6: 0.6, 5: 0.74 };
      [8, 7, 6, 5].forEach((times, k) =>
        surge(quando[times]!, () => {
          const y = 122 + k * 58;
          const nosso = times === n;
          const f = VAGAS - times;
          (nosso ? verde : (x: number, yy: number, w: number, h: number) => pin.tabua(x, yy, w, h))(14, y, 242, 52);
          plaquinha(pin, 38, y + 10, 32, 32, String(times), display);
          forte(times % 2 ? 'ímpar' : 'par', 62, y + 15, 18, 50, COR.placa, 'left');
          for (let v = 0; v < VAGAS; v++) {
            pin.r(62 + v * 9, y + 30, 8, 10, COR.contorno);
            pin.r(63 + v * 9, y + 31, 6, 8, v < times ? COR.amarelo : COR.madeiraEscura);
          }
          forte(f ? `${f} folga${f > 1 ? 's' : ''}` : 'sem folga', 194, y + 17, 22, 108, f ? COR.amarelo : '#FFFFFF');
          forte(f === 0 ? 'chave cheia' : f === 1 ? 'pro líder' : `pros ${f} primeiros`, 194, y + 38, 15, 108, COR.placa);
          if (nosso) {
            pin.placa(196, y - 7, 62, 13, { fundo: VERMELHO });
            forte('este Mundial', 227, y, 12, 56, '#FFFFFF');
          }
        }),
      );
      break;
    }
    case 'CHAVE': {
      titulo(`Este Mundial: ${n} Times`);
      const pares = chaveDoMundial(ranking.map((l) => l.time));
      const horas = horariosDaFaseDoMundial(pares.filter((p) => p[1]).length);
      const posicao = (x: TimeId) => ranking.findIndex((l) => l.time === x) + 1;
      surge(0.03, () => forte(`${nomeDaFaseDoMundial(rodadaDoMundial(VAGAS))}: ${diaDoMundial(comeca).escrito}`, 86, 84, 17, 146, '#FFFFFF'));
      surge(0.03, () => forte('Semifinais', 216, 84, 17, 78, '#FFFFFF'));
      const topo = (i: number) => 96 + i * 70;
      let jogo = 0;
      pares.forEach(([a, b], i) => {
        const hora = b ? horas[jogo++]! : null;
        surge(b ? 0.45 + jogo * 0.1 : 0.2, () => {
          const y = topo(i);
          (b ? (x: number, yy: number, w: number, h: number) => pin.tabua(x, yy, w, h) : verde)(12, y, 148, 62);
          [a, b].forEach((time, k) => {
            const cy = y + 17 + k * 28;
            if (!time) return apoio('folga: passa direto', 86, cy, 12, 130, '#FFFFFF');
            posicaoNaChave(posicao(time), 26, cy, 17, '#FFFFFF', COR.contorno);
            desenharEscudo(pin, time, 38, cy - 12, 1, { estrelas: false });
            forte(curto(time), 68, cy, 19, 62, COR.amarelo, 'left');
          });
          if (hora) plaquinha(pin, 144, y + 20, 26, 22, `${hora}h`, display);
          // Ligação com a Semifinal.
          const cy = y + 31;
          const ate = topo(i - (i % 2)) + 66;
          pin.r(160, cy, 9, 2, COR.placa);
          pin.r(167, Math.min(cy, ate), 2, Math.abs(ate - cy) + 2, COR.placa);
          pin.r(168, ate, 9, 2, COR.placa);
        });
      });
      [0, 2].forEach((i) => {
        const y = topo(i) + 36;
        surge(0.4, () => {
          pin.tabua(177, y, 81, 62);
          [0, 1].forEach((k) => {
            const [a, b] = pares[i + k]!;
            const cy = y + 17 + k * 28;
            if (!b) {
              desenharEscudo(pin, a, 181, cy - 12, 1, { estrelas: false });
              forte(curto(a), 207, cy, 16, 47, COR.amarelo, 'left');
            } else {
              apoio(`${curto(a)}`, 217, cy - 6, 10, 74);
              apoio(`ou ${curto(b)}`, 217, cy + 6, 10, 74);
            }
          });
        });
      });
      break;
    }
    case 'PORQUE': {
      const { folga, joga, vantagem } = corteDaFolga(ranking);
      titulo(`Por que ${FALA_DO_TIME[folga.time].artigo} ${curto(folga.time)}?`);
      [folga, joga].forEach((l, k) =>
        surge(k ? 0.45 : 0.12, () => {
          const y = 82 + k * 112;
          (k ? (x: number, yy: number, w: number, h: number) => pin.tabua(x, yy, w, h) : verde)(14, y, 242, 104);
          desenharEscudo(pin, l.time, 24, y + 8, 2, { estrelas: false });
          forte(curto(l.time), 82, y + 32, 28, 104, COR.placa, 'left');
          plaquinha(pin, 218, y + 10, 50, 44, String(l.pontos), display);
          const parcelas = l.titulos.slice(0, 3);
          const w = 226 / parcelas.length;
          parcelas.forEach((x, i) => {
            const px = 22 + i * w;
            estrela(ESTRELA_DO_TITULO[x.tipo], px + 4, y + 70, 3);
            forte(`${NOME_DO_TITULO[x.tipo]} T${x.temporada}`, px + 30, y + 73, 14, w - 34, '#FFFFFF', 'left');
            forte(`+${PONTOS_DO_TITULO[x.tipo]}`, px + 30, y + 89, 18, w - 34, COR.amarelo, 'left');
          });
        }),
      );
      surge(0.76, () => {
        clara(14, 308, 242, 58);
        tinta(vantagem > 0 ? `${vantagem} ponto${vantagem > 1 ? 's' : ''} a mais` : 'Ganhou no desempate', meio, 327, 26, 222, VERMELHO);
        apoio(folgas === 1 ? 'Líder do ranking = a única folga' : 'Ficou com a última folga', meio, 350, 13, 224, COR.tinta);
      });
      break;
    }
    case 'CHAMADA': {
      surge(0, () => estrela('mundial', meio - 35, 62, 10), 0);
      surge(0.05, () => pin.texto('Quem leva?', meio, 162, 50, display, COR.amarelo, { contorno: COR.contorno, espessura: 2 }));
      surge(0.15, () => {
        pin.tabua(14, 200, 242, 74);
        forte('A chave está no site', meio, 224, 26, 222, '#FFFFFF');
        forte('aba Jogos › Mundial', meio, 253, 20, 222);
      });
      if (o.escudo) surge(0.25, () => desenharEscudoDaLiga(pin, o.escudo!, meio, 338, 92));
      break;
    }
  }

  escurecerTela(ctx, q.escurecer);
}
