/**
 * Reels de Fim da Temporada (ADR-0224), de qualquer Temporada: obrigado, números, campeões e o
 * convite para a próxima. Na última do ano vira a Retrospectiva: uma cartela por Temporada, a
 * história toda em números e os recordistas. Tudo vem dos dados; nada fixo de uma Temporada só.
 */
import { FALA_DO_TIME, doTime, type TimeId } from '@liga/shared';
import { dataDa, horaFalada, lista, NUMERO_FALADO } from './apresentacao.js';
import { apelidoFalavel, type Fala } from './narracao.js';
import { COR } from './pixel.js';
import type { Segmento } from './roteiro.js';
import { RoteiroEmSequencia, emSequencia, escurecerTela, type MinimosDaNarracao } from './roteiroDeCartelas.js';
import { MEIO, TelaDeCartela, VERDE, milhar, type TipoDeEstrela } from './telaDeCartela.js';

export interface NumerosDaLiga {
  jogadores: number;
  jogos: number;
  gols: number;
}

export interface JogadorEmDestaque {
  username: string;
  apelido?: string | null;
  time: TimeId;
  /** Gols, assistências ou jogos, conforme o destaque. */
  total: number;
}

export type TituloNoReels = 'A' | 'B' | 'COPA' | 'SUPERCOPA' | 'MUNDIAL';

export interface TemporadaNoReels {
  numero: number;
  campeoes: readonly { titulo: TituloNoReels; time: TimeId }[];
  artilheiro?: JogadorEmDestaque;
}

export interface DadosDoFimDaTemporada {
  numeros: NumerosDaLiga;
  /** Times que disputaram a Temporada. */
  times: readonly TimeId[];
  temporada: TemporadaNoReels;
  /** Só na última Temporada do ano. */
  retrospectiva?: {
    ano: number;
    /** Da mais antiga para a mais nova, com a que acabou. */
    temporadas: readonly TemporadaNoReels[];
    /** Quantas Temporadas a Liga já teve (as da tela podem ser só as últimas). */
    quantas: number;
    totais: NumerosDaLiga;
    recordes: { artilheiro?: JogadorEmDestaque; garcom?: JogadorEmDestaque; maisJogos?: JogadorEmDestaque };
  };
  proxima: {
    /** Hora de Brasília da Abertura, na noite seguinte. */
    aberturaAs: number;
    /** O Mundial da Mata abre a próxima: o primeiro dia, AAAA-MM-DD. */
    mundialEm?: string;
  };
}

type CartelaDoFim = 'ABERTURA' | 'NUMEROS' | 'TEMPORADA' | 'HISTORIA' | 'RECORDES' | 'OBRIGADO' | 'PROXIMA';
interface ItemDoFim {
  cartela: CartelaDoFim;
  /** Na cartela TEMPORADA, qual delas. */
  temporada?: TemporadaNoReels;
}
type SegmentoDoFim = Segmento & ItemDoFim;

const DURACAO_BASE: Record<CartelaDoFim, number> = { ABERTURA: 5, NUMEROS: 7, TEMPORADA: 6.5, HISTORIA: 7, RECORDES: 7.5, OBRIGADO: 7, PROXIMA: 7 };
/** Folga depois da fala (s). */
const FOLGA = 0.6;

function cartelasDoFim(d: DadosDoFimDaTemporada): ItemDoFim[] {
  const r = d.retrospectiva;
  const temRecorde = !!r && !!(r.recordes.artilheiro || r.recordes.garcom || r.recordes.maisJogos);
  return [
    { cartela: 'ABERTURA' },
    { cartela: 'NUMEROS' },
    ...(r?.temporadas ?? [d.temporada]).filter((t) => t.campeoes.length).map((temporada): ItemDoFim => ({ cartela: 'TEMPORADA', temporada })),
    ...(r ? [{ cartela: 'HISTORIA' } as const] : []),
    ...(temRecorde ? [{ cartela: 'RECORDES' } as const] : []),
    { cartela: 'OBRIGADO' },
    { cartela: 'PROXIMA' },
  ];
}

