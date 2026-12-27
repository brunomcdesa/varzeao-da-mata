/**
 * Virada da Temporada (ADR-0224): os Reels de Fim da Temporada e de Abertura da próxima, com data e
 * dados tirados do banco. As regras puras (horários, última do ano, novidades) estão no shared.
 */
import {
  diasAteADecisao,
  diasDoMundial,
  edicaoDoMundial,
  ehUltimaDecisaoDoAno,
  FALA_DO_TIME,
  HORA_DA_ABERTURA,
  HORA_DA_SUPERCOPA,
  NOVIDADES_DA_TEMPORADA,
  reelsDaVirada,
  TEMPORADAS_NA_RETROSPECTIVA,
  timesQueTrocamDeSerie,
  type JogadorPublico,
  type LigaPublica,
  type ReelsProgramado,
  type TemporadaNaHistoria,
  type TimeId,
} from '@liga/shared';
import { campeoesPorEscrito, type DadosDaAberturaAutomatica, type DadosDoFimDaTemporada, type JogadorEmDestaque, type TemporadaNoReels } from '@liga/renderer';
import type { Banco } from '../banco.js';
import { somarDias } from '../calendario.js';
import { timesDoMundialNoBanco } from '../mundial.js';
import { estrelasNoBanco } from '../mataMata.js';
import { seriesDaTemporada } from '../series.js';
import { exportarSite } from '../site.js';
import { supercopaDaTemporada } from '../supercopa.js';
import { diaEscrito, lista } from './datas.js';
import { AindaNaoDa, numerosDaHistoria, numerosDaTemporada, timesDaTemporada } from './numeros.js';

interface TemporadaNoBanco {
  id: number;
  numero: number;
  status: string;
  /** Dia do jogo que decide a Liga, AAAA-MM-DD. */
  decisao: string;
}

/** As Temporadas mais novas com Fase de Liga marcada, da mais nova para a mais velha. */
async function ultimasTemporadas(banco: Banco, quantas: number): Promise<TemporadaNoBanco[]> {
  const linhas = (
    await banco.query<Omit<TemporadaNoBanco, 'decisao'> & { fim: string }>(
      `SELECT t.id, t.numero, t.status, to_char(max(r.data), 'YYYY-MM-DD') AS fim FROM temporada t JOIN rodada r ON r.temporada_id = t.id AND r.fase = 'LIGA'
        GROUP BY t.id, t.numero, t.status ORDER BY t.numero DESC LIMIT $1`,
      [quantas],
    )
  ).rows;
  return linhas.map(({ fim, ...t }) => ({ ...t, decisao: somarDias(fim, diasAteADecisao(t.numero)) }));
}

/** Os Reels da virada das duas últimas Temporadas: quando a nova nasce, a Abertura ainda é da virada da anterior. */
export async function viradasNoBanco(banco: Banco): Promise<ReelsProgramado[]> {
  return (await ultimasTemporadas(banco, 2)).flatMap((t) => reelsDaVirada(t.numero, t.decisao));
}

// ---------------------------------------------------------------- Fim da Temporada

const emDestaque = (j: { username: string; apelido?: string | null; time: TimeId }, total: number): JogadorEmDestaque => ({ username: j.username, apelido: j.apelido ?? null, time: j.time, total });

function temporadaNoReels(t: TemporadaNaHistoria): TemporadaNoReels {
  const titulos = [
    ['A', t.campeao],
    ['B', t.serieB?.campeao],
    ['COPA', t.copa?.campeao],
    ['SUPERCOPA', t.supercopa?.campeao],
    ['MUNDIAL', t.mundial?.campeao],
  ] as const;
  return {
    numero: t.numero,
    campeoes: titulos.flatMap(([titulo, time]) => (time ? [{ titulo, time }] : [])),
    ...(t.artilheiro ? { artilheiro: emDestaque(t.artilheiro, t.artilheiro.gols) } : {}),
  };
}

/** Quem tem mais em toda a Liga (desempate: menos jogos, depois quem chegou antes). */
function recordista(jogadores: readonly JogadorPublico[], campo: 'gols' | 'assistencias' | 'jogos'): JogadorEmDestaque | undefined {
  const [topo] = jogadores.filter((j) => j[campo] > 0).sort((a, b) => b[campo] - a[campo] || a.jogos - b.jogos || Number(a.id) - Number(b.id));
  return topo && emDestaque(topo, topo[campo]);
}

