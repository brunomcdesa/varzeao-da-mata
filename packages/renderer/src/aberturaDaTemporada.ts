/**
 * Reels de Abertura de qualquer Temporada em pontos corridos (ADR-0223): o que vem primeiro (Mundial
 * e Supercopa, se houver), as Séries com quem subiu e caiu, como funciona a Liga, as novidades, a
 * agenda e a chamada. Tudo vem dos dados. As Aberturas da T2 à T4 moram em `aberturaTemporada.ts`.
 */
import { FALA_DO_TIME, HORA_DA_SUPERCOPA, type Estrelas, type NovidadeDaTemporada, type TimeId } from '@liga/shared';
import { dataDa, horaFalada, lista, NUMERO_FALADO } from './apresentacao.js';
import type { Fala } from './narracao.js';
import { COR } from './pixel.js';
import { RoteiroDeCartelas, escurecerTela, type MinimosDaNarracao } from './roteiroDeCartelas.js';
import { MEIO, TelaDeCartela, VERDE } from './telaDeCartela.js';

export interface DadosDaAberturaAutomatica {
  temporada: number;
  /** Estrelas de Título nos escudos (ADR-0060). */
  estrelas?: Partial<Record<TimeId, Estrelas>>;
  serieA: readonly TimeId[];
  serieB: readonly TimeId[];
  /** Quem trocou de Série desde a Temporada anterior. */
  subiram: readonly TimeId[];
  cairam: readonly TimeId[];
  /** Quantos sobem e quantos caem no fim desta. */
  trocam: number;
  rodadas: number;
  /** Dias AAAA-MM-DD. */
  ligaEm: string;
  copaEm?: string;
  mundial?: { edicao: number; times: readonly TimeId[]; comeca: string; final: string };
  supercopa?: { mandante: TimeId; visitante: TimeId; dia: string };
  novidades: readonly NovidadeDaTemporada[];
}

type CartelaDaAbertura = 'ABERTURA' | 'MUNDIAL' | 'SUPERCOPA' | 'SERIES' | 'LIGA' | 'NOVIDADES' | 'AGENDA' | 'CHAMADA';
const DURACAO_BASE: Record<CartelaDaAbertura, number> = { ABERTURA: 4.5, MUNDIAL: 7, SUPERCOPA: 6.5, SERIES: 7.5, LIGA: 7.5, NOVIDADES: 8, AGENDA: 7, CHAMADA: 6.5 };

const cartelasDaAbertura = (d: DadosDaAberturaAutomatica): CartelaDaAbertura[] => [
  'ABERTURA',
  ...(d.mundial ? (['MUNDIAL'] as const) : []),
  ...(d.supercopa ? (['SUPERCOPA'] as const) : []),
  'SERIES',
  'LIGA',
  ...(d.novidades.length ? (['NOVIDADES'] as const) : []),
  'AGENDA',
  'CHAMADA',
];

export class RoteiroDaAberturaAutomatica extends RoteiroDeCartelas<CartelaDaAbertura> {
  constructor(
    readonly dados: DadosDaAberturaAutomatica,
    minimos: MinimosDaNarracao = {},
  ) {
    super(cartelasDaAbertura(dados), DURACAO_BASE, minimos);
  }
}

// ---------------------------------------------------------------- narração

export const NARRADOR_DA_ABERTURA = 'DITO';

