/** Números de uma Temporada para os Reels de fim: quem jogou, jogos, gols e Times. */
import type { TimeId } from '@liga/shared';
import type { NumerosDaLiga } from '@liga/renderer';
import type { Banco } from '../banco.js';

/** Falta algo para gravar, mas vai chegar: a virada (ADR-0226) espera a próxima tentativa. */
export class AindaNaoDa extends Error {}

const DA_TEMPORADA = `FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id WHERE t.numero`;

/**
 * Jogadores que entraram em campo (o critério do Bônus de largada, ADR-0087), Partidas jogadas e gols
 * (sem os pênaltis da disputa). Com jogo ainda sem resultado, não devolve nada: o Reels espera.
 */
export async function numerosDaTemporada(banco: Banco, numero: number): Promise<NumerosDaLiga> {
  const j = (
    await banco.query<{ jogos: number; gols: number; pendentes: number }>(
      `SELECT count(*) FILTER (WHERE p.gols_mandante IS NOT NULL AND p.gols_visitante IS NOT NULL)::int AS jogos,
              coalesce(sum(p.gols_mandante + p.gols_visitante), 0)::int AS gols,
              count(*) FILTER (WHERE p.gols_mandante IS NULL OR p.gols_visitante IS NULL)::int AS pendentes
         ${DA_TEMPORADA} = $1`,
      [numero],
    )
  ).rows[0]!;
  if (!j.jogos) throw new AindaNaoDa(`A Temporada ${numero} ainda não tem jogos.`);
  if (j.pendentes) throw new AindaNaoDa(`A Temporada ${numero} ainda tem ${j.pendentes} jogo(s) sem resultado: o Reels de fim da Temporada espera.`);
  return { jogadores: await quantosJogaram(banco, numero, numero), jogos: j.jogos, gols: j.gols };
}

/** Os números da Liga da Temporada 1 até a `numero`; cada Jogador conta uma vez só. */
export async function numerosDaHistoria(banco: Banco, numero: number): Promise<NumerosDaLiga> {
  const j = (
    await banco.query<{ jogos: number; gols: number }>(
      `SELECT count(*)::int AS jogos, coalesce(sum(p.gols_mandante + p.gols_visitante), 0)::int AS gols ${DA_TEMPORADA} <= $1 AND p.gols_mandante IS NOT NULL AND p.gols_visitante IS NOT NULL`,
      [numero],
    )
  ).rows[0]!;
  return { jogadores: await quantosJogaram(banco, 1, numero), ...j };
}

/** Jogadores diferentes que entraram em campo entre as Temporadas `de` e `ate`. */
async function quantosJogaram(banco: Banco, de: number, ate: number): Promise<number> {
  return (
    await banco.query<{ n: number }>(
      `SELECT count(DISTINCT e.jogador_id)::int AS n FROM escalacao e JOIN partida p ON p.id = e.partida_id JOIN rodada r ON r.id = p.rodada_id
         JOIN temporada t ON t.id = r.temporada_id JOIN jogador_todos j ON j.id = e.jogador_id
        WHERE t.numero BETWEEN $1 AND $2 AND e.jogador_id IS NOT NULL AND e.nota IS NOT NULL AND NOT j.banido`,
      [de, ate],
    )
  ).rows[0]!.n;
}

/** Os Times que jogaram a Temporada. */
export async function timesDaTemporada(banco: Banco, numero: number): Promise<TimeId[]> {
  return (
    await banco.query<{ time: TimeId }>(`SELECT p.mandante_id AS time ${DA_TEMPORADA} = $1 UNION SELECT p.visitante_id ${DA_TEMPORADA} = $1 ORDER BY time`, [numero])
  ).rows.map((r) => r.time);
}