export class RoteiroDoFimDaTemporada extends RoteiroEmSequencia<SegmentoDoFim> {
  constructor(
    readonly dados: DadosDoFimDaTemporada,
    minimos: MinimosDaNarracao = {},
  ) {
    super(
      emSequencia(
        cartelasDoFim(dados),
        ({ cartela }, i) => Math.max(DURACAO_BASE[cartela], (minimos[i]?.antes ?? 0) + FOLGA),
        (item, tempo) => ({ tipo: 'ABERTURA', ...item, ...tempo }),
      ),
    );
  }
}

// ---------------------------------------------------------------- narração

export const NARRADOR_DO_FIM_DA_TEMPORADA = 'DITO';

const curto = (t: TimeId) => FALA_DO_TIME[t].curto;
const falado = (n: number) => (n > 1 && NUMERO_FALADO[n]) || String(n);
const TITULO_FALADO: Record<TituloNoReels, string> = { A: 'campeão da Série A', B: 'na Série B', COPA: 'na Copa', SUPERCOPA: 'na Supercopa', MUNDIAL: 'no Mundial' };

/** "Foden Jr, do Coruja"; sem apelido que dê para falar, só o Time. */
const quem = (j: JogadorEmDestaque): string => {
  const nome = apelidoFalavel(j.apelido);
  return nome ? `${nome}, ${doTime(j.time)}` : `um jogador ${doTime(j.time)}`;
};

/**
 * Na Retrospectiva a voz diz só o campeão da Liga nas Temporadas passadas e deixa os artilheiros na
 * tela: o Reels tem de caber nos 90 s da aba Reels.
 */
function falaDaTemporada(t: TemporadaNoReels, d: DadosDoFimDaTemporada): string {
  const titulos = t.numero === d.temporada.numero ? t.campeoes : t.campeoes.slice(0, 1);
  const campeoes = t.campeoes.length === 1 ? `${curto(t.campeoes[0]!.time)} campeão` : titulos.map((c) => `${curto(c.time)} ${TITULO_FALADO[c.titulo]}`).join(', ');
  const artilheiro = !d.retrospectiva && t.artilheiro ? ` Artilheiro: ${quem(t.artilheiro)}, com ${falado(t.artilheiro.total)} gols.` : '';
  return `Temporada ${falado(t.numero)}: ${campeoes}.${artilheiro}`;
}

export function narracaoDoFimDaTemporada(roteiro: RoteiroDoFimDaTemporada): Fala[] {
  const d = roteiro.dados;
  const r = d.retrospectiva;
  const n = d.temporada.numero;
  const fala = (s: SegmentoDoFim): string => {
    switch (s.cartela) {
      case 'ABERTURA':
        return r ? `Acabou a temporada ${falado(n)}, a última do ano! Vem relembrar ${r.ano} no Varzeão da Mata.` : `Acabou a temporada ${falado(n)} do Varzeão da Mata! Muito obrigado!`;
      case 'NUMEROS':
        return `Na temporada ${falado(n)}, foram ${d.numeros.jogadores} jogadores em campo, ${d.numeros.jogos} jogos e ${d.numeros.gols} gols.`;
      case 'TEMPORADA':
        return falaDaTemporada(s.temporada!, d);
      case 'HISTORIA':
        return `Somando tudo: ${falado(r!.quantas)} temporadas, ${r!.totais.jogadores} jogadores, ${r!.totais.jogos} jogos e ${r!.totais.gols} gols.`;
      case 'RECORDES': {
        const { artilheiro, garcom, maisJogos } = r!.recordes;
        return [
          'Os recordistas:',
          ...(artilheiro ? [`${quem(artilheiro)}, com ${artilheiro.total} gols.`] : []),
          ...(garcom ? [`${quem(garcom)}, com ${garcom.total} assistências.`] : []),
          ...(maisJogos ? [`E ${quem(maisJogos)}, com ${maisJogos.total} jogos.`] : []),
        ].join(' ');
      }
      case 'OBRIGADO':
        return 'Obrigado a cada um que comentou, confirmou Presença, palpitou e torceu pelo seu Time. A Liga é de vocês.';
      case 'PROXIMA': {
        const mundial = d.proxima.mundialEm ? dataDa({ estreia: d.proxima.mundialEm }) : null;
        const convite = `Amanhã, às ${horaFalada(d.proxima.aberturaAs, true)}, sai a abertura da temporada ${falado(n + 1)}.`;
        const abre = mundial ? ` E ela já começa com o Mundial da Mata, dia ${falado(mundial.dia).replace(/^1$/, 'primeiro')}!` : '';
        return `${convite}${abre}${r ? ` Feliz ${r.ano + 1}!` : ' Vem jogar com a gente!'}`;
      }
    }
  };
  return roteiro.segmentos.map((s, i): Fala => {
    const animado = s.cartela === 'ABERTURA' || s.cartela === 'PROXIMA';
    return { id: `fim-da-temporada-${i}`, texto: fala(s), inicio: s.inicio + 0.35, limite: s.fim, tom: animado ? 'animado' : 'normal', segmento: i, parte: 'antes' };
  });
}

