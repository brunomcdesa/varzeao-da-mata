import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, estruturaDaLiga, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada, somarDias } from '../src/calendario.js';
import { processarComentario, timeTravado, transferirJogador } from '../src/coletar.js';
import { legendaDoResumo } from '../src/jobs.js';
import { avancarMundialPendente, diasDoMundialNoBanco, timesDoMundialNoBanco } from '../src/mundial.js';
import { rodarPartida } from '../src/partida.js';
import { dadosDoResumo, fecharRodada } from '../src/resumo.js';
import { exportarSite } from '../src/site.js';
import { novatosDaPartida } from '../src/planoDoTime.js';
import { travaDaSupercopa } from '../src/supercopa.js';
import { suspensos } from '../src/temporada2.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

const series = { A: TIMES_FUNDADORES, B: TIMES_NOVOS };
let n = 0;
async function inscrever(quem: string, time: string, posicao: string, em: string): Promise<string> {
  await processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ${posicao}`, comentadoEm: new Date(em) }, { rodadaEmVotacao: null });
  return (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!.id;
}

async function temporadaEncerrada(numero: number, c: { a: TimeId; b?: TimeId; copa?: TimeId; supercopa?: TimeId }): Promise<number> {
  return (
    await banco.query<{ id: number }>(
      `INSERT INTO temporada (numero, inicio, status, campeao_id, campeao_b_id, campeao_copa_id, campeao_supercopa_id) VALUES ($1, $2, 'ENCERRADA', $3, $4, $5, $6) RETURNING id`,
      [numero, `2026-0${numero}-01`, c.a, c.b ?? null, c.copa ?? null, c.supercopa ?? null],
    )
  ).rows[0]!.id;
}

/** T4 encerrada como na vida real: Final da Série A na terça 29/12/2026 às 18h (CAP × LOB). */
async function t4Encerrada(c: { a: TimeId; b?: TimeId; copa: TimeId; supercopa?: TimeId }): Promise<number> {
  const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-12-15', seed: 5, series });
  const final = (await banco.query<{ id: number }>(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, $2, 'MATA_MATA', '2026-12-29') RETURNING id`, [t4, estruturaDaLiga(7).rodadaDaFinal])).rows[0]!.id;
  await banco.query(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie) VALUES ($1, 'CAP', 'LOB', '2026-12-29T21:00:00Z', 'A')`, [final]);
  await banco.query(`UPDATE temporada SET status = 'ENCERRADA', campeao_id = $2, campeao_b_id = $3, campeao_copa_id = $4, campeao_supercopa_id = $5 WHERE id = $1`, [t4, c.a, c.b ?? null, c.copa, c.supercopa ?? null]);
  return t4;
}

const t5 = (inicio: string) => criarTemporada(banco, { numero: 5, primeiraRodada: inicio, seed: 9, series });

const jogos = async (temporadaId: number, rodada?: number) =>
  (
    await banco.query<{ id: number; rodada: number; dia: string; hora: number; mandante: TimeId; visitante: TimeId }>(
      `SELECT p.id, r.numero AS rodada, to_char(r.data, 'YYYY-MM-DD') AS dia, extract(hour FROM p.apito_inicial)::int - 3 AS hora, p.mandante_id AS mandante, p.visitante_id AS visitante
       FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.copa_etapa = 'MUNDIAL' ${rodada ? `AND r.numero = ${rodada}` : ''} ORDER BY p.apito_inicial`,
      [temporadaId],
    )
  ).rows;

/** Seis campeões no ciclo: TAT (Supercopa da T4 + A da T2: 7), ONC (A da T1 e da T3: 6), CAP (A T4: 3), SAG (Copa T4: 3), JAC (Copa T3: 3), LOB (B T4: 2). */
async function cicloComSeisCampeoes(): Promise<void> {
  await temporadaEncerrada(1, { a: 'ONC' });
  await temporadaEncerrada(2, { a: 'TAT' });
  await temporadaEncerrada(3, { a: 'ONC', copa: 'JAC' });
  await t4Encerrada({ a: 'CAP', b: 'LOB', copa: 'SAG', supercopa: 'TAT' });
}

describe('Mundial da Mata (ADR-0211)', () => {
  it('trava os Times do Mundial, até os que folgam na 1ª fase, e solta quem é eliminado (ADR-0239)', async () => {
    await cicloComSeisCampeoes();
    const id = await inscrever('livre', 'SUCURI', 'ATA', '2026-12-16T12:00:00Z');
    const t = await t5('2027-01-05');
    const noMundial = new Date('2026-12-31T12:00:00Z');
    // TAT e ONC folgam na 1ª fase.
    expect((await travaDaSupercopa(banco, t, noMundial))?.times).toEqual(['CAP', 'JAC', 'LOB', 'ONC', 'SAG', 'TAT']);
    const r = await transferirJogador(banco, id, { times: ['ONC'] }, { quando: noMundial, ref: 'x1' });
    expect(r.resultado).toBe('TRANSFERENCIA_FECHADA');
    expect((await transferirJogador(banco, id, { times: ['PRE'] }, { quando: noMundial, ref: 'x2' })).resultado).toBe('TRANSFERIDO');
    // Eliminado: só solta no fim do Ao Vivo, e a mensagem de quem não é da Supercopa fala do Mundial.
    const [jogo] = await jogos(t);
    await rodarPartida(banco, jogo!.id, { seed: 3 });
    const { apito, vencedor } = (await banco.query<{ apito: Date; vencedor: string }>(`SELECT apito_inicial AS apito, resultado->>'vencedor' AS vencedor FROM partida WHERE id = $1`, [jogo!.id])).rows[0]!;
    const [ganhou, perdeu] = vencedor === 'mandante' ? [jogo!.mandante, jogo!.visitante] : [jogo!.visitante, jogo!.mandante];
    const ms = new Date(apito).getTime();
    const daSupercopa = (await travaDaSupercopa(banco, t, noMundial))!.daSupercopa;
    expect((await travaDaSupercopa(banco, t, new Date(ms + 60_000)))!.times).toContain(perdeu);
    const depois = (await travaDaSupercopa(banco, t, new Date(ms + 3600_000)))!.times;
    expect(depois).toContain(ganhou);
    expect(depois.includes(perdeu)).toBe(daSupercopa.includes(perdeu));
    expect(timeTravado({ times: [ganhou], daSupercopa: [], noMundial: [ganhou], inscritosAte: null, apito: new Date(apito) }, ganhou)).toContain('enquanto o time está no Mundial');
    // Mundial acabado (Final jogada): só os da Supercopa seguem travados, até ela acabar.
    await banco.query(`UPDATE rodada SET numero = 91 WHERE id = (SELECT rodada_id FROM partida WHERE id = $1)`, [jogo!.id]);
    expect((await travaDaSupercopa(banco, t, new Date(ms + 3600_000)))!.times).toEqual(daSupercopa);
    expect(await travaDaSupercopa(banco, t, new Date('2027-01-04T12:00:00Z'))).toBeNull();
  });

  it('quem chega com o Mundial rolando fica sabendo que não joga: resposta, site e painel do Técnico (ADR-0241)', async () => {
    await cicloComSeisCampeoes();
    const t = await t5('2027-01-05');
    const entrar = async (quem: string, time: string) => {
      const falas: string[] = [];
      await processarComentario(banco, { igCommentId: `r${quem}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ATA`, comentadoEm: new Date('2026-12-31T12:00:00Z') }, { rodadaEmVotacao: null, responder: async (_id, fala) => void falas.push(fala) });
      return falas.join();
    };
    expect(await entrar('novo', 'ONCA')).toContain('Como você chegou agora, não joga o Mundial: estreia na Copa.');
    expect(await entrar('livre', 'SUCURI')).not.toContain('Mundial');
    const liga = (await exportarSite(banco, new Date('2026-12-31T12:00:00Z'))).arquivos.get('liga.json') as import('@liga/shared').LigaPublica;
    expect(liga.travaDaSupercopa).toMatchObject({ inscritosAte: '2026-12-29T20:30:00.000Z', noMundial: ['CAP', 'JAC', 'LOB', 'ONC', 'SAG', 'TAT'] });
    const novato = await inscrever('novato2', 'CAPIVARA', 'ATA', '2026-12-31T12:00:00Z');
    const jogo = (await jogos(t, 93)).find((j) => j.mandante === 'CAP')!;
    const n = await novatosDaPartida(banco, 'CAP', jogo.id);
    expect([...n.ids]).toContain(novato);
    expect(n.estreia).toBe('COPA');
  });

  it('a T5 abre com o Mundial: ranking por pontos, folga aos dois primeiros, uma fase por dia antes da Supercopa', async () => {
    await cicloComSeisCampeoes();
    // CAP 3 (A, T4) > SAG 3 (Copa, T4): o Título da A fecha a Temporada, é o mais recente.
    expect(await timesDoMundialNoBanco(banco, 5)).toEqual(['TAT', 'ONC', 'CAP', 'SAG', 'JAC', 'LOB']);
    expect(await diasDoMundialNoBanco(banco, 5)).toBe(3);
    expect(await timesDoMundialNoBanco(banco, 6)).toEqual([]);
    // Craque da T4 no dia 30/12: o Mundial vai de 31/12 a 02/01, a Supercopa no dia 03 e a Copa no dia 05.
    // A conta do job (ADR-0211): 4 dias (com Supercopa) mais os 3 do Mundial depois da Final.
    expect(somarDias('2026-12-29', 4 + 3)).toBe('2027-01-05');
    const id = await t5(somarDias('2026-12-29', 4 + 3));
    expect(await jogos(id)).toEqual([
      expect.objectContaining({ rodada: 93, dia: '2026-12-31', hora: 17, mandante: 'SAG', visitante: 'JAC' }),
      expect.objectContaining({ rodada: 93, dia: '2026-12-31', hora: 18, mandante: 'CAP', visitante: 'LOB' }),
    ]);
    const supercopa = (await banco.query<{ dia: string }>(`SELECT to_char(r.data, 'YYYY-MM-DD') AS dia FROM rodada r WHERE r.temporada_id = $1 AND r.numero = 100`, [id])).rows[0];
    expect(supercopa?.dia).toBe('2027-01-03');
  });

  it('o site recebe o ranking com os Títulos; na última Temporada do ciclo, o que falta sai em aberto (ADR-0232)', async () => {
    type Mundial = import('@liga/shared').MundialPublico | undefined;
    const doSite = async (quando: string) => ((await exportarSite(banco, new Date(quando))).arquivos.get('liga.json') as { mundial?: Mundial }).mundial;
    await temporadaEncerrada(1, { a: 'ONC' });
    await temporadaEncerrada(2, { a: 'TAT' });
    await temporadaEncerrada(3, { a: 'ONC', copa: 'JAC' });
    const t4 = await t4Encerrada({ a: 'CAP', b: 'LOB', copa: 'SAG', supercopa: 'TAT' });
    // T4 em andamento, com a Final da A (29/12, 18h) por jogar: o campeão gravado não vaza.
    await banco.query(`UPDATE temporada SET status = 'EM_ANDAMENTO' WHERE id = $1`, [t4]);
    const antes = await doSite('2026-12-29T12:00:00Z');
    expect(antes).toMatchObject({ edicao: 1, temporada: 5 });
    expect(antes!.emAberto).toContainEqual({ tipo: 'A', temporada: 4 });
    expect(antes!.ranking.map((x) => x.time)).not.toContain('CAP');
    // A Final da A acaba e a da B não: preenche só a vaga da A, antes do fechamento da Temporada.
    await banco.query(`UPDATE temporada SET campeao_id = NULL, campeao_b_id = NULL WHERE id = $1`, [t4]);
    const finalDaA = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'CAP' AND visitante_id = 'LOB' AND apito_inicial = '2026-12-29T21:00:00Z'`)).rows[0]!.id;
    await rodarPartida(banco, finalDaA, { seed: 3 });
    const durante = await doSite('2026-12-29T21:01:00Z');
    expect(durante!.emAberto).toContainEqual({ tipo: 'A', temporada: 4 });
    const comA = await doSite('2026-12-29T22:00:00Z');
    expect(comA!.emAberto).not.toContainEqual({ tipo: 'A', temporada: 4 });
    expect(comA!.emAberto).toContainEqual({ tipo: 'B', temporada: 4 });
    expect(comA!.ranking.flatMap((x) => x.titulos)).toContainEqual({ tipo: 'A', temporada: 4 });
    await banco.query(`UPDATE temporada SET status = 'ENCERRADA', campeao_id = 'CAP', campeao_b_id = 'LOB' WHERE id = $1`, [t4]);
    // As Copas deste banco têm campeão gravado, mas não têm jogo jogado.
    await banco.query(`DELETE FROM partida WHERE copa_etapa IS NOT NULL`);
    await t5('2027-01-05');
    const depois = await doSite('2026-12-30T23:00:00Z');
    expect(depois!.emAberto).toEqual([]);
    expect(depois!.ranking.map((x) => x.time)).toEqual(await timesDoMundialNoBanco(banco, 5));
    expect(depois!.ranking[0]).toMatchObject({ time: 'TAT', pontos: 7, titulos: [{ tipo: 'A', temporada: 2 }, { tipo: 'SUPERCOPA', temporada: 4 }] });
  });

  it('com menos de 4 campeões, os vices completam a chave', async () => {
    await temporadaEncerrada(1, { a: 'ONC' });
    await temporadaEncerrada(2, { a: 'ONC' });
    await temporadaEncerrada(3, { a: 'ONC', copa: 'ONC' });
    await t4Encerrada({ a: 'CAP', copa: 'ONC' });
    // CAP é campeão; o vice da A da T4 é o LOB (a Final). Só 2 campeões e 1 vice com jogo: 3 Times não fecham uma chave de 4.
    const times = await timesDoMundialNoBanco(banco, 5);
    expect(times.slice(0, 3)).toEqual(['ONC', 'CAP', 'LOB']);
  });

  it('joga só o Elenco do fim da T4; vermelho tira do jogo seguinte do Mundial; a Final dá Título, estrela, prêmios e Moedas', async () => {
    await cicloComSeisCampeoes();
    const veterano = await inscrever('veterano', 'TATU', 'ATA', '2026-12-01T12:00:00Z');
    for (const [k, time] of ['ONCA', 'CAPIVARA', 'SAGUI', 'LOBO', 'JACARE', 'TATU', 'ONCA'].entries()) await inscrever(`j${k}`, time, k % 2 ? 'ZAG' : 'GOL', '2026-12-01T12:00:00Z');
    const id = await t5('2027-01-05');
    // Inscrito no dia 30/12, depois da Final: entra no Elenco, mas só estreia na Temporada.
    const novato = await inscrever('novato', 'CAPIVARA', 'ATA', '2026-12-30T22:00:00Z');
    for (const j of await jogos(id, 93)) {
      await rodarPartida(banco, j.id, { seed: 3 });
      const escalados = (await banco.query<{ id: string }>(`SELECT jogador_id::text AS id FROM escalacao WHERE partida_id = $1 AND jogador_id IS NOT NULL`, [j.id])).rows.map((x) => x.id);
      expect(escalados).not.toContain(novato);
    }
    const quartas = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE temporada_id = $1 AND numero = 93`, [id])).rows[0]!.id;
    await fecharRodada(banco, quartas);
    expect((await banco.query(`SELECT 1 FROM candidato WHERE rodada_id = $1`, [quartas])).rows).toHaveLength(0);
    expect(await avancarMundialPendente(banco)).toBe('FASE_CRIADA');
    const semis = await jogos(id, 92);
    expect(semis.map((j) => j.mandante)).toEqual(['TAT', 'ONC']);
    expect(semis.every((j) => j.dia === '2027-01-01')).toBe(true);
    const r = await dadosDoResumo(banco, quartas);
    expect(r.mundial).toMatchObject({ edicao: 1, fase: 'Quartas', proxima: 'Semifinal' });
    expect(r.final).toHaveLength(2);
    expect(r.candidatos).toEqual([]);
    expect(legendaDoResumo(r)).toContain('🌍 Mundial da Mata, 1ª edição · Quartas');
    expect(legendaDoResumo(r)).toContain('Amanhã, as Semifinais:');
    // Vermelho na Semifinal do TAT: fora da Final do Mundial (se o TAT chegar), e nada na Copa.
    const semiDoTat = semis.find((j) => j.mandante === 'TAT')!;
    await rodarPartida(banco, semiDoTat.id, { seed: 4 });
    await banco.query(`UPDATE escalacao SET expulso = true, amarelos = 0 WHERE partida_id = $1 AND jogador_id = $2`, [semiDoTat.id, veterano]);
    await rodarPartida(banco, semis.find((j) => j.mandante === 'ONC')!.id, { seed: 5 });
    expect(await avancarMundialPendente(banco)).toBe('FASE_CRIADA');
    const [final] = await jogos(id, 91);
    expect(final).toMatchObject({ dia: '2027-01-02', hora: 18 });
    if (final!.mandante === 'TAT' || final!.visitante === 'TAT') expect([...(await suspensos(banco, 'TAT', final!.id))]).toContain(veterano);
    const oitavaDoTat = (await banco.query<{ id: number }>(`SELECT p.id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.numero = 101 AND (p.mandante_id = 'TAT' OR p.visitante_id = 'TAT')`, [id])).rows[0]?.id;
    if (oitavaDoTat) expect([...(await suspensos(banco, 'TAT', oitavaDoTat))]).not.toContain(veterano);
    await rodarPartida(banco, final!.id, { seed: 6 });
    expect(await avancarMundialPendente(banco)).toBe('MUNDIAL_ENCERRADO');
    expect(await avancarMundialPendente(banco)).toBe('NADA');
    const campeao = (await banco.query<{ c: TimeId }>(`SELECT campeao_mundial_id AS c FROM temporada WHERE id = $1`, [id])).rows[0]!.c;
    expect([final!.mandante, final!.visitante]).toContain(campeao);
    const titulos = (await banco.query<{ valor: number }>(`SELECT valor FROM lancamento_moedas WHERE tipo = 'TITULO_MUNDIAL'`)).rows;
    expect(titulos.length).toBeGreaterThan(0);
    expect(titulos.every((t) => t.valor === 60)).toBe(true);
    const premios = (await banco.query<{ premio: string }>(`SELECT DISTINCT premio FROM premio_mundial WHERE temporada_id = $1`, [id])).rows.map((x) => x.premio);
    expect(premios).toContain('LUVA');
    expect((await banco.query<{ valor: number }>(`SELECT DISTINCT valor FROM lancamento_moedas WHERE tipo = 'PREMIO_MUNDIAL'`)).rows).toEqual([{ valor: 20 }]);
    // Resumo da Final: campeão e prêmios; legenda sem votação.
    const rf = (await banco.query<{ id: number }>(`SELECT id FROM rodada WHERE temporada_id = $1 AND numero = 91`, [id])).rows[0]!.id;
    const d = await dadosDoResumo(banco, rf);
    expect(d.mundial?.campeao).toBe(campeao);
    expect(d.mundial?.premios?.map((x) => x.premio)).toContain('LUVA');
    expect(legendaDoResumo(d)).toContain('é campeão do Mundial da Mata!');
    expect(legendaDoResumo(d)).not.toContain('Craque');
    // Site: estrela branca, Mundial na História da T5 e troféus na Carreira.
    const site = await exportarSite(banco, new Date('2027-01-03T12:00:00Z'));
    const liga = site.arquivos.get('liga.json') as { estrelas: Record<string, { mundial?: number }>; temporadas: { numero: number; mundial?: { campeao: TimeId | null; edicao: number } }[] };
    expect(liga.estrelas[campeao]?.mundial).toBe(1);
    // Sem Título novo, a corrida para o Mundial da T9 ainda não aparece; na T6, ela é a tela (ADR-0232).
    type Corrida = { mundial?: import('@liga/shared').MundialPublico; proximoMundial?: import('@liga/shared').MundialPublico };
    expect((liga as Corrida).mundial).toMatchObject({ temporada: 5, emAberto: [], porVir: [] });
    expect((liga as Corrida).proximoMundial).toBeUndefined();
    await banco.query(`UPDATE temporada SET campeao_supercopa_id = 'JAC' WHERE id = $1`, [id]);
    await banco.query(`DELETE FROM partida WHERE copa_etapa = 'SUPERCOPA'`);
    const emT5 = (await exportarSite(banco, new Date('2027-01-04T12:00:00Z'))).arquivos.get('liga.json') as Corrida;
    expect(emT5.proximoMundial).toMatchObject({ edicao: 2, temporada: 9, porVir: [6, 7, 8], ranking: [{ time: 'JAC', pontos: 4 }] });
    await banco.query(`UPDATE temporada SET status = 'ENCERRADA' WHERE id = $1`, [id]);
    await criarTemporada(banco, { numero: 6, primeiraRodada: '2027-02-05', seed: 9, series });
    const emT6 = (await exportarSite(banco, new Date('2027-02-01T12:00:00Z'))).arquivos.get('liga.json') as Corrida;
    expect(emT6.mundial).toMatchObject({ edicao: 2, temporada: 9, porVir: [7, 8], ranking: [{ time: 'JAC' }] });
    expect(emT6.mundial!.emAberto).toContainEqual({ tipo: 'A', temporada: 6 });
    expect(emT6.proximoMundial).toBeUndefined();
    expect(liga.temporadas.find((t) => t.numero === 5)?.mundial).toMatchObject({ campeao, edicao: 1 });
    const jogadores = site.arquivos.get('jogadores.json') as { trofeus: { tipo: string }[] }[];
    expect(jogadores.some((j) => j.trofeus.some((t) => t.tipo === 'CAMPEAO_MUNDIAL'))).toBe(true);
    expect(jogadores.some((j) => j.trofeus.some((t) => t.tipo === 'LUVA_DE_OURO'))).toBe(true);
  });
});
