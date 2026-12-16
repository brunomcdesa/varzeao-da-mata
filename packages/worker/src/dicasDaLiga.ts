/**
 * Aviso "Dicas novas" (ADR-0192): quando uma Temporada com Dica nova abre (já na Pré-temporada),
 * quem tem Vínculo e Avisos ligados recebe um Aviso no App. Um por pessoa e por Temporada, mesmo
 * que o cron chame de novo.
 */
import { temDicaNova } from '@liga/shared';
import type { Banco } from './banco.js';

/** Hora do Aviso (Brasília), longe dos jogos. */
export const HORA_DO_AVISO_DAS_DICAS = 10;

export const urlDasDicas = (temporada: number) => `#/dicas?t=${temporada}`;

export async function avisarDicasNovas(b: Banco): Promise<number> {
  const t = (await b.query<{ numero: number | null }>(`SELECT max(numero) AS numero FROM temporada WHERE status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO')`)).rows[0]?.numero ?? null;
  if (t === null || !temDicaNova(t)) return 0;
  const url = urlDasDicas(t);
  const ids = (
    await b.query<{ id: string }>(
      `SELECT DISTINCT a.jogador_id::text AS id FROM aviso_aparelho a
       WHERE a.jogador_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM aviso_pessoal p WHERE p.jogador_id = a.jogador_id AND p.tipo = 'DICAS' AND p.url = $1)`,
      [url],
    )
  ).rows.map((r) => r.id);
  for (const id of ids) {
    await b.query(`INSERT INTO aviso_pessoal (jogador_id, tipo, titulo, corpo, url) VALUES ($1, 'DICAS', $2, $3, $4)`, [
      id,
      `Dicas novas da T${t}`,
      'Veja o que mudou na Liga nesta Temporada.',
      url,
    ]);
  }
  return ids.length;
}
