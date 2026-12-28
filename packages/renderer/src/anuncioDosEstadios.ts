/**
 * Reels dos Estádios dos Times (ADR-0231): sai antes da Rodada 1 da T5. Mostra a Marca dos 20
 * Estádios, como fica no jogo e na Visão 3D, onde vale, e dá o crédito a quem teve a ideia.
 */
import { CAMPO_NEUTRO, ESTADIOS, TIMES_DOS_ESTADIOS, type TimeId } from '@liga/shared';
import { desenharQuadroDoSite } from './efeitosDoSite.js';
import type { Fala } from './narracao.js';
import { diaDaLiga } from './novidadesT5.js';
import { COR, Pincel } from './pixel.js';
import { RoteiroDeCartelas, escurecerTela, type MinimosDaNarracao } from './roteiroDeCartelas.js';
import { MEIO, TelaDeCartela, VERDE } from './telaDeCartela.js';
import { Timeline, VELOCIDADE_AO_VIVO } from './timeline.js';
import type { PartidaParaVideo } from './video.js';

export const NARRADOR_DOS_ESTADIOS = 'DITO';

export interface DadosDosEstadios {
  /** Primeiro dia da Liga, AAAA-MM-DD. */
  ligaEm: string;
  /** data: URL da Marca 3D de cada Time e de um quadro da Visão 3D (`video/estadios/`). */
  fotos: Record<TimeId | 'visao-3d', string>;
  /** Uma Partida de exemplo na casa do mandante, e o instante do gol. */
  lance: { partida: PartidaParaVideo; chave: number };
}

const GRUPOS = [0, 1, 2, 3, 4].map((k) => TIMES_DOS_ESTADIOS.slice(k * 4, k * 4 + 4));

type Cartela = 'ABERTURA' | 'CASAS_1' | 'CASAS_2' | 'CASAS_3' | 'CASAS_4' | 'CASAS_5' | 'NO_JOGO' | 'EM_3D' | 'ONDE' | 'CREDITO' | 'CHAMADA';
const DURACAO_BASE: Record<Cartela, number> = { ABERTURA: 5, CASAS_1: 6, CASAS_2: 6, CASAS_3: 6, CASAS_4: 6, CASAS_5: 6, NO_JOGO: 8, EM_3D: 6, ONDE: 8, CREDITO: 6, CHAMADA: 5 };
const CARTELAS = Object.keys(DURACAO_BASE) as Cartela[];

export class RoteiroDosEstadios extends RoteiroDeCartelas<Cartela> {
  readonly timeline: Timeline;
  constructor(readonly dados: DadosDosEstadios, minimos: MinimosDaNarracao = {}) {
    super(CARTELAS, DURACAO_BASE, minimos);
    this.timeline = new Timeline(dados.lance.partida.resultado, dados.lance.partida.escalacoes);
  }
}

// ---------------------------------------------------------------- narração

const nomes = (k: number) => GRUPOS[k]!.map((t) => ESTADIOS[t]!.nome);
const lista = (n: string[]) => `${n.slice(0, -1).join(', ')} e ${n.at(-1)}`;

function texto(c: Cartela, d: DadosDosEstadios): string {
  switch (c) {
    case 'ABERTURA': return 'Agora todo time do Varzeão tem casa! Chegaram os estádios: vinte times, vinte estádios, cada um com a cara do dono.';
    case 'CASAS_1': return `${lista(nomes(0))}.`;
    case 'CASAS_2': return `${lista(nomes(1))}.`;
    case 'CASAS_3': return `Tem também ${lista(nomes(2))}.`;
    case 'CASAS_4': return `${lista(nomes(3))}.`;
    case 'CASAS_5': return `E pra fechar: ${lista(nomes(4))}.`;
    case 'NO_JOGO': return 'No jogo em casa, a marca do estádio fica atrás do gol, com a placa e a madeira na cor do time. E o narrador diz onde é a partida.';
    case 'EM_3D': return 'E em três dê, dá pra ver de pertinho, atrás da torcida.';
    case 'ONDE': return 'Vale nos jogos da Liga, na casa do mandante. Copa e Mundial seguem no Campo do Varzeão. E é só visual: em campo, ninguém ganha vantagem.';
    case 'CREDITO': return 'A ideia veio de vocês: foi a mais curtida do Mural. Valeu, Aranha Futebol Clube!';
    case 'CHAMADA': return `Os estádios abrem na rodada um, ${diaDaLiga(d).falado}. Comenta aí: qual é o mais bonito?`;
  }
}