const curto = (t: TimeId) => FALA_DO_TIME[t].curto;
const falado = (n: number) => (n > 1 && NUMERO_FALADO[n]) || String(n);
/** "sexta, dia primeiro", "domingo, dia quatro". */
const diaFalado = (dia: string): string => {
  const d = dataDa({ estreia: dia });
  return `${d.semana}, dia ${d.dia === 1 ? 'primeiro' : falado(d.dia)}`;
};
const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function narracaoDaAberturaAutomatica(roteiro: RoteiroDaAberturaAutomatica): Fala[] {
  const d = roteiro.dados;
  const n = d.temporada;
  const fala = (c: CartelaDaAbertura): string => {
    switch (c) {
      case 'ABERTURA':
        return `Vem aí a temporada ${falado(n)} do Varzeão da Mata!`;
      case 'MUNDIAL':
        return `Ela abre com o Mundial da Mata! ${falado(d.mundial!.times.length).replace(/^./, (l) => l.toUpperCase())} times num mata-mata, começando ${diaFalado(d.mundial!.comeca)}. A Final é ${diaFalado(d.mundial!.final)}.`;
      case 'SUPERCOPA':
        return `Tem Supercopa ${diaFalado(d.supercopa!.dia)}, às ${horaFalada(HORA_DA_SUPERCOPA, true)}: ${curto(d.supercopa!.mandante)} contra ${curto(d.supercopa!.visitante)}. Jogo único!`;
      case 'SERIES':
        return [
          `São ${falado(d.serieA.length + d.serieB.length)} times em duas séries.`,
          ...(d.subiram.length ? [`${d.subiram.length > 1 ? 'Subiram' : 'Subiu'} para a Série A: ${lista(d.subiram.map(curto))}.`] : []),
          ...(d.cairam.length ? [`${d.cairam.length > 1 ? 'Caíram' : 'Caiu'} para a Série B: ${lista(d.cairam.map(curto))}.`] : []),
        ].join(' ');
      case 'LIGA':
        return `A Liga é em pontos corridos: ${falado(d.rodadas)} rodadas, turno e returno, uma por dia. Quem somar mais pontos é o campeão. ${falado(d.trocam).replace(/^./, (l) => l.toUpperCase())} sobem e ${falado(d.trocam)} caem.`;
      case 'NOVIDADES':
        return `E tem novidade: ${lista(d.novidades.map((x) => minuscula(x.titulo.replace(/^\d+/, (k) => falado(Number(k))))))}.`;
      case 'AGENDA':
        return `${d.copaEm ? `A Copa começa ${diaFalado(d.copaEm)}. ` : ''}A Liga começa ${diaFalado(d.ligaEm)}.`;
      case 'CHAMADA':
        return 'Quer jogar? Comenta ENTRO, o time e a posição, e garante a sua vaga!';
    }
  };
  return roteiro.segmentos.map((s, i): Fala => {
    const animado = s.cartela !== 'SERIES' && s.cartela !== 'LIGA' && s.cartela !== 'AGENDA';
    return { id: `abertura-automatica-${i}`, texto: fala(s.cartela), inicio: s.inicio + 0.35, limite: s.fim, tom: animado ? 'animado' : 'normal', segmento: i, parte: 'antes' };
  });
}

// ---------------------------------------------------------------- desenho

/** "sexta, 01/01". */
const diaNaTela = (dia: string): string => {
  const [, m, d] = dia.split('-');
  return `${dataDa({ estreia: dia }).semana}, ${d}/${m}`;
};

/** Tábuas empilhadas de duas linhas: um nome pequeno e o que importa grande. */
function tabuas(tela: TelaDeCartela, linhas: readonly (readonly [nome: string, valor: string])[], o: { y: number; passo: number; de: number; cada: number }): void {
  linhas.forEach(([nome, valor], k) => {
    const y = o.y + k * o.passo;
    const alto = o.passo - 8;
    tela.surge(o.de + k * o.cada, () => {
      tela.pin.tabua(14, y, 242, alto);
      tela.texto(nome, y + alto * 0.3, 14, { largura: 222, cor: COR.placaSombra });
      tela.display(valor, y + alto * 0.66, 25, { largura: 222 });
    }, { dy: 12 });
  });
}

function agenda(d: DadosDaAberturaAutomatica): (readonly [string, string])[] {
  return [
    ...(d.mundial ? [['Mundial da Mata', diaNaTela(d.mundial.comeca)] as const] : []),
    ...(d.supercopa ? [['Supercopa', diaNaTela(d.supercopa.dia)] as const] : []),
    ...(d.copaEm ? [['Copa', diaNaTela(d.copaEm)] as const] : []),
    ['Liga', diaNaTela(d.ligaEm)] as const,
  ];
}

function cartelaDasSeries(tela: TelaDeCartela, d: DadosDaAberturaAutomatica): void {
  tela.titulo(`${d.serieA.length + d.serieB.length} Times, 2 Séries`);
  ([['Série A', d.serieA, d.subiram, 'subiu'], ['Série B', d.serieB, d.cairam, 'caiu']] as const).forEach(([nome, times, novos, verbo], k) => {
    const y = 72 + k * 180;
    const de = 0.4 + k * 2.4;
    tela.surge(de, () => {
      tela.pin.tabua(12, y, 246, 172);
      tela.display(nome, y + 18, 20, { cor: COR.amarelo });
    });
    times.forEach((time, i) => {
      const cx = MEIO + ((i % 5) - 2) * 46;
      const yy = y + 34 + Math.floor(i / 5) * 66;
      tela.surge(de + 0.3 + i * 0.08, () => {
        const novo = novos.includes(time);
        tela.escudo(time, cx, yy, 1.6);
        tela.texto(curto(time), yy + 46, 9, { x: cx, largura: 44 });
        if (novo) tela.texto(verbo, yy + 56, 9, { x: cx, largura: 44, cor: verbo === 'subiu' ? '#7FD36B' : '#FF9C8A' });
      }, { dy: 8 });
    });
  });
}

