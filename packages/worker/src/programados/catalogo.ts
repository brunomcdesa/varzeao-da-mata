/**
 * Catálogo dos Reels Programados: para cada id, de que Temporada ele fala, a legenda e a gravação. O
 * job não conhece nenhum Reels pelo nome; Programado novo = uma entrada aqui. Os da virada da
 * Temporada (ADR-0226) não têm entrada por Temporada: o id já diz tudo.
 */
import { DIAS_DA_COPA, viradaDoId, type TimeId } from '@liga/shared';
import { DADOS_DA_ABERTURA_T2, REELS_DA_T5, dadosDaAberturaT3 } from '@liga/renderer';
import type { Banco } from '../banco.js';
import { somarDias } from '../calendario.js';
import { estrelasNoBanco } from '../mataMata.js';
import { dadosDaChaveDoMundial, dadosDaExplicacaoDoMundial } from '../mundial.js';
import { seriesDaTemporada } from '../series.js';
import {
  dadosDoAgradecimentoT1,
  dadosDoAgradecimentoT2,
  dadosDoPerfilDoTime,
  dadosDoRebalanceamentoT2,
  legendaDaAbertura,
  legendaDaMudancaDeEndereco,
  legendaDasNovidades,
  legendaDoAgradecimentoT1,
  legendaDoAgradecimentoT2,
  legendaDoPerfilDoTime,
  legendaDoRebalanceamentoT2,
} from './legendasDaT2.js';
import { legendaDaAberturaT3, legendaDasNovidadesT3, legendaDosAmistosos } from './legendasDaT3.js';
import { legendaDaExplicacaoDoMundial, legendaDasNovidadesT4 } from './legendasDaT4.js';
import { legendaDaChaveDoMundial } from './chaveDoMundial.js';
import { datasDasNovidadesT5, idDaT5, legendaDasNovidadesT5, reelsDaT5 } from './novidadesDaT5.js';
import { dadosDaAbertura, dadosDoFimDaTemporada, legendaDaAberturaAutomatica, legendaDoReelsDeFim } from './virada.js';

type Gravacao = typeof import('@liga/renderer/gravacao');
type ReelsDeNovidades = Parameters<Gravacao['dadosDasNovidades']>[0];

/** O que uma entrada sabe na hora de gravar e de escrever a legenda. */
export interface ContextoDoReels {
  banco: Banco;
  id: string;
  /** Primeiro dia da Temporada de que o Reels fala. */
  estreia: string;
  publicarEm: string;
  agora: Date;
}

export interface EntradaDoCatalogo {
  /** A Temporada de que o Reels fala, e o primeiro dia previsto se ela ainda não está no banco. */
  temporada: number;
  estreiaPrevista?: string;
  /** Quadro do vídeo que vira capa (padrão: 1,5 s). */
  capaEmMs?: number;
  legenda(c: ContextoDoReels): string | Promise<string>;
  gravar(g: Gravacao, c: ContextoDoReels, saida: string): Promise<unknown>;
}

const opcoes = (saida: string) => ({ saida, crf: 18 });

/** Entrada em que o vídeo e a legenda usam os mesmos dados, lidos do banco na hora. */
function comDados<D>(ler: (c: ContextoDoReels) => Promise<D>, legenda: (dados: D) => string, gravar: (g: Gravacao, dados: D, o: { saida: string; crf: number }) => Promise<unknown>): Pick<EntradaDoCatalogo, 'legenda' | 'gravar'> {
  return {
    legenda: async (c) => legenda(await ler(c)),
    gravar: async (g, c, saida) => gravar(g, await ler(c), opcoes(saida)),
  };
}

/** Novidades (ADR-0063): Partidas de exemplo, sempre as mesmas. "novidades-t3-loja" vira o Reels T3_LOJA. */
const novidades = (legenda: EntradaDoCatalogo['legenda']): Pick<EntradaDoCatalogo, 'legenda' | 'gravar'> => ({
  legenda,
  gravar: (g, c, saida) => {
    const reels = c.id.slice('novidades-'.length).toUpperCase().replaceAll('-', '_') as ReelsDeNovidades;
    return g.gravarNovidades(g.dadosDasNovidades(reels, { estreia: c.estreia, publicadoEm: c.publicarEm }), opcoes(saida));
  },
});