export const narracaoDosEstadios = (r: RoteiroDosEstadios): Fala[] =>
  r.segmentos.map((s, i) => ({
    id: `estadios-${i}`, texto: texto(s.cartela, r.dados), inicio: s.inicio + 0.35, limite: s.fim,
    tom: s.cartela === 'ABERTURA' || s.cartela === 'CHAMADA' ? 'animado' : 'normal', segmento: i, parte: 'antes',
  }));

// ---------------------------------------------------------------- desenho

const imagens = new Map<string, HTMLImageElement>();
/** Carrega as fotos antes do primeiro desenho. */
export async function prepararEstadios(d: DadosDosEstadios): Promise<void> {
  await Promise.all(Object.entries(d.fotos).map(async ([nome, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    imagens.set(nome, img);
  }));
}

/** Foto recortada pelo centro para encher a caixa (em pixels lógicos). */
function foto(pin: Pincel, nome: string, x: number, y: number, w: number, h: number, zoom = 1): void {
  const img = imagens.get(nome);
  if (!img) return;
  const { ctx, px } = pin;
  const e = Math.max(w / img.width, h / img.height) * zoom;
  const [lw, lh] = [w / e, h / e];
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (img.width - lw) / 2, (img.height - lh) / 2, lw, lh, x * px, y * px, w * px, h * px);
  ctx.imageSmoothingEnabled = false;
}

/** Um Estádio: a Marca, o escudo no canto e o nome. */
function casa(tela: TelaDeCartela, time: TimeId, x: number, y: number, w: number, h: number): void {
  const { pin } = tela;
  pin.tabua(x, y, w, h);
  pin.r(x + 5, y + 5, w - 10, h - 34, COR.contorno);
  foto(pin, time, x + 6, y + 6, w - 12, h - 36);
  tela.escudo(time, x + 19, y + 2, 1.5);
  tela.display(ESTADIOS[time]!.nome, y + h - 14, 19, { x: x + w / 2, largura: w - 12, cor: COR.amarelo });
}

function casas(tela: TelaDeCartela, k: number): void {
  tela.titulo(`Os 20 Estádios · ${k + 1}/5`);
  GRUPOS[k]!.forEach((time, i) => tela.surge(0.3 + i * 1.1, () => casa(tela, time, 10 + (i % 2) * 127, 74 + Math.floor(i / 2) * 184, 123, 176), { dy: 12 }));
}

/** O gol de exemplo, no ritmo do Ao Vivo, com o Estádio em volta. */
function noJogo(ctx: CanvasRenderingContext2D, r: RoteiroDosEstadios, t: number): void {
  const { partida, chave } = r.dados.lance;
  desenharQuadroDoSite(ctx, r.timeline, Math.max(0, chave + (t - 5) * VELOCIDADE_AO_VIVO), { times: partida.resultado.times, nomes: partida.nomes, estadio: partida.resultado.times.mandante, ...(partida.apelidos ? { apelidos: partida.apelidos } : {}) });
}

function regras(tela: TelaDeCartela): void {
  tela.titulo('Onde vale');
  ([['Na Liga', 'na casa do mandante'], [CAMPO_NEUTRO, 'Copa, Supercopa, Mundial e Amistosos'], ['É só visual', 'não muda nada em campo']] as const).forEach(([nome, detalhe], k) => {
    const y = 104 + k * 104;
    tela.surge(0.4 + k * 2, () => {
      tela.pin.tabua(14, y, 242, 92);
      tela.display(nome, y + 34, 27, { largura: 222, cor: COR.amarelo });
      tela.texto(detalhe, y + 66, 14, { largura: 222 });
    }, { dy: 12 });
  });
}

