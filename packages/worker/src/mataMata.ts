/**
 * Mata-mata: depois da última Rodada da Fase de Liga (a 7ª na T1, a 15ª da T2 em diante), os 4 melhores da Fase de Liga jogam as Semifinais no dia
 * seguinte (1º × 4º às 14h, 2º × 3º às 16h) e a Final no
 * outro dia, às 18h. Empate em qualquer jogo do Mata-mata vai para os pênaltis. O melhor colocado é o mandante.
 * Com duas Séries, cada uma tem o seu Mata-mata, e a B joga antes da A (ADR-0050).
 * Nos pontos corridos (T5 em diante, ADR-0187) não há Semifinais nem Final: com a última Rodada
 * jogada, a Temporada encerra e o 1º de cada tabela é o campeão.
 *
 * `avancarMataMata` é idempotente: o job `resumo` chama todo dia e ela só faz o próximo passo
 * quando ele está pronto.
 */
import { conferirExpansao } from './expansao.js';
import { ordemDaUltimaRodada, estrelasDosTimes, estruturaDaLiga, type Estrelas, type EstruturaDaTemporada, type Serie, type TimeId } from '@liga/shared';
import type { ResultadoPartida } from '@liga/sim';
import type { Banco } from './banco.js';
import { apitoInicial } from './calendario.js';
import { SQL_RODADA_DA_FINAL, ehDePontosCorridos, gruposDaTemporada, seriesComTimes, seriesDaTemporada } from './series.js';
import { tabela } from './tabela.js';

export const HORARIOS_DAS_SEMIFINAIS = [14, 16] as const;
export const HORARIO_DA_FINAL = 18;

/** Com duas Séries (ADR-0050), a B joga antes: Semis B 13h e 14h, A 15h e 16h; Finais B 16h, A 18h. */
export function horariosDasSemifinais(serie: Serie, comSeries: boolean): readonly number[] {
  if (!comSeries) return HORARIOS_DAS_SEMIFINAIS;
  return serie === 'B' ? [13, 14] : [15, 16];
}
export function horarioDaFinal(serie: Serie, comSeries: boolean): number {
  return comSeries && serie === 'B' ? 16 : HORARIO_DA_FINAL;
}

export type PassoDoMataMata = 'NADA' | 'SEMIFINAIS_CRIADAS' | 'FINAL_CRIADA' | 'TEMPORADA_ENCERRADA';

interface LinhaRodada {
  id: number;
  numero: number;
  data: string | Date;
  jogos: number;
  prontos: number;
}