export function desenharQuadroDaAberturaAutomatica(ctx: CanvasRenderingContext2D, roteiro: RoteiroDaAberturaAutomatica, tVideo: number, o: { escudo?: CanvasImageSource } = {}): void {
  const q = roteiro.em(tVideo);
  const d = roteiro.dados;
  const tela = new TelaDeCartela(ctx, q.tempo, tVideo, o.escudo);
  switch (q.segmento.cartela) {
    case 'ABERTURA':
      tela.surge(0, () => tela.escudoGrandeDaLiga(100, 96), { dur: 0.6, dy: -20 });
      tela.surge(0.5, () => {
        tela.display('Temporada', 196, 34, { espessura: 1.5 });
        tela.display(String(d.temporada), 258, 84 * tela.pulso(0.05), { cor: COR.amarelo, espessura: 2 });
      });
      tela.surge(1.2, () => {
        tela.pin.tabua(60, 306, 150, 30);
        tela.display('vem aí!', 321, 18);
      });
      tela.grade([...d.serieA, ...d.serieB], 352, { colunas: 10, passoX: 26, passoY: 34, escala: 1.15, de: 1.6 });
      break;
    case 'MUNDIAL': {
      const m = d.mundial!;
      tela.titulo('Abre com o Mundial');
      tela.surge(0.4, () => {
        tela.estrela('mundial', MEIO - 14, 74, 4);
        tela.display('Mundial da Mata', 124, 27, { cor: COR.amarelo, espessura: 1.5 });
        tela.texto(`Edição ${m.edicao}: ${m.times.length} Times, mata-mata`, 148, 14);
      });
      tela.grade(m.times, 170, { colunas: 4, passoX: 58, passoY: 56, escala: 1.7, de: 1, nomes: true });
      const base = 174 + Math.ceil(m.times.length / 4) * 56;
      tabuas(tela, [['Começa', diaNaTela(m.comeca)], ['Final', diaNaTela(m.final)]], { y: Math.min(base, 306), passo: 66, de: 2.4, cada: 0.6 });
      break;
    }
    case 'SUPERCOPA': {
      const s = d.supercopa!;
      tela.titulo('Supercopa');
      ([[s.mandante, 72, -1], [s.visitante, 198, 1]] as const).forEach(([time, cx]) =>
        tela.surge(0.4, () => {
          tela.escudo(time, cx, 104, 4.6);
          tela.display(curto(time), 236, 24, { x: cx, largura: 116 });
        }, { dy: 14 }),
      );
      tela.surge(0.9, () => tela.display('×', 160, 40 * tela.pulso(), { cor: COR.amarelo, espessura: 1.5 }));
      tabuas(tela, [[diaNaTela(s.dia), `às ${HORA_DA_SUPERCOPA}h`]], { y: 270, passo: 84, de: 1.6, cada: 0 });
      tela.surge(2.4, () => tela.texto('Jogo único, pênaltis no empate', 382, 14, { cor: VERDE }));
      tela.surge(3, () => tela.texto('Transferências só abrem depois dela', 404, 13));
      break;
    }
    case 'SERIES':
      cartelaDasSeries(tela, d);
      break;
    case 'LIGA':
      tela.titulo('Liga em pontos corridos');
      tabuas(
        tela,
        [
          ['Turno e returno', `${d.rodadas} Rodadas`],
          ['Quem somar mais pontos', 'É o campeão'],
          ['Da Série B para a A', `Sobem ${d.trocam}`],
          ['Da Série A para a B', `Caem ${d.trocam}`],
        ],
        { y: 80, passo: 84, de: 0.4, cada: 1.1 },
      );
      break;
    case 'NOVIDADES': {
      tela.titulo(`Novidades da T${d.temporada}`);
      const passo = Math.min(84, 344 / d.novidades.length);
      d.novidades.forEach((x, k) => {
        const y = 80 + k * passo;
        tela.surge(0.4 + k * 1, () => {
          tela.pin.tabua(14, y, 242, passo - 8);
          tela.display(x.titulo, y + passo * 0.31, 24, { largura: 222, cor: COR.amarelo });
          tela.texto(x.apoio, y + passo * 0.63, 14, { largura: 222 });
        }, { dy: 12 });
      });
      break;
    }
    case 'AGENDA': {
      tela.titulo('Anota aí');
      tabuas(tela, agenda(d), { y: 80, passo: 84, de: 0.4, cada: 0.8 });
      break;
    }
    case 'CHAMADA':
      tela.surge(0, () => tela.display('Quer jogar?', 72, 40, { espessura: 1.5 }));
      tela.surge(0.6, () => {
        tela.pin.tabua(14, 112, 242, 122);
        tela.texto('Comente', 132, 15, { cor: COR.placaSombra });
        tela.display('ENTRO', 162, 38 * tela.pulso(0.03), { cor: COR.amarelo, espessura: 1.5 });
        tela.display('+ Time + Posição', 202, 26, { largura: 222 });
      });
      tela.surge(1.6, () => tela.texto(`Ex.: ENTRO ${curto(d.serieB[0] ?? d.serieA[0]!).toUpperCase()} ATACANTE`, 256, 14, { cor: VERDE }));
      tela.surge(2, () => tela.fila(d.serieA.slice(0, 8), 290, 2.5));
      tela.surge(2.6, () => tela.escudoGrandeDaLiga(392, 70));
      break;
  }
  escurecerTela(ctx, q.escurecer);
}