/** Dados do Fim da Temporada `numero`. Lança `AindaNaoDa` enquanto ela não acabou de verdade. */
export async function dadosDoFimDaTemporada(banco: Banco, numero: number, agora = new Date()): Promise<DadosDoFimDaTemporada> {
  const t = (await ultimasTemporadas(banco, 2)).find((x) => x.numero === numero);
  if (t?.status !== 'ENCERRADA') throw new AindaNaoDa(`A Temporada ${numero} ainda não acabou.`);
  const numeros = await numerosDaTemporada(banco, numero);
  const { arquivos } = await exportarSite(banco, agora);
  const historia = (arquivos.get('liga.json') as LigaPublica).temporadas.filter((x) => x.numero <= numero).sort((a, b) => a.numero - b.numero);
  const atual = historia.at(-1);
  if (atual?.numero !== numero || !atual.campeao) throw new AindaNaoDa(`O jogo que decide a Temporada ${numero} ainda está no ar.`);
  const abreComMundial = (await timesDoMundialNoBanco(banco, numero + 1)).length > 0;
  const jogadores = arquivos.get('jogadores.json') as JogadorPublico[];
  const [artilheiro, garcom, maisJogos] = (['gols', 'assistencias', 'jogos'] as const).map((campo) => recordista(jogadores, campo));
  return {
    numeros,
    times: await timesDaTemporada(banco, numero),
    temporada: temporadaNoReels(atual),
    ...(ehUltimaDecisaoDoAno(t.decisao)
      ? {
          retrospectiva: {
            ano: Number(t.decisao.slice(0, 4)),
            quantas: historia.length,
            temporadas: historia.slice(-TEMPORADAS_NA_RETROSPECTIVA).map(temporadaNoReels),
            totais: await numerosDaHistoria(banco, numero),
            recordes: { ...(artilheiro ? { artilheiro } : {}), ...(garcom ? { garcom } : {}), ...(maisJogos ? { maisJogos } : {}) },
          },
        }
      : {}),
    // O Mundial começa 2 dias depois da decisão: no do meio saem o Craque e a Abertura.
    proxima: { aberturaAs: HORA_DA_ABERTURA, ...(abreComMundial ? { mundialEm: somarDias(t.decisao, 2) } : {}) },
  };
}

export function legendaDoReelsDeFim(d: DadosDoFimDaTemporada): string {
  const { numero } = d.temporada;
  const r = d.retrospectiva;
  const n = d.numeros;
  return [
    r ? `🎆 Retrospectiva ${r.ano}: acabou a Temporada ${numero}, a última do ano! Obrigado a cada um que faz o Varzeão da Mata.` : `🏆 Fim da Temporada ${numero}! Obrigado a cada um que comentou, confirmou Presença, palpitou e torceu pelo seu Time.`,
    '',
    ...(r ? ['🏆 Os campeões:', ...r.temporadas.map((t) => `T${t.numero}: ${campeoesPorEscrito(t)}`)] : [`🏆 Campeões: ${campeoesPorEscrito(d.temporada)}.`]),
    '',
    `📊 Temporada ${numero}: ${n.jogadores} Jogadores em campo, ${n.jogos} jogos e ${n.gols} gols.`,
    ...(r ? [`🌳 Desde a Temporada 1: ${r.totais.jogadores} Jogadores, ${r.totais.jogos} jogos e ${r.totais.gols} gols.`] : []),
    '',
    `👀 Amanhã, às ${d.proxima.aberturaAs}h, sai a Abertura da Temporada ${numero + 1}.${d.proxima.mundialEm ? ` Ela começa com o Mundial da Mata, ${diaEscrito(d.proxima.mundialEm).texto}!` : ''}`,
    ...(r ? [`🥂 Feliz ${r.ano + 1}!`] : []),
    '',
    '#varzeaodamata #futebol #varzea',
  ].join('\n');
}

// ---------------------------------------------------------------- Abertura

