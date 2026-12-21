/**
 * Supercopa de 4 (ADR-0204): a Final nasce das Semifinais, e a legenda do fim da Temporada as
 * anuncia. Fora de `supercopa.ts` para ele não puxar o calendário (o Worker da Cloudflare usa ele).
 */
import { HORA_DA_SUPERCOPA, RODADA_DA_SUPERCOPA, RODADA_DAS_SEMIFINAIS_DA_SUPERCOPA, type Serie, type TimeId } from '@liga/shared';
import type { Banco } from './banco.js';
import { FUSO_BRASILIA, apitoInicial, somarDias } from './calendario.js';
import { mandanteDaFinalDaSupercopa } from './supercopa.js';

/**
 * Cria a Final da Supercopa de 4 quando as duas Semifinais têm vencedor: no dia seguinte a elas,
 * às 18h. Os jobs `escalar` e `resumo` chamam. Devolve se criou.
 */
export async function avancarSupercopaPendente(banco: Banco): Promise<boolean> {
  return banco.transacao(async (b) => {
    const semis = (
      await b.query<{ temporada_id: number; data: string; mandante_id: TimeId; vencedor: TimeId | null; serie: Serie }>(
        `SELECT r.temporada_id, to_char(r.data, 'YYYY-MM-DD') AS data, p.mandante_id, p.resultado->'times'->>(p.resultado->>'vencedor') AS vencedor, p.serie
         FROM partida p JOIN rodada r ON r.id = p.rodada_id
         WHERE r.numero = $1 AND r.fase = 'MATA_MATA' AND p.copa_etapa = 'SUPERCOPA' AND NOT p.amistoso
           AND NOT EXISTS (SELECT 1 FROM partida f JOIN rodada rf ON rf.id = f.rodada_id WHERE rf.temporada_id = r.temporada_id AND rf.numero = $2 AND f.copa_etapa = 'SUPERCOPA')
         ORDER BY r.temporada_id, p.apito_inicial DESC`,
        [RODADA_DAS_SEMIFINAIS_DA_SUPERCOPA, RODADA_DA_SUPERCOPA],
      )
    ).rows;
    if (semis.length < 2) return false;
    // A Semi 1 é a das 18h (a primeira em ordem decrescente de apito), mandada pelo campeão da A.
    const [semi1, semi2] = semis as [(typeof semis)[number], (typeof semis)[number]];
    if (semi1.temporada_id !== semi2.temporada_id || !semi1.vencedor || !semi2.vencedor) return false;
    const [m, v] = mandanteDaFinalDaSupercopa({ campeaoA: semi1.mandante_id, campeaoB: semi2.mandante_id }, semi1.vencedor, semi2.vencedor);
    const dia = somarDias(semi1.data, 1);
    const rodadaId =
      (await b.query<{ id: number }>(`SELECT id FROM rodada WHERE temporada_id = $1 AND numero = $2`, [semi1.temporada_id, RODADA_DA_SUPERCOPA])).rows[0]?.id ??
      (await b.query<{ id: number }>(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, $2, 'MATA_MATA', $3) RETURNING id`, [semi1.temporada_id, RODADA_DA_SUPERCOPA, dia])).rows[0]!.id;
    const serie = (await b.query<{ serie: Serie }>(`SELECT serie FROM serie_do_time WHERE temporada_id = $1 AND time_id = $2`, [semi1.temporada_id, m])).rows[0]?.serie ?? 'A';
    await b.query(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie, copa_etapa) VALUES ($1, $2, $3, $4, $5, 'SUPERCOPA')`, [
      rodadaId,
      m,
      v,
      apitoInicial(dia, HORA_DA_SUPERCOPA).toISOString(),
      serie,
    ]);
    return true;
  });
}

/**
 * As Semifinais da Supercopa de 4 da Temporada `numero` (Semi 1 primeiro) e o dia delas, para a
 * legenda do Resumo da Temporada anterior. Vazio sem Supercopa de 4.
 */
export async function semifinaisDaSupercopa(b: Banco, numero: number): Promise<{ mandante: TimeId; visitante: TimeId; dia: string; hora: number }[]> {
  return (
    await b.query<{ mandante: TimeId; visitante: TimeId; dia: string; apito: Date | string }>(
      `SELECT p.mandante_id AS mandante, p.visitante_id AS visitante, to_char(r.data, 'YYYY-MM-DD') AS dia, p.apito_inicial AS apito
       FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id
       WHERE t.numero = $1 AND p.copa_etapa = 'SUPERCOPA' AND r.numero = ${RODADA_DAS_SEMIFINAIS_DA_SUPERCOPA} ORDER BY p.apito_inicial DESC`,
      [numero],
    )
  ).rows.map((p) => ({ mandante: p.mandante, visitante: p.visitante, dia: p.dia, hora: (new Date(p.apito).getUTCHours() + FUSO_BRASILIA + 24) % 24 }));
}