// ---------------------------------------------------------------- desenho

const TITULO_NA_TELA: Record<TituloNoReels, { nome: string; estrela: TipoDeEstrela }> = {
  A: { nome: 'Série A', estrela: 'ouro' },
  B: { nome: 'Série B', estrela: 'prata' },
  COPA: { nome: 'Copa', estrela: 'bronze' },
  SUPERCOPA: { nome: 'Supercopa', estrela: 'supercopa' },
  MUNDIAL: { nome: 'Mundial da Mata', estrela: 'mundial' },
};
const nomeNaTela = (j: JogadorEmDestaque) => j.apelido || `@${j.username}`;

/** Três números grandes, um por tábua, contando. */
function tabuasDeNumeros(tela: TelaDeCartela, linhas: readonly (readonly [nome: string, apoio: string, valor: number])[]): void {
  linhas.forEach(([nome, apoio, valor], k) => {
    const y = 92 + k * 96;
    const de = 0.5 + k * 1.2;
    tela.surge(de, () => {
      tela.pin.tabua(14, y, 242, 84);
      tela.display(nome, y + 28, 19, { x: 30, largura: 134, alinhar: 'left' });
      tela.texto(apoio, y + 56, 12, { x: 30, largura: 134, alinhar: 'left', cor: COR.placaSombra });
      tela.display(tela.conta(valor, de + 0.2), y + 43, 40, { x: 240, largura: 78, alinhar: 'right', cor: COR.amarelo, espessura: 1.5, cabe: milhar(valor) });
    }, { dy: 12 });
  });
}

function cartelaDaTemporada(tela: TelaDeCartela, t: TemporadaNoReels): void {
  tela.titulo(`Temporada ${t.numero}`);
  // Um campeão só ganha destaque; com vários, uma tábua por Título.
  if (t.campeoes.length === 1) {
    const { titulo, time } = t.campeoes[0]!;
    tela.surge(0.5, () => {
      tela.pin.tabua(14, 84, 242, 222);
      tela.escudo(time, MEIO, 112, 5);
      tela.estrela(TITULO_NA_TELA[titulo].estrela, MEIO - 7, 94, 2);
      tela.display(curto(time), 254, 32, { largura: 222, cor: COR.amarelo, espessura: 1.5 });
      tela.display('CAMPEÃO', 285, 20);
    });
  } else {
    const passo = Math.min(66, 270 / t.campeoes.length);
    t.campeoes.forEach(({ titulo, time }, k) => {
      const y = 76 + k * passo;
      const alto = passo - 6;
      tela.surge(0.4 + k * 0.45, () => {
        const { nome, estrela } = TITULO_NA_TELA[titulo];
        tela.pin.tabua(14, y, 242, alto);
        tela.escudo(time, 42, y + (alto - 24 * 1.6) / 2, 1.6);
        tela.estrela(estrela, 68, y + alto / 2 - 17, 1.6);
        tela.texto(nome, y + alto / 2 - 11, 13, { x: 84, largura: 158, alinhar: 'left' });
        tela.display(curto(time), y + alto / 2 + 11, 23, { x: 69, largura: 176, alinhar: 'left', cor: COR.amarelo });
      }, { dy: 12 });
    });
  }
  if (t.artilheiro) {
    const a = t.artilheiro;
    tela.surge(0.7 + t.campeoes.length * 0.45, () => {
      tela.pin.tabua(14, 352, 242, 74);
      tela.texto('Artilheiro', 370, 13, { x: 30, alinhar: 'left', cor: COR.placaSombra });
      tela.escudo(a.time, 42, 382, 1.3);
      tela.display(nomeNaTela(a), 398, 20, { x: 62, largura: 118, alinhar: 'left' });
      tela.display(`${a.total} gols`, 398, 22, { x: 242, largura: 58, alinhar: 'right', cor: COR.amarelo });
    }, { dy: 12 });
  }
}

