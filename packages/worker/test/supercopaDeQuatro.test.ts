import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, nomeDaEtapa, nomeDaRodada, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarAmistososDoDia } from '../src/amistosos.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario, trocasFechadasAgora } from '../src/coletar.js';
import { legendaDoFimDaTemporada, legendaDoResumo } from '../src/jobs.js';
import { rodarPartida } from '../src/partida.js';
import { dadosDoResumo, fecharRodada } from '../src/resumo.js';
import { fecharSupercopaPendente, haveraSupercopa, mandanteDaFinalDaSupercopa, vagasDaSupercopa } from '../src/supercopa.js';
import { avancarSupercopaPendente, semifinaisDaSupercopa } from '../src/supercopaDeQuatro.js';
import { penduradosAntesDa, suspensos } from '../src/temporada2.js';
import { bancoDeTeste } from './banco-de-teste.js';

describe('Vagas da Supercopa de 4 (ADR-0204)', () => {
  const serieDe = (t: TimeId) => (TIMES_FUNDADORES.includes(t) ? 'A' : 'B') as 'A' | 'B';
  const tabelaDa = (s: 'A' | 'B') => (s === 'A' ? TIMES_FUNDADORES : TIMES_NOVOS);
  const vagas = (campeaoA: TimeId, campeaoB: TimeId, campeaoCopa: TimeId, viceCopa: TimeId) => vagasDaSupercopa({ campeaoA, campeaoB, campeaoCopa, viceCopa, serieDe, tabelaDa });

  it('quatro Times diferentes: cada um na sua vaga', () => {
    expect(vagas('CAP', 'JAC', 'SAG', 'LOB')).toEqual({ campeaoA: 'CAP', campeaoB: 'JAC', campeaoCopa: 'SAG', viceCopa: 'LOB' });
  });

  it('campeão da A e da Copa: a vaga da Copa vai para o vice da A', () => {
    expect(vagas('CAP', 'JAC', 'CAP', 'LOB')).toEqual({ campeaoA: 'CAP', campeaoB: 'JAC', campeaoCopa: 'ONC', viceCopa: 'LOB' });
  });

  it('o vice da A já está dentro (vice da Copa): entra o 3º da A', () => {
    expect(vagas('CAP', 'JAC', 'CAP', 'ONC')).toEqual({ campeaoA: 'CAP', campeaoB: 'JAC', campeaoCopa: 'TAT', viceCopa: 'ONC' });
  });

  it('campeão da B e vice da Copa: a vaga vai para o vice da B', () => {
    expect(vagas('CAP', 'JAC', 'SAG', 'JAC')).toEqual({ campeaoA: 'CAP', campeaoB: 'JAC', campeaoCopa: 'SAG', viceCopa: 'SUC' });
  });

  it('mando da Final: quem veio da Liga (a A antes da B); sem nenhum, o campeão da Copa', () => {
    const v = { campeaoA: 'CAP', campeaoB: 'JAC' } as const;
    expect(mandanteDaFinalDaSupercopa(v, 'CAP', 'JAC')).toEqual(['CAP', 'JAC']);
    expect(mandanteDaFinalDaSupercopa(v, 'SAG', 'JAC')).toEqual(['JAC', 'SAG']);
    expect(mandanteDaFinalDaSupercopa(v, 'SAG', 'LOB')).toEqual(['SAG', 'LOB']);
    expect(mandanteDaFinalDaSupercopa(v, 'CAP', 'LOB')).toEqual(['CAP', 'LOB']);
  });

  it('nomes: Semifinal da Supercopa na Rodada 99, Supercopa na 100', () => {
    expect(nomeDaRodada('MATA_MATA', 99)).toBe('Supercopa · Semifinais');
    expect(nomeDaEtapa('MATA_MATA', 99, 'SUPERCOPA')).toBe('Supercopa · Semifinal');
    expect(nomeDaEtapa('MATA_MATA', 100, 'SUPERCOPA')).toBe('Supercopa');
  });
});

