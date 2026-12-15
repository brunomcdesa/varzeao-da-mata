import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, type PartidaPublica } from '@liga/shared';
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

/** Temporada `numero` com 3 inscritos por Time e a primeira Partida jogada. */
async function primeiraPartida(numero: number, primeiraRodada = '2027-03-01') {
  await criarTemporada(banco, { numero, primeiraRodada, seed: 5, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
  let n = 0;
  for (const t of [...TIMES_FUNDADORES, ...TIMES_NOVOS])
    for (const pos of ['ATA', 'GOL', 'MEI']) {
      const id = `${t}-${pos}`.toLowerCase();
      await processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: id, username: id, texto: `ENTRO ${t} ${pos}`, comentadoEm: new Date('2027-02-27T12:00:00Z') }, { rodadaEmVotacao: null });
    }
  const p = (await banco.query<{ id: number; apito_inicial: string | Date }>(`SELECT id, apito_inicial FROM partida ORDER BY apito_inicial, id LIMIT 1`)).rows[0]!;
  const job = await rodarPartida(banco, p.id, { seed: 11 });
  const { arquivos } = await exportarSite(banco, new Date(new Date(p.apito_inicial).getTime() + 4 * 3_600_000));
  return { job, publica: arquivos.get(`partidas/${p.id}.json`) as PartidaPublica, arquivos };
}

describe('Números do jogo (ADR-0158)', () => {
  it('na T4, o vídeo e a Partida pública marcam as Estatísticas', async () => {
    const { job, publica } = await primeiraPartida(4);
    expect(job.dados.estatisticas).toBe(true);
    expect(publica.estatisticas).toBe(true);
  });

  it('na T3, nada muda', async () => {
    const { job, publica } = await primeiraPartida(3);
    expect(job.dados.estatisticas).toBeUndefined();
    expect(publica.estatisticas).toBeUndefined();
  });
});

describe('Arquibancada natalina (ADR-0177)', () => {
  it('o vídeo da Partida de 20/12 sai natalino', async () => {
    expect((await primeiraPartida(4, '2027-12-20')).job.dados.natal).toBe(true);
  });
  it('fora do Natal, o vídeo não leva a marca', async () => {
    expect((await primeiraPartida(4)).job.dados.natal).toBeUndefined();
  });
});