function cartelaDosRecordes(tela: TelaDeCartela, r: NonNullable<DadosDoFimDaTemporada['retrospectiva']>): void {
  tela.titulo('Os recordistas');
  const { artilheiro, garcom, maisJogos } = r.recordes;
  const linhas = [
    ['Mais gols', artilheiro],
    ['Mais assistências', garcom],
    ['Mais jogos', maisJogos],
  ] as const;
  linhas
    .flatMap(([nome, j]) => (j ? [{ nome, j }] : []))
    .forEach(({ nome, j }, k) => {
      const y = 84 + k * 106;
      tela.surge(0.5 + k * 1.3, () => {
        tela.pin.tabua(14, y, 242, 94);
        tela.texto(nome, y + 18, 14, { x: 30, alinhar: 'left', cor: COR.placaSombra });
        tela.escudo(j.time, 50, y + 32, 2);
        tela.display(nomeNaTela(j), y + 48, 24, { x: 78, largura: 112, alinhar: 'left' });
        tela.texto(curto(j.time), y + 71, 13, { x: 78, largura: 112, alinhar: 'left' });
        tela.display(tela.conta(j.total, 0.7 + k * 1.3), y + 56, 42, { x: 242, largura: 50, alinhar: 'right', cor: COR.amarelo, espessura: 1.5, cabe: milhar(j.total) });
      }, { dy: 12 });
    });
}

/** Fogos de virada: explosões em pixel, sempre as mesmas em cada segundo. */
function fogos(tela: TelaDeCartela): void {
  const CORES = [COR.amarelo, '#F2607A', '#6FC3F2', VERDE];
  const ALTO = 150;
  for (let k = 0; k < 6; k++) {
    const ciclo = 1.8;
    const local = tela.t - 0.4 - k * 0.45;
    if (local < 0) continue;
    const volta = Math.floor(local / ciclo);
    const f = (local % ciclo) / ciclo;
    const cx = 28 + ((k * 83 + volta * 59) % 214);
    const cy = 20 + ((k * 47 + volta * 31) % (ALTO - 40));
    tela.pin.ctx.globalAlpha = Math.max(0, 1 - f * f * 1.1);
    for (let p = 0; p < 14; p++) {
      const ang = (p / 14) * Math.PI * 2 + k;
      const raio = 36 * (1 - (1 - f) ** 3) * (p % 2 ? 1 : 0.62);
      tela.pin.r(Math.round(cx + Math.cos(ang) * raio), Math.round(cy + Math.sin(ang) * raio + 10 * f * f), 3, 3, CORES[(k + volta + (p % 2)) % CORES.length]!);
    }
    tela.pin.ctx.globalAlpha = 1;
  }
}

function cartelaDaProxima(tela: TelaDeCartela, d: DadosDoFimDaTemporada): void {
  const proxima = d.temporada.numero + 1;
  if (d.retrospectiva) fogos(tela);
  tela.surge(0, () => {
    tela.display('Vem aí a', 74, 26);
    tela.display(`Temporada ${proxima}`, 112, 46 * tela.pulso(0.03), { cor: COR.amarelo, espessura: 1.5, largura: 236 });
  });
  tela.surge(1, () => {
    tela.pin.tabua(14, 152, 242, 70);
    tela.texto('Abertura', 172, 14, { cor: COR.placaSombra });
    tela.display(`Amanhã, às ${d.proxima.aberturaAs}h`, 198, 26, { largura: 222 });
  });
  const { mundialEm } = d.proxima;
  if (mundialEm) {
    const { dia } = dataDa({ estreia: mundialEm });
    const [, mes] = mundialEm.split('-');
    tela.surge(2, () => {
      tela.pin.tabua(14, 232, 242, 70);
      tela.estrela('mundial', 32, 258, 2.4);
      tela.texto(`Começa ${String(dia).padStart(2, '0')}/${mes}`, 252, 14, { x: 146, largura: 170, cor: COR.placaSombra });
      tela.display('Mundial da Mata', 278, 24, { x: 146, largura: 180 });
    });
  }
  const baixo = mundialEm ? 352 : 300;
  tela.surge(3, () => tela.display(d.retrospectiva ? `Feliz ${d.retrospectiva.ano + 1}!` : 'Vem jogar!', baixo, 44 * tela.pulso(), { cor: COR.amarelo, espessura: 1.5, largura: 236 }));
  tela.surge(3.5, () => tela.fila(d.times.slice(0, 8), baixo + 40, 2.4));
}