export function desenharQuadroDosEstadios(ctx: CanvasRenderingContext2D, r: RoteiroDosEstadios, tVideo: number, o: { escudo?: CanvasImageSource } = {}): void {
  const q = r.em(tVideo);
  const { cartela } = q.segmento;
  if (cartela === 'NO_JOGO') noJogo(ctx, r, q.tempo);
  else {
    const tela = new TelaDeCartela(ctx, q.tempo, tVideo, o.escudo);
    const { pin } = tela;
    if (cartela === 'ABERTURA') {
      tela.surge(0, () => tela.display('Agora todo Time', 62, 34, { espessura: 1.5 }));
      tela.surge(0.3, () => tela.display('tem casa!', 104, 52, { cor: COR.amarelo, espessura: 1.5 }));
      // Vitrine: uma Marca de cada vez, trocando rápido.
      const vez = TIMES_DOS_ESTADIOS[(Math.floor(q.tempo / 0.7) * 7 + 1) % 20]!;
      tela.surge(0.6, () => {
        pin.tabua(24, 142, 222, 226);
        pin.r(30, 148, 210, 194, COR.contorno);
        foto(pin, vez, 31, 149, 208, 192);
        tela.display(ESTADIOS[vez]!.nome, 355, 22, { largura: 204, cor: COR.amarelo });
      });
      tela.surge(1.2, () => tela.fila(['ONC', 'CAP', 'TUC', 'BOT', 'JAC', 'ARA'], 390, 3));
    } else if (cartela === 'EM_3D') {
      tela.titulo('Na Visão 3D');
      pin.r(22, 68, 226, 352, COR.contorno);
      pin.r(23, 69, 224, 350, COR.madeiraLuz);
      foto(pin, 'visao-3d', 25, 71, 220, 346, 1 + 0.06 * q.progresso);
      tela.surge(0.8, () => tela.texto('No Ao Vivo e no Replay', 438, 14, { cor: VERDE }));
    } else if (cartela === 'ONDE') regras(tela);
    else if (cartela === 'CREDITO') {
      tela.titulo('A ideia foi sua');
      tela.surge(0.3, () => tela.escudo('ARN', MEIO, 92, 6));
      tela.surge(0.9, () => {
        pin.tabua(14, 234, 242, 88);
        tela.display('@aranha_futebol_clube', 262, 27 * tela.pulso(0.02), { cabe: '@aranha_futebol_clube', largura: 222, cor: COR.amarelo });
        tela.texto('a ideia mais curtida do Mural', 296, 14);
      });
      tela.surge(2, () => tela.display('Mande a sua no site', 360, 24));
      tela.surge(2.3, () => tela.texto('Mural de ideias', 386, 14, { cor: VERDE }));
    } else if (cartela === 'CHAMADA') {
      tela.surge(0, () => tela.escudoGrandeDaLiga(84, 100));
      tela.surge(0.3, () => {
        pin.tabua(14, 178, 242, 92);
        tela.display('Rodada 1', 208, 36, { largura: 216, cor: COR.amarelo, espessura: 1.5 });
        tela.display(diaDaLiga(r.dados).escrito, 246, 24, { largura: 216 });
      });
      tela.surge(1.2, () => tela.display('Qual é o mais bonito?', 312, 26, { largura: 230 }));
      tela.surge(1.5, () => tela.texto('Comente aqui embaixo', 340, 14, { cor: VERDE }));
      tela.surge(1.8, () => tela.fila(['PRE', 'SUC', 'TAM', 'RAT', 'LEA', 'GAT'], 380, 3));
    } else casas(tela, Number(cartela.at(-1)) - 1);
  }
  escurecerTela(ctx, q.escurecer);
}