/** Primeiro dia da Liga, da Copa e do Mundial da Temporada, e quantas Rodadas a Liga tem. */
async function agendaDaTemporada(banco: Banco, temporadaId: number) {
  return (
    await banco.query<{ liga: string | null; rodadas: number; copa: string | null; mundial: string | null }>(
      `SELECT to_char(min(r.data) FILTER (WHERE r.fase = 'LIGA'), 'YYYY-MM-DD') AS liga,
              coalesce(max(r.numero) FILTER (WHERE r.fase = 'LIGA'), 0)::int AS rodadas,
              to_char(min(r.data) FILTER (WHERE p.copa_etapa NOT IN ('SUPERCOPA', 'MUNDIAL')), 'YYYY-MM-DD') AS copa,
              to_char(min(r.data) FILTER (WHERE p.copa_etapa = 'MUNDIAL'), 'YYYY-MM-DD') AS mundial
         FROM rodada r LEFT JOIN partida p ON p.rodada_id = r.id AND NOT p.amistoso WHERE r.temporada_id = $1`,
      [temporadaId],
    )
  ).rows[0]!;
}

/** Dados da Abertura da Temporada `numero`. Lança `AindaNaoDa` enquanto ela não nasceu. */
export async function dadosDaAbertura(banco: Banco, numero: number): Promise<DadosDaAberturaAutomatica> {
  const [t, anterior] = await ultimasTemporadas(banco, 2);
  if (t?.numero !== numero) throw new AindaNaoDa(`A Temporada ${numero} ainda não nasceu.`);
  const { A, B } = await seriesDaTemporada(banco, t.id);
  const antes = anterior ? await seriesDaTemporada(banco, anterior.id) : { A: [], B: [] };
  const dias = await agendaDaTemporada(banco, t.id);
  const doMundial = dias.mundial ? await timesDoMundialNoBanco(banco, numero) : [];
  const supercopa = await supercopaDaTemporada(banco, numero);
  return {
    temporada: numero,
    estrelas: await estrelasNoBanco(banco),
    serieA: A,
    serieB: B,
    subiram: A.filter((x) => antes.B.includes(x)),
    cairam: B.filter((x) => antes.A.includes(x)),
    trocam: timesQueTrocamDeSerie(numero),
    rodadas: dias.rodadas,
    ligaEm: dias.liga!,
    ...(dias.copa ? { copaEm: dias.copa } : {}),
    ...(dias.mundial ? { mundial: { edicao: edicaoDoMundial(numero), times: doMundial, comeca: dias.mundial, final: somarDias(dias.mundial, diasDoMundial(doMundial.length) - 1) } } : {}),
    ...(supercopa ? { supercopa } : {}),
    novidades: NOVIDADES_DA_TEMPORADA[numero] ?? [],
  };
}

export function legendaDaAberturaAutomatica(d: DadosDaAberturaAutomatica): string {
  const quando = (dia: string) => diaEscrito(dia).texto;
  const s = d.supercopa;
  return [
    `⚽ Vem aí a Temporada ${d.temporada} do Varzeão da Mata!`,
    '',
    ...(d.mundial ? [`🌍 Mundial da Mata: começa ${quando(d.mundial.comeca)}, Final ${quando(d.mundial.final)}.`] : []),
    ...(s ? [`🏆 Supercopa: ${FALA_DO_TIME[s.mandante].curto} × ${FALA_DO_TIME[s.visitante].curto}, ${quando(s.dia)}, às ${HORA_DA_SUPERCOPA}h.`] : []),
    ...(d.copaEm ? [`💚 Copa: ${quando(d.copaEm)}.`] : []),
    `📅 Liga: ${quando(d.ligaEm)}. ${d.rodadas} Rodadas em pontos corridos, turno e returno. Sobem ${d.trocam} e caem ${d.trocam}.`,
    '',
    `🥇 Série A: ${lista(d.serieA)}`,
    `🥈 Série B: ${lista(d.serieB)}`,
    ...(d.novidades.length ? ['', '✨ Novidades:', ...d.novidades.map((x) => `👉 ${x.titulo}: ${x.apoio}`)] : []),
    '',
    'Pra jogar, comente:',
    '👉 ENTRO + TIME + POSIÇÃO',
    ...(s ? ['🔒 Transferências só abrem depois da Supercopa.'] : []),
    '',
    '#varzeaodamata #futebol #varzea',
  ].join('\n');
}