describe('Supercopa de 4 no banco (ADR-0204)', () => {
  let banco: Banco;
  beforeEach(async () => {
    banco = await bancoDeTeste();
  });
  afterEach(async () => {
    await banco.fechar();
  });

  const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };
  let n = 0;
  async function inscrever(quem: string, time: string, em: string): Promise<string> {
    await processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ATA`, comentadoEm: new Date(em) }, { rodadaEmVotacao: null });
    return (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!.id;
  }

  /** T5 encerrada: campeão da A ONC, da B JAC, Copa SAG (vice LOB). */
  async function t5Encerrada(): Promise<number> {
    const t5 = await criarTemporada(banco, { numero: 5, primeiraRodada: '2027-01-01', seed: 4, series });
    const oitavas = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE temporada_id = $1 AND numero = 101`, [t5])).rows[0]!.id;
    await banco.query(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie, copa_etapa) VALUES ($1, 'SAG', 'LOB', '2027-01-03T21:00:00Z', 'A', 'FINAL')`, [oitavas]);
    await banco.query(`UPDATE temporada SET status = 'ENCERRADA', campeao_id = 'ONC', campeao_b_id = 'JAC', campeao_copa_id = 'SAG' WHERE id = $1`, [t5]);
    return t5;
  }

  /** A T6: Semifinais no sábado 30/01, Final no domingo 31/01, Copa na terça 02/02. */
  const criarT6 = () => criarTemporada(banco, { numero: 6, primeiraRodada: '2027-02-02', seed: 5, series });

  const jogos = async (t: number, rodada: number) =>
    (
      await banco.query<{ id: number; mandante: TimeId; visitante: TimeId; apito: Date; dia: string; rodada_id: number }>(
        `SELECT p.id, p.mandante_id AS mandante, p.visitante_id AS visitante, p.apito_inicial AS apito, to_char(r.data, 'YYYY-MM-DD') AS dia, r.id AS rodada_id
         FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.numero = $2 AND p.copa_etapa = 'SUPERCOPA' AND NOT p.amistoso ORDER BY p.apito_inicial`,
        [t, rodada],
      )
    ).rows;

  it('a T6 abre com as Semifinais no sábado (17h e 18h); a Final nasce delas no domingo às 18h e paga 30 Moedas', async () => {
    await t5Encerrada();
    const onca = await inscrever('onca', 'ONCA', '2026-12-30T12:00:00Z');
    expect(await haveraSupercopa(banco, 6)).toBe(true);
    const t6 = await criarT6();
    const semis = await jogos(t6, 99);
    expect(semis.map((j) => [j.mandante, j.visitante, j.dia, new Date(j.apito).toISOString()])).toEqual([
      ['JAC', 'LOB', '2027-01-30', '2027-01-30T20:00:00.000Z'],
      ['ONC', 'SAG', '2027-01-30', '2027-01-30T21:00:00.000Z'],
    ]);
    expect(await jogos(t6, 100)).toHaveLength(0);
    expect(await semifinaisDaSupercopa(banco, 6)).toEqual([
      { mandante: 'ONC', visitante: 'SAG', dia: '2027-01-30', hora: 18 },
      { mandante: 'JAC', visitante: 'LOB', dia: '2027-01-30', hora: 17 },
    ]);
    // Janela fechada antes, entre as Semifinais e a Final, e aberta depois da Final.
    expect(await trocasFechadasAgora(banco, new Date('2027-01-30T12:00:00Z'))).toBe('SUPERCOPA');
    for (const j of semis) await rodarPartida(banco, j.id, { seed: j.id });
    expect(await fecharSupercopaPendente(banco)).toBeNull();
    expect(await trocasFechadasAgora(banco, new Date('2027-01-31T12:00:00Z'))).toBe('SUPERCOPA');
    expect(await avancarSupercopaPendente(banco)).toBe(true);
    expect(await avancarSupercopaPendente(banco)).toBe(false);
    const [final, ...resto] = await jogos(t6, 100);
    expect(resto).toHaveLength(0);
    expect(final!.dia).toBe('2027-01-31');
    expect(new Date(final!.apito).toISOString()).toBe('2027-01-31T21:00:00.000Z');
    expect(await trocasFechadasAgora(banco, new Date('2027-01-31T12:00:00Z'))).toBe('SUPERCOPA');
    await rodarPartida(banco, final!.id, { seed: 3 });
    const campeao = await fecharSupercopaPendente(banco);
    expect([final!.mandante, final!.visitante]).toContain(campeao);
    expect(await trocasFechadasAgora(banco, new Date('2027-02-01T12:00:00Z'))).toBeNull();
    const pagos = (await banco.query<{ id: string; valor: number }>(`SELECT jogador_id::text AS id, valor FROM lancamento_moedas WHERE tipo = 'TITULO_SUPERCOPA'`)).rows;
    expect(pagos.every((p) => p.valor === 30)).toBe(true);
    if (campeao === 'ONC') expect(pagos).toContainEqual({ id: onca, valor: 30 });
  });

  it('vermelho na Semifinal tira da Final; amarelo não pendura', async () => {
    await t5Encerrada();
    const onca = await inscrever('onca', 'ONCA', '2026-12-30T12:00:00Z');
    const outro = await inscrever('outro', 'ONCA', '2026-12-30T12:00:00Z');
    const t6 = await criarT6();
    const semis = await jogos(t6, 99);
    for (const j of semis) await rodarPartida(banco, j.id, { seed: j.id });
    const semi1 = semis.find((j) => j.mandante === 'ONC')!;
    await banco.query(`UPDATE escalacao SET expulso = true WHERE partida_id = $1 AND jogador_id = $2`, [semi1.id, onca]);
    await banco.query(`UPDATE escalacao SET amarelos = 1 WHERE partida_id = $1 AND jogador_id = $2`, [semi1.id, outro]);
    // A Final com a Onça, qualquer que seja o resultado da semi, para checar a suspensão.
    const rodada = (await banco.query<{ id: number }>(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, 100, 'MATA_MATA', '2027-01-31') RETURNING id`, [t6])).rows[0]!.id;
    const final = (
      await banco.query<{ id: number }>(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie, copa_etapa) VALUES ($1, 'ONC', 'JAC', '2027-01-31T21:00:00Z', 'A', 'SUPERCOPA') RETURNING id`, [rodada])
    ).rows[0]!.id;
    expect([...(await suspensos(banco, 'ONC', final))]).toEqual([onca]);
    expect([...(await penduradosAntesDa(banco, final, [outro]))]).toEqual([]);
    // Na Copa, nada da Supercopa vale.
    const oitava = (await banco.query<{ id: number }>(`SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.numero = 101 AND (p.mandante_id = 'ONC' OR p.visitante_id = 'ONC')`, [t6])).rows[0]!.id;
    expect([...(await suspensos(banco, 'ONC', oitava))]).toEqual([]);
  });

  it('Resumo: sem Craque nem campeão nas Semifinais; na Final, um Craque com os jogos dos dois dias', async () => {
    await t5Encerrada();
    for (const [k, time] of ['ONCA', 'SAGUI', 'JACARE', 'LOBO'].entries()) await inscrever(`j${k}`, time, '2026-12-30T12:00:00Z');
    const t6 = await criarT6();
    const semis = await jogos(t6, 99);
    for (const j of semis) await rodarPartida(banco, j.id, { seed: j.id });
    await fecharRodada(banco, semis[0]!.rodada_id);
    const dSemis = await dadosDoResumo(banco, semis[0]!.rodada_id);
    expect(dSemis.candidatos).toHaveLength(0);
    expect(dSemis.campeaoSupercopa ?? null).toBeNull();
    expect(legendaDoResumo(dSemis)).not.toContain('campeão da Supercopa');
    await avancarSupercopaPendente(banco);
    const [final] = await jogos(t6, 100);
    await rodarPartida(banco, final!.id, { seed: 9 });
    await fecharRodada(banco, final!.rodada_id);
    const d = await dadosDoResumo(banco, final!.rodada_id);
    // Os 4 inscritos jogaram (dois só nas Semifinais): todos concorrem.
    expect(d.candidatos.length).toBe(4);
    expect(d.campeaoSupercopa).toBeTruthy();
    // Candidatos podem vir dos 4 Times (quem caiu na semi também).
    const timesDosCandidatos = new Set(d.candidatos.map((c) => c.time));
    expect([...timesDosCandidatos].every((t) => ['ONC', 'SAG', 'JAC', 'LOB'].includes(t))).toBe(true);
  });

  it('Amistosos nos dois dias, fora dos horários da Supercopa', async () => {
    await t5Encerrada();
    const t6 = await criarT6();
    const [semi] = await jogos(t6, 99);
    expect(await criarAmistososDoDia(banco, semi!.rodada_id)).toBe(6);
    const horas = (
      await banco.query<{ h: string; m: TimeId; v: TimeId }>(`SELECT apito_inicial AS h, mandante_id AS m, visitante_id AS v FROM partida WHERE rodada_id = $1 AND amistoso`, [semi!.rodada_id])
    ).rows;
    expect(horas.map((x) => new Date(x.h).getUTCHours() - 3)).not.toEqual(expect.arrayContaining([17]));
    expect(horas.flatMap((x) => [x.m, x.v])).not.toEqual(expect.arrayContaining(['ONC']));
  });

  it('o Resumo da T5 anuncia as Semifinais da Supercopa que abre a T6', async () => {
    await t5Encerrada();
    await criarT6();
    const legenda = legendaDoFimDaTemporada(5, undefined, { username: 'craque', time: 'ONC', jogos: 9, gols: 5, media: 7.5, votos: 10 }, { numero: 6, inicio: '2027-02-02' }, null, false, null, await semifinaisDaSupercopa(banco, 6));
    expect(legenda).toContain('⚡ Supercopa com 4 campeões, abrindo a Temporada 6: Semifinais no sábado 30/01, Jacaré × Lobo-guará às 17h e Onça × Sagui às 18h. A Final é no domingo às 18h');
    expect(legenda).toContain('A Temporada 6 começa em 02/02, com a Copa.');
  });
});