/** As Séries de uma Temporada pelo número. */
export async function seriesDaTemporadaPeloNumero(banco: Banco, numero: number): Promise<{ A: TimeId[]; B: TimeId[] }> {
  const t = (await banco.query<{ id: number }>(`SELECT id FROM temporada WHERE numero = $1`, [numero])).rows[0];
  if (!t) throw new Error(`A Temporada ${numero} ainda não existe`);
  const s = await seriesDaTemporada(banco, t.id);
  return { A: [...s.A], B: [...s.B] };
}

const T2 = { temporada: 2, estreiaPrevista: '2026-11-19' };
/** Da T3 em diante, a estreia é o primeiro dia da Copa. */
const T3 = { temporada: 3, estreiaPrevista: '2026-11-30' };
const T4 = { temporada: 4, estreiaPrevista: '2026-12-13' };

const NOVIDADES_T2 = { ...T2, ...novidades((c) => legendaDasNovidades(c.id, c.estreia, c.publicarEm)) };
const NOVIDADES_T3 = { ...T3, ...novidades((c) => legendaDasNovidadesT3(c.id, c.estreia, c.publicarEm)) };
const NOVIDADES_T4 = { ...T4, ...novidades((c) => legendaDasNovidadesT4(c.id)) };

/** Novidades da T5 (ADR-0230): as datas vêm do calendário já criado. */
const NOVIDADES_T5: EntradaDoCatalogo = {
  temporada: 5,
  estreiaPrevista: '2027-01-01',
  legenda: async (c) => legendaDasNovidadesT5(reelsDaT5(c.id), await datasDasNovidadesT5(c.banco)),
  gravar: async (g, c, saida) => g.gravarNovidadesT5(g.dadosDasNovidadesT5(reelsDaT5(c.id), await datasDasNovidadesT5(c.banco)), opcoes(saida)),
};

// Sem pedir nome de Time nos comentários: a coleta poderia ler como pedido.
const LEGENDA_DO_ANO_NOVO = [
  'O juiz olhou pro relógio e levantou a placa: +1. ⏱️',
  '',
  'Mais um minuto de 2026. Mais um ano de Varzeão. 🌿⚽',
  '',
  '20 Times, 20 escudos no céu e uma mata inteira fazendo barulho. Valeu a cada um que vestiu a camisa, comemorou e sofreu junto. 🎆',
  '',
  '🐆🦥🐒🦜🐊🐍🐺🦁🐬🐢🦉🪲🦂🕷️',
  '',
  'Feliz 2027! Marca quem vai virar o ano com você. 👇',
  '',
  '#VarzeaoDaMata #FelizAnoNovo #Feliz2027 #Futebol #PixelArt',
].join('\n');