const diaTexto = (d: string | Date) => (typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10));
function diaSeguinte(dia: string): string {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** Quantas Rodadas tem a Fase de Liga da Temporada, e em que Rodadas caem Semifinais e Final. */
export async function estruturaDaTemporada(banco: Banco, temporadaId: number): Promise<EstruturaDaTemporada> {
  const n = (await banco.query<{ n: number | null }>(`SELECT max(numero)::int AS n FROM rodada WHERE temporada_id = $1 AND fase = 'LIGA'`, [temporadaId])).rows[0]?.n;
  return estruturaDaLiga(n ?? 0);
}

/**
 * Estrelas de Título nos escudos (ADR-0060, ADR-0234). Com `apito` (dados de uma Partida), o Título
 * de Série só conta se a Temporada acabou antes dela: refazer o Reels do jogo decisivo não entrega o campeão.
 */
export async function estrelasNoBanco(banco: Banco, apito?: string | Date): Promise<Partial<Record<TimeId, Estrelas>>> {
  const linhas = (
    await banco.query<{ numero: number; campeao_id: TimeId | null; campeao_b_id: TimeId | null; campeao_copa_id: TimeId | null; campeao_supercopa_id: TimeId | null; campeao_mundial_id: TimeId | null }>(
      `SELECT t.numero, CASE WHEN f.antes THEN t.campeao_id END AS campeao_id, CASE WHEN f.antes THEN t.campeao_b_id END AS campeao_b_id,
              t.campeao_copa_id, t.campeao_supercopa_id, t.campeao_mundial_id
       FROM temporada t CROSS JOIN LATERAL (
         SELECT $1::timestamptz IS NULL OR coalesce(max(p.apito_inicial) < $1::timestamptz, true) AS antes
         FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = t.id AND NOT p.amistoso
       ) f`,
      [apito ? new Date(apito).toISOString() : null],
    )
  ).rows;
  return estrelasDosTimes(linhas.map((l) => ({ numero: l.numero, campeao: l.campeao_id, campeaoB: l.campeao_b_id, campeaoCopa: l.campeao_copa_id, campeaoSupercopa: l.campeao_supercopa_id, campeaoMundial: l.campeao_mundial_id })));
}

/** Campeão de uma Série na Temporada (null enquanto a Final não foi simulada). */
export async function campeao(banco: Banco, temporadaId: number, serie: Serie = 'A'): Promise<TimeId | null> {
  // Pontos corridos (ADR-0187): o 1º da tabela, com todas as Partidas da Liga da Série jogadas.
  if (await ehDePontosCorridos(banco, temporadaId)) {
    const l = (
      await banco.query<{ jogos: number; prontos: number }>(
        `SELECT count(*)::int AS jogos, count(p.resultado)::int AS prontos FROM partida p JOIN rodada r ON r.id = p.rodada_id
         WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND p.serie = $2 AND NOT p.amistoso`,
        [temporadaId, serie],
      )
    ).rows[0]!;
    return l.jogos > 0 && l.jogos === l.prontos ? (await tabela(banco, temporadaId, serie))[0]!.time : null;
  }
  const r = (
    await banco.query<{ resultado: ResultadoPartida | null }>(
      `SELECT p.resultado FROM partida p JOIN rodada r ON r.id = p.rodada_id
       WHERE r.temporada_id = $1 AND r.fase = 'MATA_MATA' AND r.numero = ${SQL_RODADA_DA_FINAL()} AND p.serie = $2 AND NOT p.amistoso`,
      [temporadaId, serie],
    )
  ).rows[0];
  const res = r?.resultado;
  return res?.vencedor ? res.times[res.vencedor] : null;
}

/** Fecha a Temporada com o campeão de cada Série. Idempotente: já encerrada, não faz nada. */
async function encerrar(b: Banco, temporadaId: number, series: readonly Serie[]): Promise<PassoDoMataMata> {
  const campeaoId = await campeao(b, temporadaId, 'A');
  const campeaoB = series.includes('B') ? await campeao(b, temporadaId, 'B') : null;
  const r = await b.query(`UPDATE temporada SET status = 'ENCERRADA', campeao_id = $2, campeao_b_id = $3 WHERE id = $1 AND status <> 'ENCERRADA' RETURNING id`, [
    temporadaId,
    campeaoId,
    campeaoB,
  ]);
  return r.rows.length ? 'TEMPORADA_ENCERRADA' : 'NADA';
}

export async function avancarMataMata(banco: Banco, temporadaId: number): Promise<PassoDoMataMata> {
  return banco.transacao(async (b) => {
    const rodadas = (
      await b.query<LinhaRodada>(
        `SELECT r.id, r.numero, r.data, count(p.id)::int AS jogos, count(p.resultado)::int AS prontos
         FROM rodada r LEFT JOIN partida p ON p.rodada_id = r.id WHERE r.temporada_id = $1 GROUP BY r.id ORDER BY r.numero`,
        [temporadaId],
      )
    ).rows;
    const da = (n: number) => rodadas.find((r) => r.numero === n);
    const completa = (r: LinhaRodada | undefined) => !!r && r.jogos > 0 && r.prontos === r.jogos;

    if (rodadas.some((r) => r.prontos > 0)) await b.query(`UPDATE temporada SET status = 'EM_ANDAMENTO' WHERE id = $1 AND status = 'PRE_TEMPORADA'`, [temporadaId]);

    const series = seriesComTimes(await seriesDaTemporada(b, temporadaId));
    const e = await estruturaDaTemporada(b, temporadaId);
    const corridos = await ehDePontosCorridos(b, temporadaId);
    const liga = rodadas.filter((r) => r.numero <= e.rodadasDaLiga);
    const semis = da(e.rodadaDasSemifinais);
    const final = da(e.rodadaDaFinal);

    if (!semis) {
      if (!e.rodadasDaLiga || liga.length < e.rodadasDaLiga || !liga.every(completa)) return 'NADA';
      // Fim da Fase de Liga: confere o gatilho da Expansão (ADR-0093).
      await conferirExpansao(b, temporadaId);
      // Pontos corridos (ADR-0187): sem Semifinais nem Final, a Temporada acaba aqui.
      if (corridos) return encerrar(b, temporadaId, series);
      const dia = diaSeguinte(diaTexto(da(e.rodadasDaLiga)!.data));
      const id = (
        await b.query<{ id: number }>(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, $2, 'MATA_MATA', $3) RETURNING id`, [temporadaId, e.rodadaDasSemifinais, dia])
      ).rows[0]!.id;
      const grupos = await gruposDaTemporada(b, temporadaId);
      for (const serie of series) {
        let jogos: (readonly [TimeId, TimeId])[];
        if (grupos && serie === 'A') {
          // Com Grupos (ADR-0064): 1º do Barro × 2º do Galho e 1º do Galho × 2º do Barro; manda o 1º.
          const [c1, c2] = (await tabela(b, temporadaId, serie, 'CHAO')).map((l) => l.time) as [TimeId, TimeId];
          const [k1, k2] = (await tabela(b, temporadaId, serie, 'COPA')).map((l) => l.time) as [TimeId, TimeId];
          jogos = [[c1, k2], [k1, c2]];
        } else {
          const t = await tabela(b, temporadaId, serie);
          const [p1, p2, p3, p4] = t.map((l) => l.time) as [TimeId, TimeId, TimeId, TimeId];
          jogos = [[p1, p4], [p2, p3]];
        }
        for (const [k, [m, v]] of jogos.entries()) {
          await b.query(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie) VALUES ($1, $2, $3, $4, $5)`, [
            id,
            m,
            v,
            apitoInicial(dia, horariosDasSemifinais(serie, series.includes('B'))[k]!).toISOString(),
            serie,
          ]);
        }
      }
      return 'SEMIFINAIS_CRIADAS';
    }

    if (!final) {
      if (!completa(semis)) return 'NADA';
      const dia = diaSeguinte(diaTexto(semis.data));
      const id = (
        await b.query<{ id: number }>(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, $2, 'MATA_MATA', $3) RETURNING id`, [temporadaId, e.rodadaDaFinal, dia])
      ).rows[0]!.id;
      for (const serie of series) {
        const jogos = (
          await b.query<{ resultado: ResultadoPartida }>(`SELECT resultado FROM partida WHERE rodada_id = $1 AND serie = $2 AND NOT amistoso ORDER BY apito_inicial`, [semis.id, serie])
        ).rows.map((r) => r.resultado.times[r.resultado.vencedor!]);
        // Manda o jogo quem terminou a Fase de Liga mais bem colocado.
        const ordem = (await tabela(b, temporadaId, serie)).map((l) => l.time);
        const [m, v] = [...jogos].sort((a, c) => ordem.indexOf(a) - ordem.indexOf(c)) as [TimeId, TimeId];
        await b.query(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie) VALUES ($1, $2, $3, $4, $5)`, [
          id,
          m,
          v,
          apitoInicial(dia, horarioDaFinal(serie, series.includes('B'))).toISOString(),
          serie,
        ]);
      }
      return 'FINAL_CRIADA';
    }

    if (!completa(final)) return 'NADA';
    return encerrar(b, temporadaId, series);
  });
}

