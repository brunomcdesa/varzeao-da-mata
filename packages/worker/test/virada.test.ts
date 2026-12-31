import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_DA_EXPANSAO, TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { avancarCopaPendente } from '../src/copa.js';
import type { Instagram } from '../src/instagram.js';
import { jobCraqueDaTemporada, type ContextoDoJob } from '../src/jobs.js';
import { avancarMataMata } from '../src/mataMata.js';
import { AgendaNaMemoria, PastaLocal, type ItemDaAgenda } from '../src/nuvem.js';
import { rodarPartida } from '../src/partida.js';
import { dadosDaAbertura, dadosDoFimDaTemporada, datasDasNovidadesT5, idDaT5, jobProgramados, legendaDaAberturaAutomatica, legendaDasNovidadesT5, legendaDoReelsDeFim, programadoDoCatalogo } from '../src/programados.js';
import { fecharSupercopaPendente } from '../src/supercopa.js';
import { bancoDeTeste } from './banco-de-teste.js';

const A = [...TIMES_FUNDADORES, ...TIMES_DA_EXPANSAO.slice(0, 2)] as TimeId[];
const B = [...TIMES_NOVOS, ...TIMES_DA_EXPANSAO.slice(2)] as TimeId[];

let banco: Banco;
let agenda: AgendaNaMemoria;
let legendas: string[];
let gravados: string[];
let log: string[];
beforeEach(async () => {
  banco = await bancoDeTeste();
  agenda = new AgendaNaMemoria();
  // O Reels de Ano Novo, do mesmo dia, já estava agendado desde cedo: aqui só interessam os da virada.
  await agenda.gravar('programados/ano-novo-2027', {});
  [legendas, gravados, log] = [[], [], []];
});
afterEach(async () => {
  await banco.fechar();
});

/** O job `programados` num instante, com vídeo e Instagram de mentira. */
async function programadosEm(agora: string): Promise<string[]> {
  const ig = { criarReels: async (o: { legenda: string }) => (legendas.push(o.legenda), `c${legendas.length}`), esperarContainer: async () => {} } as unknown as Instagram;
  const armazenamento = new PastaLocal(await mkdtemp(join(tmpdir(), 'virada-')));
  return jobProgramados({
    banco, agenda, armazenamento, ig, agora: () => new Date(agora), log: (m) => log.push(m),
    gravar: async (id, c, saida) => {
      // Os dados do vídeo são lidos antes da legenda: aqui também falha quem ainda não está pronto.
      if (id.startsWith('fim-')) await dadosDoFimDaTemporada(c.banco, 4, c.agora);
      else await dadosDaAbertura(c.banco, 5);
      gravados.push(id);
      await writeFile(saida, 'mp4');
    },
  });
}

/** T1 a T3 com campeões; a T4 real, com Supercopa, Copa, Liga e Mata-mata, acabando em 30/12. */
async function cicloAteAT4(): Promise<number> {
  for (const [numero, a, b, copa] of [[1, 'ONC', null, null], [2, 'ARA', null, null], [3, 'BOT', 'TUC', 'JAC']] as const) {
    await banco.query(`INSERT INTO temporada (numero, inicio, status, campeao_id, campeao_b_id, campeao_copa_id, craque_status) VALUES ($1, $2, 'ENCERRADA', $3, $4, $5, 'PUBLICADO')`, [numero, `2026-0${numero}-01`, a, b, copa]);
  }
  const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-12-15', seed: 5, series: { A, B } });
  for (const [k, time] of A.entries()) {
    await processarComentario(banco, { igCommentId: `c${k}`, igMediaId: 'm', igUserId: `u${k}`, username: `u${k}`, texto: `ENTRO ${time} ATA`, comentadoEm: new Date('2026-12-10T12:00:00Z') }, { rodadaEmVotacao: null });
  }
  return t4;
}

/** Joga, em ordem, tudo o que estiver marcado até o dia. */
async function jogarAte(temporada: number, dia: string): Promise<void> {
  for (;;) {
    const p = (
      await banco.query<{ id: number }>(`SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.resultado IS NULL AND r.data <= $2 ORDER BY p.apito_inicial, p.id LIMIT 1`, [temporada, dia])
    ).rows[0];
    if (!p) return;
    await rodarPartida(banco, p.id, { seed: p.id * 7 });
    await fecharSupercopaPendente(banco);
    await avancarCopaPendente(banco);
    await avancarMataMata(banco, temporada);
  }
}