const CATALOGO: Readonly<Record<string, EntradaDoCatalogo>> = {
  'agradecimento-t1': { ...T2, ...comDados((c) => dadosDoAgradecimentoT1(c.banco, { publicarEm: c.publicarEm }), legendaDoAgradecimentoT1, (g, d, o) => g.gravarAgradecimentoT1(d, o)) },
  'abertura-t2': {
    ...T2,
    legenda: (c) => legendaDaAbertura(2, c.estreia),
    gravar: async (g, c, saida) => g.gravarAberturaDaTemporada({ ...DADOS_DA_ABERTURA_T2, estreia: c.estreia, estrelas: await estrelasNoBanco(c.banco) }, opcoes(saida)),
  },
  'rebalanceamento-t2': { ...T2, ...comDados((c) => dadosDoRebalanceamentoT2(c.banco, c.estreia), legendaDoRebalanceamentoT2, (g, d, o) => g.gravarRebalanceamentoT2(d, o)) },
  'novidades-campo': NOVIDADES_T2,
  'novidades-capitao': NOVIDADES_T2,
  'novidades-jogador': NOVIDADES_T2,
  'novidades-site': NOVIDADES_T2,
  'perfil-do-time': { ...T2, ...comDados((c) => dadosDoPerfilDoTime(c.banco), legendaDoPerfilDoTime, (g, d, o) => g.gravarPerfilDoTime(d, o)) },
  'mudanca-de-endereco': { ...T2, legenda: legendaDaMudancaDeEndereco, gravar: (g, _, saida) => g.gravarMudancaDeEndereco(opcoes(saida)) },

  // Fim da T2 (ADR-0117): a "estreia" é a da T3, que o Reels chama.
  'agradecimento-t2': { ...T3, ...comDados((c) => dadosDoAgradecimentoT2(c.banco, { publicarEm: c.publicarEm, copaEm: c.estreia }), legendaDoAgradecimentoT2, (g, d, o) => g.gravarAgradecimentoT2(d, o)) },
  'abertura-t3': {
    ...T3,
    legenda: async (c) => {
      const s = await seriesDaTemporadaPeloNumero(c.banco, 3);
      return legendaDaAberturaT3(s.A, s.B, c.estreia);
    },
    gravar: async (g, c, saida) => {
      const s = await seriesDaTemporadaPeloNumero(c.banco, 3);
      return g.gravarAberturaDaTemporada(dadosDaAberturaT3({ serieA: s.A, serieB: s.B, estreia: c.estreia, estreiaDaLiga: somarDias(c.estreia, DIAS_DA_COPA), estrelas: await estrelasNoBanco(c.banco) }), opcoes(saida));
    },
  },
  'novidades-t3-campo': NOVIDADES_T3,
  'novidades-t3-loja': NOVIDADES_T3,
  'novidades-t3-palpite': NOVIDADES_T3,
  'novidades-t3-capitao': NOVIDADES_T3,
  'novidades-t3-loja2': NOVIDADES_T3,
  'novidades-t3-tecnico': NOVIDADES_T3,
  amistosos: { ...T3, legenda: legendaDosAmistosos, gravar: (g, _, saida) => g.gravarAmistosos(opcoes(saida)) },

  'novidades-t4-tecnico': NOVIDADES_T4,
  'novidades-t4-uniforme': NOVIDADES_T4,
  'novidades-t4-loja': NOVIDADES_T4,
  'novidades-t4-loja2': NOVIDADES_T4,
  'novidades-t4-treino': NOVIDADES_T4,
  'novidades-t4-onze': NOVIDADES_T4,
  'novidades-t4-partida-longa': NOVIDADES_T4,
  'novidades-t4-expansao': NOVIDADES_T4,
  'novidades-t4-apoie': NOVIDADES_T4,
  'novidades-t4-ideias': NOVIDADES_T4,
  'mundial-da-mata': { ...T4, ...comDados((c) => dadosDaExplicacaoDoMundial(c.banco, 5), legendaDaExplicacaoDoMundial, (g, d, o) => g.gravarExplicacaoDoMundial(d, o)) },
  // Capa: "Feliz 2027" com os 20 escudos no céu.
  'ano-novo-2027': { temporada: 5, estreiaPrevista: '2027-01-01', capaEmMs: 14_000, legenda: () => LEGENDA_DO_ANO_NOVO, gravar: (g, _, saida) => g.gravarAnoNovo(opcoes(saida)) },
  // Da T4 (não da T5, que só nasce à noite): sai com os campeões já decididos.
  'chave-do-mundial': { ...T4, ...comDados((c) => dadosDaChaveDoMundial(c.banco, 5), legendaDaChaveDoMundial, (g, d, o) => g.gravarChaveDoMundial(d, o)) },
  ...Object.fromEntries(REELS_DA_T5.map((r) => [idDaT5(r), NOVIDADES_T5])),
};

/** Os dois Reels da virada, para qualquer Temporada. */
function daVirada(id: string): EntradaDoCatalogo | null {
  const v = viradaDoId(id);
  if (!v) return null;
  const { tipo, temporada } = v;
  return tipo === 'FIM'
    ? { temporada, ...comDados((c) => dadosDoFimDaTemporada(c.banco, temporada, c.agora), legendaDoReelsDeFim, (g, d, o) => g.gravarFimDaTemporada(d, o)) }
    : { temporada, ...comDados((c) => dadosDaAbertura(c.banco, temporada), legendaDaAberturaAutomatica, (g, d, o) => g.gravarAberturaAutomatica(d, o)) };
}

export function programadoDoCatalogo(id: string): EntradaDoCatalogo {
  const entrada = CATALOGO[id] ?? daVirada(id);
  if (!entrada) throw new Error(`Programado fora do catálogo: ${id}`);
  return entrada;
}
