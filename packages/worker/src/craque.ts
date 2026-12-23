/**
 * O Craque eleito e em que jogo ele tem a vaga garantida. Fora de `resumo.ts` e `jobs.ts` para a
 * borda usar na escalação provável (ADR-0216) sem levar o resto do job junto.
 */
import { etapaDa, type Serie } from '@liga/shared';
import type { Banco } from './banco.js';

/** Craque da Rodada de uma Série: o Candidato dela mais votado (empate: maior Nota). */
export async function craqueDaRodada(b: Banco, rodadaId: number, serie: Serie = 'A'): Promise<{ id: string; username: string } | null> {
  const r = (
    await b.query<{ id: string; username: string }>(
      `SELECT j.id::text AS id, j.username FROM candidato c JOIN jogador_todos j ON j.id = c.jogador_id
       LEFT JOIN voto_total v ON v.rodada_id = c.rodada_id AND v.jogador_id = c.jogador_id
       WHERE c.rodada_id = $1 AND c.serie = $2 GROUP BY j.id, j.username, c.nota ORDER BY count(v.eleitor) DESC, c.nota DESC, j.id LIMIT 1`,
      [rodadaId, serie],
    )
  ).rows[0];
  return r ?? null;
}

/** O Craque da Rodada anterior da mesma Série, que tem a vaga garantida na Escalação (ADR-0017). */
export async function craqueDaVez(banco: Banco, p: { rodada_id: number; serie: Serie }): Promise<{ id: string } | null> {
  const anterior = (
    await banco.query<{ id: number; fase: 'LIGA' | 'MATA_MATA'; numero: number }>(
      `SELECT s.id, s.fase, s.numero FROM rodada s JOIN rodada r ON r.temporada_id = s.temporada_id AND s.data = (SELECT max(x.data) FROM rodada x WHERE x.temporada_id = r.temporada_id AND x.data < r.data) WHERE r.id = $1`,
      [p.rodada_id],
    )
  ).rows[0];
  if (!anterior) return null;
  // O Craque do dia da Copa (ADR-0088) e o da Supercopa (ADR-0118) são um só, das duas Séries (guardado como A): vale em qualquer jogo.
  const etapa = etapaDa(anterior.fase, anterior.numero);
  return craqueDaRodada(banco, anterior.id, etapa === 'COPA' || etapa === 'SUPERCOPA' ? 'A' : p.serie);
}