describe('Virada da Temporada, de ponta a ponta (ADR-0226)', () => {
  it('T4 → T5: o Fim sai na noite da Final e a Abertura na noite seguinte, sozinhos e uma vez só', async () => {
    const t4 = await cicloAteAT4();
    await jogarAte(t4, '2026-12-29');
    const final = (await banco.query<{ d: string }>(`SELECT to_char(max(data), 'YYYY-MM-DD') AS d FROM rodada WHERE temporada_id = $1`, [t4])).rows[0]!.d;
    expect(final).toBe('2026-12-30');
    // Dia comum: nada. Dia da Final com ela por jogar: espera sem falhar.
    expect(await programadosEm('2026-12-29T21:30:00Z')).toEqual([]);
    expect(await programadosEm('2026-12-30T21:30:00Z')).toEqual([]);
    expect(log.at(-1)).toContain('ainda não acabou');

    await jogarAte(t4, final);
    // Final ainda no ar para o público: não entrega o campeão.
    await expect(dadosDoFimDaTemporada(banco, 4, new Date('2026-12-30T21:01:00Z'))).rejects.toThrow('ainda está no ar');
    expect(await programadosEm('2026-12-30T22:00:00Z')).toEqual(['fim-da-temporada-4']);
    expect(await programadosEm('2026-12-30T22:30:00Z')).toEqual([]);

    const fim = await dadosDoFimDaTemporada(banco, 4, new Date('2026-12-30T22:00:00Z'));
    expect(fim.temporada.campeoes.map((c) => c.titulo)).toEqual(['A', 'B', 'COPA', 'SUPERCOPA']);
    expect(fim.times).toHaveLength(20);
    expect(fim.retrospectiva).toMatchObject({ ano: 2026, quantas: 4, totais: fim.numeros });
    expect(fim.proxima).toEqual({ aberturaAs: 21, mundialEm: '2027-01-01' });
    expect(legendas[0]).toBe(legendaDoReelsDeFim(fim));
    expect(legendas[0]).toContain('Retrospectiva 2026');
    expect(legendas[0]).toContain('Mundial da Mata, sexta, 01/01');
    expect(legendas[0]).toContain('Feliz 2027');

    // No dia seguinte a T5 nasce com o Craque (18h10); antes disso a Abertura espera.
    expect(await programadosEm('2026-12-31T22:00:00Z')).toEqual([]);
    const ctx = { banco, agenda, armazenamento: new PastaLocal(await mkdtemp(join(tmpdir(), 'virada-'))), ig: null, log: () => {}, agora: () => new Date('2026-12-31T21:10:00Z') } as unknown as ContextoDoJob;
    await jobCraqueDaTemporada(ctx);
    expect(await programadosEm('2026-12-31T22:30:00Z')).toEqual(['abertura-da-temporada-5']);
    expect(await programadosEm('2026-12-31T23:00:00Z')).toEqual([]);

    const abertura = await dadosDaAbertura(banco, 5);
    expect(abertura).toMatchObject({ temporada: 5, mundialEm: '2027-01-01' });
    expect([abertura.subiram.length, abertura.cairam.length]).toEqual([2, 2]);
    expect(abertura.supercopaEm! > abertura.mundialEm!).toBe(true);
    expect(abertura.copaEm! > abertura.supercopaEm! && abertura.ligaEm > abertura.copaEm!).toBe(true);
    const l = legendaDaAberturaAutomatica(abertura);
    expect(legendas[1]).toBe(l);
    for (const t of ['Temporada 5', 'Mundial da Mata: sexta, 01/01', '👉 Mundial da Mata, o novo torneio', 'Novo formato de Liga', 'ENTRO + TIME + POSIÇÃO']) expect(l).toContain(t);
    for (const x of legendas) {
      expect(x.length).toBeLessThan(2200);
      expect(x).not.toMatch(/undefined|NaN|null|@/);
    }

    expect(gravados).toEqual(['fim-da-temporada-4', 'abertura-da-temporada-5']);

    // Novidades da T5 (ADR-0230): as datas saem do calendário que acabou de nascer.
    // Aqui a chave tem poucos Times: o primeiro jogo do Mundial é às 16h.
    const datas = await datasDasNovidadesT5(banco);
    expect(datas).toEqual({ ligaEm: abertura.ligaEm, mundialAs: 16 });
    for (const r of ['CONTA', 'LIGA', 'CAMPO', 'ASSISTIR', 'LOJA'] as const) {
      const x = legendaDasNovidadesT5(r, datas);
      expect(programadoDoCatalogo(idDaT5(r)).temporada).toBe(5);
      expect(x.length).toBeLessThan(2200);
      expect(x).not.toMatch(/undefined|NaN|null|@/);
    }
    expect(legendaDasNovidadesT5('ASSISTIR', datas)).toContain('Libera hoje, às 16h');
    const itens = await Promise.all((await agenda.listar('agenda/')).map((k) => agenda.ler<ItemDaAgenda>(k)));
    expect(itens.map((i) => i!.publicarEm).sort()).toEqual(['2026-12-30T23:00:00.000Z', '2027-01-01T00:00:00.000Z']);
  }, 120_000);

  it('passou da hora e não deu: o job falha, para o dono ver', async () => {
    await cicloAteAT4();
    await expect(programadosEm('2026-12-30T23:30:00Z')).rejects.toThrow('ainda não acabou');
  });
});