/**
 * Pontos corridos (ADR-0187): com a penúltima Rodada jogada, põe os jogos da última nos horários
 * pela importância de cada um; o do líder fecha o dia da Série. Só mexe enquanto nenhum jogo dela
 * foi escalado e falta mais de uma hora para o primeiro. Devolve se algum horário mudou.
 */
export async function ajustarUltimaRodada(banco: Banco, temporadaId: number, agora: Date): Promise<boolean> {
  if (!(await ehDePontosCorridos(banco, temporadaId))) return false;
  return banco.transacao(async (b) => {
    const ultima = (await estruturaDaTemporada(b, temporadaId)).rodadasDaLiga;
    const jogos = (
      await b.query<{ id: number; rodada: number; serie: Serie; mandante: TimeId; visitante: TimeId; apito: string | Date; status: string; pronto: boolean }>(
        `SELECT p.id, r.numero AS rodada, p.serie, p.mandante_id AS mandante, p.visitante_id AS visitante, p.apito_inicial AS apito, p.status, p.resultado IS NOT NULL AS pronto
         FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND NOT p.amistoso ORDER BY p.apito_inicial, p.id`,
        [temporadaId],
      )
    ).rows;
    const daUltima = jogos.filter((j) => j.rodada === ultima);
    if (!daUltima.length || jogos.some((j) => j.rodada < ultima && !j.pronto) || daUltima.some((j) => j.status !== 'PENDENTE')) return false;
    if (Math.min(...daUltima.map((j) => new Date(j.apito).getTime())) - agora.getTime() < 3_600_000) return false;
    let mudou = false;
    for (const serie of ['A', 'B'] as const) {
      const daSerie = daUltima.filter((j) => j.serie === serie);
      if (!daSerie.length) continue;
      const apitos = daSerie.map((j) => new Date(j.apito).toISOString());
      for (const [k, j] of ordemDaUltimaRodada(await tabela(b, temporadaId, serie), daSerie, serie).entries()) {
        if (new Date(j.apito).toISOString() === apitos[k]) continue;
        await b.query(`UPDATE partida SET apito_inicial = $2 WHERE id = $1`, [j.id, apitos[k]]);
        mudou = true;
      }
    }
    return mudou;
  });
}
