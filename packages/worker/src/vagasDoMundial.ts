/**
 * Quem joga o Mundial da Mata (ADR-0211): os Títulos do ciclo e o ranking, lidos do banco. Fica
 * fora do `mundial.ts` porque a borda também usa (a trava do ADR-0237) e não leva o renderer.
 */
import { cicloDoMundial, temMundial, temPontosCorridos, timesDoMundial, type TimeId, type TituloConquistado, type TituloDoMundial } from '@liga/shared';
import type { Banco } from './banco.js';
import { SQL_RODADA_DA_FINAL } from './series.js';
import { tabela } from './tabela.js';

/** Semente do sorteio do desempate do ranking: fixa por edição. */
export const semente = (numero: number) => numero * 7919;

interface LinhaDaTemporada {
  id: number;
  numero: number;
  a: TimeId | null;
  b: TimeId | null;
  copa: TimeId | null;
  supercopa: TimeId | null;
}

/** Quem perdeu o jogo que decidiu o Título (o vice). Nos pontos corridos, o 2º da tabela. */
async function viceDe(b: Banco, t: LinhaDaTemporada, tipo: TituloDoMundial, campeao: TimeId): Promise<TimeId | null> {
  if ((tipo === 'A' || tipo === 'B') && temPontosCorridos(t.numero)) {
    return (await tabela(b, t.id, tipo)).map((l) => l.time).find((x) => x !== campeao) ?? null;
  }
  const filtro =
    tipo === 'SUPERCOPA'
      ? `p.copa_etapa = 'SUPERCOPA'`
      : tipo === 'COPA'
        ? `p.copa_etapa = 'FINAL'`
        : `p.copa_etapa IS NULL AND NOT p.amistoso AND r.fase = 'MATA_MATA' AND r.numero = ${SQL_RODADA_DA_FINAL()} AND (p.serie = '${tipo}' OR $2::int = 1)`;
  const p = (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId }>(
      `SELECT p.mandante_id, p.visitante_id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND $2::int > 0 AND ${filtro} AND (p.mandante_id = $3 OR p.visitante_id = $3) LIMIT 1`,
      [t.id, t.numero, campeao],
    )
  ).rows[0];
  return p ? (p.mandante_id === campeao ? p.visitante_id : p.mandante_id) : null;
}

/** Os Títulos (e os vices deles) das Temporadas do ciclo do Mundial que abre a Temporada `numero`. */
export async function titulosDoCiclo(b: Banco, numero: number): Promise<{ campeoes: TituloConquistado[]; vices: TituloConquistado[] }> {
  const temporadas = (
    await b.query<LinhaDaTemporada>(
      `SELECT id, numero, campeao_id AS a, campeao_b_id AS b, campeao_copa_id AS copa, campeao_supercopa_id AS supercopa FROM temporada WHERE numero = ANY($1) ORDER BY numero`,
      [cicloDoMundial(numero)],
    )
  ).rows;
  const campeoes: TituloConquistado[] = [];
  const vices: TituloConquistado[] = [];
  for (const t of temporadas) {
    for (const tipo of ['SUPERCOPA', 'A', 'COPA', 'B'] as const) {
      const campeao = t[tipo === 'SUPERCOPA' ? 'supercopa' : tipo === 'COPA' ? 'copa' : tipo === 'A' ? 'a' : 'b'];
      if (!campeao) continue;
      campeoes.push({ time: campeao, tipo, temporada: t.numero });
      const vice = await viceDe(b, t, tipo, campeao);
      if (vice) vices.push({ time: vice, tipo, temporada: t.numero });
    }
  }
  return { campeoes, vices };
}

/** Os Times do Mundial que abre a Temporada `numero`, em ordem de ranking (vazio se ela não abre com Mundial). */
export async function timesDoMundialNoBanco(b: Banco, numero: number): Promise<TimeId[]> {
  if (!temMundial(numero)) return [];
  const { campeoes, vices } = await titulosDoCiclo(b, numero);
  const times = timesDoMundial(campeoes, vices, semente(numero));
  return times.length >= 2 ? times : [];
}