export function desenharQuadroDoFimDaTemporada(ctx: CanvasRenderingContext2D, roteiro: RoteiroDoFimDaTemporada, tVideo: number, o: { escudo?: CanvasImageSource } = {}): void {
  const q = roteiro.em(tVideo);
  const d = roteiro.dados;
  const r = d.retrospectiva;
  const n = d.temporada.numero;
  const tela = new TelaDeCartela(ctx, q.tempo, tVideo, o.escudo);
  switch (q.segmento.cartela) {
    case 'ABERTURA':
      tela.surge(0, () => tela.escudoGrandeDaLiga(92, 82), { dur: 0.5 });
      tela.surge(0.4, () => {
        tela.display(r ? 'Retrospectiva' : 'Fim da', 170, 36, { espessura: 1.5 });
        tela.display(r ? String(r.ano) : `Temporada ${n}`, r ? 220 : 212, r ? 64 : 46, { cor: COR.amarelo, espessura: 1.5 });
      });
      tela.surge(1.2, () => tela.fila(d.times.slice(0, 8), 268, 2.5));
      tela.surge(2, () => tela.display('OBRIGADO!', 364, 40 * tela.pulso(), { cor: '#FFFFFF', espessura: 1.5 }));
      if (r) tela.surge(2.6, () => tela.texto(`Fim da Temporada ${n}`, 400, 15, { cor: VERDE }));
      break;
    case 'NUMEROS':
      tela.titulo(`A Temporada ${n} em números`);
      tabuasDeNumeros(tela, [
        ['Jogadores', 'que entraram em campo', d.numeros.jogadores],
        ['Jogos', 'todos ao vivo', d.numeros.jogos],
        ['Gols', 'cada um narrado', d.numeros.gols],
      ]);
      break;
    case 'TEMPORADA':
      cartelaDaTemporada(tela, q.segmento.temporada!);
      break;
    case 'HISTORIA':
      tela.titulo(`${r!.quantas} Temporadas de Varzeão`);
      tabuasDeNumeros(tela, [
        ['Jogadores', 'desde a Temporada 1', r!.totais.jogadores],
        ['Jogos', 'desde o primeiro apito', r!.totais.jogos],
        ['Gols', 'e contando', r!.totais.gols],
      ]);
      break;
    case 'RECORDES':
      cartelaDosRecordes(tela, r!);
      break;
    case 'OBRIGADO': {
      tela.surge(0, () => {
        tela.display('Muito', 62, 36, { espessura: 1.5 });
        tela.display('obrigado!', 104, 48 * tela.pulso(0.03), { cor: COR.amarelo, espessura: 1.5 });
      });
      tela.surge(0.8, () => {
        tela.pin.tabua(14, 134, 242, 92);
        ['A cada um que comentou,', 'confirmou Presença, palpitou', 'e torceu pelo seu Time.'].forEach((f, k) => tela.texto(f, 158 + k * 22, 14, { largura: 222 }));
      });
      tela.grade(d.times, 246, { colunas: 5, passoX: 48, passoY: 42, escala: 1.5, de: 1.8 });
      tela.surge(4.2, () => tela.display('A Liga é de vocês', 432, 18, { cor: VERDE }));
      break;
    }
    case 'PROXIMA':
      cartelaDaProxima(tela, d);
      break;
  }
  escurecerTela(ctx, q.escurecer);
}

/** A lista dos campeões por escrito, para a legenda: "Série A: Onça · Copa: Jacaré". */
export const campeoesPorEscrito = (t: TemporadaNoReels): string => lista(t.campeoes.map((c) => `${curto(c.time)} (${TITULO_NA_TELA[c.titulo].nome})`));
