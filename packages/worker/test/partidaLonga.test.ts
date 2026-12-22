import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, duracaoAoVivoDaPartidaMs, duracaoAoVivoMs, type LigaPublica, type PartidaPublica, type TimeId } from '@liga/shared';
import { VERSAO_SIM_T3, VERSAO_SIM_T4, VERSAO_SIM_T6 } from '@liga/sim';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { rodarPartida } from '../src/partida.js';
import { exportarSite } from '../src/site.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

let n = 0;
async function inscrever(time: TimeId, posicao: string): Promise<void> {
  const quem = `${time}_${posicao}_${++n}`.toLowerCase();
  await processarComentario(banco, { igCommentId: `c${n}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ${posicao}`, comentadoEm: new Date('2026-11-17T12:00:00Z') }, { rodadaEmVotacao: null });
}
const primeira = async (temporadaId: number) =>
  (
    await banco.query<{ id: number; apito: Date }>(
      `SELECT p.id, p.apito_inicial AS apito FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND p.copa_etapa IS NULL AND NOT p.amistoso AND (p.mandante_id = 'ONC' OR p.visitante_id = 'ONC') ORDER BY p.apito_inicial LIMIT 1`,
      [temporadaId],
    )
  ).rows[0]!;

describe('Partida longa a partir da T4 (ADR-0161)', () => {
  it('duração do Ao Vivo por Temporada: 5/7 min até a T3, 8/10 min a partir da T4', () => {
    expect([duracaoAoVivoMs('LIGA', 3), duracaoAoVivoMs('MATA_MATA', 3), duracaoAoVivoMs('LIGA'), duracaoAoVivoMs('MATA_MATA')]).toEqual([5, 7, 5, 7].map((m) => m * 60_000));
    expect([duracaoAoVivoMs('LIGA', 4), duracaoAoVivoMs('MATA_MATA', 4), duracaoAoVivoMs('LIGA', 5)]).toEqual([8, 10, 8].map((m) => m * 60_000));
    // T6 (ADR-0208): Intervalo de 30 s e lugar para a Prorrogação no Mata-mata.
    expect([duracaoAoVivoMs('LIGA', 6), duracaoAoVivoMs('MATA_MATA', 6)]).toEqual([8.5, 13].map((m) => m * 60_000));
    expect(duracaoAoVivoDaPartidaMs({ fase: 'MATA_MATA', longa: true, intervalo: true })).toBe(13 * 60_000);
    expect(duracaoAoVivoDaPartidaMs({ fase: 'MATA_MATA', longa: true })).toBe(10 * 60_000);
    expect(duracaoAoVivoDaPartidaMs({ fase: 'LIGA' })).toBe(5 * 60_000);
  });

  it('a T4 simula com mais lances e o site mostra o Ao Vivo por 8 min; a T3 segue com 5', async () => {
    for (const pos of ['GOL', 'ZAG', 'MEI', 'ATA']) await inscrever('ONC', pos);
    for (const [numero, longa] of [
      [3, false],
      [4, true],
    ] as const) {
      const t = await criarTemporada(banco, { numero, primeiraRodada: numero === 3 ? '2026-11-30' : '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
      const p = await primeira(t);
      const job = await rodarPartida(banco, p.id, { seed: 5 });
      expect(job.resultado.versaoSim).toBe(longa ? VERSAO_SIM_T4 : VERSAO_SIM_T3);
      expect(job.resultado.longa).toBe(longa ? true : undefined);

      const apito = new Date(p.apito).getTime();
      const site = async (min: number) => (await exportarSite(banco, new Date(apito + min * 60_000))).arquivos;
      const situacao = async (min: number) => ((await site(min)).get(`partidas/${p.id}.json`) as PartidaPublica).situacao;
      expect(await situacao(4.9)).toBe('AO_VIVO');
      expect(await situacao(5.1)).toBe(longa ? 'AO_VIVO' : 'ENCERRADA');
      if (longa) expect(await situacao(8.1)).toBe('ENCERRADA');
      const arquivos = await site(1);
      expect((arquivos.get(`partidas/${p.id}.json`) as PartidaPublica).longa).toBe(longa ? true : undefined);
      const noCalendario = (arquivos.get('liga.json') as LigaPublica).calendario.find((x) => x.id === p.id);
      expect(noCalendario?.longa).toBe(longa ? true : undefined);
      // O fim da Temporada 3 libera a T4 no site.
      await banco.query(`UPDATE temporada SET status = 'ENCERRADA' WHERE id = $1`, [t]);
    }
  });

  it('a T6 tem Intervalo e o Ao Vivo dura 8 min 30 s (ADR-0208)', async () => {
    for (const pos of ['GOL', 'ZAG', 'MEI', 'ATA']) await inscrever('ONC', pos);
    const t = await criarTemporada(banco, { numero: 6, primeiraRodada: '2027-03-01', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const p = await primeira(t);
    const job = await rodarPartida(banco, p.id, { seed: 5 });
    expect(job.resultado.versaoSim).toBe(VERSAO_SIM_T6);
    expect(job.resultado.intervalo).toBe(true);
    const publica = async (min: number) => (await exportarSite(banco, new Date(new Date(p.apito).getTime() + min * 60_000))).arquivos.get(`partidas/${p.id}.json`) as PartidaPublica;
    expect(await publica(8.4)).toMatchObject({ situacao: 'AO_VIVO', intervalo: true });
    expect((await publica(8.6)).situacao).toBe('ENCERRADA');
  });
});
