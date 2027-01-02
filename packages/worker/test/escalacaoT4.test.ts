import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HABILIDADES_T4, TIMES_FUNDADORES, TIMES_NOVOS, posicoesDaFormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { VERSAO_SIM_T4 } from '@liga/sim';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { rodarPartida } from '../src/partida.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

let n = 0;
const PALAVRA: Record<PosicaoT4, string> = { GOL: 'GOLEIRO', ZAG: 'ZAGUEIRO', LAT: 'LATERAL', VOL: 'VOLANTE', MEI: 'MEIA', PON: 'PONTA', ATA: 'ATACANTE' };
async function inscrever(time: TimeId, posicao: PosicaoT4): Promise<string> {
  const quem = `${time}_${posicao}_${++n}`.toLowerCase();
  await processarComentario(banco, { igCommentId: `c${n}`, igMediaId: 'm', igUserId: quem, username: quem, texto: `ENTRO ${time} ${PALAVRA[posicao]}`, comentadoEm: new Date('2026-12-20T12:00:00Z') }, { rodadaEmVotacao: null });
  const id = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE ig_user_id = $1`, [quem])).rows[0]!.id;
  // O Time e a Posição pedidos (o equilíbrio de Elencos da Inscrição não é o assunto aqui).
  await banco.query(`UPDATE jogador SET time_id = $2, posicao = $3 WHERE id = $1`, [id, time, posicao]);
  return id;
}
const primeiraDoTime = async (temporadaId: number, time: TimeId) =>
  (
    await banco.query<{ id: number; mandante_id: TimeId }>(
      `SELECT p.id, p.mandante_id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND p.copa_etapa IS NULL AND NOT p.amistoso AND (p.mandante_id = $2 OR p.visitante_id = $2) ORDER BY p.apito_inicial LIMIT 1`,
      [temporadaId, time],
    )
  ).rows[0]!;

describe('Escalação com onze em campo (T4, ADR-0148/0160)', () => {
  it('escala 11 nas vagas da 4-4-2, cobre a vaga vazia com o vizinho, completa com a Base e simula no motor da T4', async () => {
    const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    // Onça: goleiro, 2 zagueiros, 1 lateral (falta o 2º), 3 meias, 1 ponta (falta o 2º), 2 atacantes e 1 volante (a 4-4-2 não tem volante).
    const ids: Record<string, string[]> = {};
    for (const p of ['GOL', 'ZAG', 'ZAG', 'LAT', 'VOL', 'MEI', 'MEI', 'MEI', 'PON', 'ATA', 'ATA'] as PosicaoT4[]) (ids[p] ??= []).push(await inscrever('ONC', p));
    const p = await primeiraDoTime(t4, 'ONC');
    const job = await rodarPartida(banco, p.id, { seed: 5 });
    const lado = p.mandante_id === 'ONC' ? 'mandante' : 'visitante';
    const esc = job.dados.escalacoes[lado];
    expect(esc.jogadores.map((j) => j.posicao)).toEqual(posicoesDaFormacaoT4('4-4-2'));
    // A 2ª vaga de LAT: não há zagueiro nem ponta sobrando, entra o volante (que a 4-4-2 não usa).
    const lats = esc.jogadores.filter((j) => (j.posicao as string) === 'LAT');
    expect(lats.map((j) => j.jogadorId)).toContain(ids.LAT![0]);
    expect(lats.some((j) => j.jogadorId === ids.VOL![0] && (j.posicaoDeOrigem as string) === 'VOL')).toBe(true);
    // A 2ª vaga de PON: o meia que sobrou (a cobertura do PON começa pelo atacante e pelo lateral, já usados).
    const pons = esc.jogadores.filter((j) => (j.posicao as string) === 'PON');
    expect(pons.some((j) => j.posicaoDeOrigem === 'MEI')).toBe(true);
    expect(esc.jogadores.filter((j) => j.jogadorId !== null)).toHaveLength(11);
    // Habilidades da T4 (8) na Escalação, nascidas na virada.
    for (const j of esc.jogadores) for (const h of HABILIDADES_T4) expect(typeof (j.habilidades as Record<string, number>)[h]).toBe('number');
    expect(job.resultado.versaoSim).toBe(VERSAO_SIM_T4);
    expect((job.resultado as unknown as { onze: boolean }).onze).toBe(true);
    // O Jogador sai com as 8 Habilidades gravadas e o OVR nunca cai.
    const j = (await banco.query<{ ovr: number; habilidades: Record<string, number> }>(`SELECT ovr, habilidades FROM jogador WHERE id = $1`, [ids.LAT![0]])).rows[0]!;
    for (const h of HABILIDADES_T4) expect(typeof j.habilidades[h]).toBe('number');
    const d = job.resultado.desempenhos.find((x) => x.jogadorId === ids.LAT![0])!;
    expect(j.ovr).toBeGreaterThanOrEqual(d.ovrAntes);
  });

  it.each([[4, ['VOL', 'MEI', 'MEI'], 1], [5, ['VOL', 'VOL', 'MEI'], 0]] as const)('T%i: 4-3-3 com 2 volantes e 1 meia (vaga flexível da T5, ADR-0243)', async (numero, meio, fora) => {
    const { planosPublicosDasPartidas } = await import('../src/planoDoTime.js');
    await criarTemporada(banco, { numero, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    for (const p of ['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'PON', 'PON', 'ATA'] as PosicaoT4[]) await inscrever('ONC', p);
    // Só o Técnico decide a Formação (ADR-0158).
    const { aplicarEscolha, proximaPartidaDoTime } = await import('../src/temporada2.js');
    const { aprovarTecnico } = await import('../src/tecnico.js');
    const agora = new Date('2027-01-02T12:00:00Z');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora, naJanela: true });
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '4-3-3' as never }, agora, async () => new Set([tec.jogadorId]))).ok).toBe(true);
    const prox = (await proximaPartidaDoTime(banco, 'ONC', agora))!;
    const p = (await banco.query<{ id: number; mandante_id: TimeId }>(`SELECT id, mandante_id FROM partida WHERE id = $1`, [prox.id])).rows[0]!;
    const job = await rodarPartida(banco, p.id, { seed: 5 });
    const esc = job.dados.escalacoes[p.mandante_id === 'ONC' ? 'mandante' : 'visitante'];
    expect(esc.jogadores.map((j) => j.posicao as string).filter((x) => x === 'VOL' || x === 'MEI')).toEqual(meio);
    expect(esc.jogadores.filter((j) => j.posicaoDeOrigem)).toHaveLength(fora);
    expect(esc.formacao).toBe(numero === 5 ? '4-3-3' : undefined);
    // Quem não escolheu aparece no 4-4-2 da Temporada.
    const pub = (await planosPublicosDasPartidas(banco, [{ id: p.id, mandante: 'ONC', visitante: 'CAP', temporada: numero, fase: 'LIGA', amistoso: false }])).get(p.id)!;
    expect(pub.visitante.formacao).toBe(numero === 5 ? '4-4-2 (T5)' : '4-4-2');
  });

  it('Time sem ninguém escala 11 da Base', async () => {
    const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    await inscrever('ONC', 'GOL');
    const p = await primeiraDoTime(t4, 'ONC');
    const job = await rodarPartida(banco, p.id, { seed: 3 });
    const rival = p.mandante_id === 'ONC' ? 'visitante' : 'mandante';
    expect(job.dados.escalacoes[rival].jogadores).toHaveLength(11);
    expect(job.dados.escalacoes[rival].jogadores.every((j) => j.jogadorId === null)).toBe(true);
  });
});

describe('Plano do Time na T4 (ADR-0148)', () => {
  it('o Técnico escolhe uma Formação de 11 e fixa até 5; as de 7 deixam de valer', async () => {
    const { aplicarEscolha } = await import('../src/temporada2.js');
    const { planosDaPartida } = await import('../src/planoDoTime.js');
    const { aprovarTecnico } = await import('../src/tecnico.js');
    const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const seis: string[] = [];
    for (const p of ['ZAG', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'] as PosicaoT4[]) seis.push(await inscrever('ONC', p));
    const agora = new Date('2027-01-02T12:00:00Z');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora, naJanela: true });
    const vinc = async () => new Set([tec.jogadorId]);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '2-3-1' as never }, agora, vinc)).ok).toBe(false);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '4-3-3' as never }, agora, vinc)).ok).toBe(true);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FIXADOS', valor: seis }, agora, vinc)).ok).toBe(false);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FIXADOS', valor: seis.slice(0, 5) }, agora, vinc)).ok).toBe(true);
    // O painel do Técnico traz os 5 fixados e a Fila das Posições novas.
    const { painelDoTime } = await import('../src/painel.js');
    await banco.query(`INSERT INTO fila_espera (time_id, posicao, ig_user_id, username, ref, entrou_em, temporada_id, status) VALUES ('ONC', 'PON', 'ig-fila', 'da.fila', 'f-1', $1, $2, 'ESPERANDO')`, [agora.toISOString(), t4]);
    const painel = (await painelDoTime(banco, tec.jogadorId, agora, await vinc()))!;
    expect(painel.plano?.fixados).toEqual(seis.slice(0, 5));
    expect(painel.fila?.map((f) => f.posicao)).toEqual(['PON']);
    const { proximaPartidaDoTime } = await import('../src/temporada2.js');
    const prox = (await proximaPartidaDoTime(banco, 'ONC', agora))!;
    const p = (await banco.query<{ id: number; mandante_id: TimeId }>(`SELECT id, mandante_id FROM partida WHERE id = $1`, [prox.id])).rows[0]!;
    void t4;
    expect((await planosDaPartida(banco, p.id)).get('ONC')?.formacao).toBe('4-3-3');
    const job = await rodarPartida(banco, p.id, { seed: 2 });
    const lado = p.mandante_id === 'ONC' ? 'mandante' : 'visitante';
    expect(job.dados.escalacoes[lado].jogadores.map((j) => j.posicao)).toEqual(posicoesDaFormacaoT4('4-3-3'));
  });

  it('entre uma Temporada e outra, o painel do Técnico segue com as 7 Posições do onze', async () => {
    const t4 = await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const { aprovarTecnico } = await import('../src/tecnico.js');
    const agora = new Date('2027-03-31T19:00:00Z');
    const tec = await aprovarTecnico(banco, { username: 'prof.intervalo', time: 'ONC', agora, naJanela: true });
    await inscrever('CAP', 'LAT');
    await banco.query(`INSERT INTO fila_espera (time_id, posicao, ig_user_id, username, ref, entrou_em, temporada_id, status) VALUES ('ONC', 'PON', 'ig-fila', 'da.fila', 'f-1', $1, $2, 'ESPERANDO')`, [agora.toISOString(), t4]);
    await banco.query(`UPDATE temporada SET status = 'ENCERRADA'`);
    const { painelDoTime } = await import('../src/painel.js');
    const p = (await painelDoTime(banco, tec.jogadorId, agora, new Set([tec.jogadorId])))!;
    expect(Object.keys(p.vagas).sort()).toEqual(['ATA', 'GOL', 'LAT', 'MEI', 'PON', 'VOL', 'ZAG']);
    expect(p.disponiveis?.map((x) => x.posicao)).toEqual(['LAT']);
    expect(p.fila?.map((f) => f.posicao)).toEqual(['PON']);
  });

  it('só fixa quem joga: respeita as vagas da Formação e barra quem chegou com a Copa em andamento', async () => {
    const { aplicarEscolha, proximaPartidaDoTime } = await import('../src/temporada2.js');
    const { painelDoTime } = await import('../src/painel.js');
    const { aprovarTecnico } = await import('../src/tecnico.js');
    await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const a1 = await inscrever('ONC', 'ATA');
    const a2 = await inscrever('ONC', 'ATA');
    const novato = await inscrever('ONC', 'ZAG');
    const agora = new Date('2027-01-02T12:00:00Z');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora, naJanela: true });
    const vinc = async () => new Set([tec.jogadorId]);
    const escolher = (tipo: 'FIXADOS' | 'FORMACAO', valor: unknown) => aplicarEscolha(banco, tec.jogadorId, { tipo, valor } as never, agora, vinc);

    // 4-4-2 (padrão) tem 2 vagas de atacante; a 4-3-3, só 1: avisa na troca e recusa ao fixar de novo.
    expect((await escolher('FIXADOS', [a1, a2])).ok).toBe(true);
    const troca = await escolher('FORMACAO', '4-3-3');
    expect(troca.ok).toBe(true);
    expect(troca.mensagem).toContain('A 4-3-3 tem 1 vaga de atacante e você fixou 2 atacantes');
    expect(await escolher('FIXADOS', [a1, a2])).toMatchObject({ ok: false, mensagem: expect.stringContaining('tem 1 vaga de atacante') });
    expect((await escolher('FIXADOS', [a1])).ok).toBe(true);

    // O próximo jogo vira da Copa, que começou antes de o zagueiro chegar.
    const { RODADA_DA_COPA } = await import('@liga/shared');
    const prox = (await proximaPartidaDoTime(banco, 'ONC', agora))!;
    await banco.query(`UPDATE rodada SET fase = 'MATA_MATA', numero = $2 WHERE id = (SELECT rodada_id FROM partida WHERE id = $1)`, [prox.id, RODADA_DA_COPA.OITAVAS]);
    await banco.query(`UPDATE partida SET copa_etapa = 'OITAVAS' WHERE id = $1`, [prox.id]);
    await banco.query(`UPDATE jogador SET inscrito_em = $2 WHERE id = $1`, [novato, prox.apito.toISOString()]);
    expect(await escolher('FIXADOS', [novato])).toMatchObject({ ok: false, mensagem: expect.stringContaining('estreia na Fase de Liga') });
    expect((await painelDoTime(banco, tec.jogadorId, agora, await vinc()))!.plano).toMatchObject({ novatos: [novato], estreia: 'LIGA', fixados: [a1] });
  });

  it('a Postura decidida pelo Técnico leva o Bônus tático até a simulação do onze (ADR-0191)', async () => {
    const { aplicarEscolha, proximaPartidaDoTime } = await import('../src/temporada2.js');
    const { aprovarTecnico } = await import('../src/tecnico.js');
    const { simularPartidaT4 } = await import('@liga/sim');
    await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    await inscrever('ONC', 'ATA');
    const agora = new Date('2027-01-02T12:00:00Z');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora, naJanela: true });
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'POSTURA', valor: 'OFENSIVA' }, agora, async () => new Set([tec.jogadorId]))).ok).toBe(true);
    const prox = (await proximaPartidaDoTime(banco, 'ONC', agora))!;
    const p = (await banco.query<{ mandante_id: TimeId; fase: 'LIGA' | 'MATA_MATA' }>(`SELECT p.mandante_id, r.fase FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE p.id = $1`, [prox.id])).rows[0]!;
    const job = await rodarPartida(banco, prox.id, { seed: 4 });
    const r = job.resultado as unknown as ReturnType<typeof simularPartidaT4>;
    const lado = p.mandante_id === 'ONC' ? 'mandante' : 'visitante';
    const base = { ...(job.dados.escalacoes as unknown as Pick<Parameters<typeof simularPartidaT4>[0], 'mandante' | 'visitante'>), seed: 4, fase: p.fase, formacao: r.formacao, postura: r.postura, juiz: r.juiz };
    expect(r.postura[lado]).toBe('OFENSIVA');
    const lances = (x: { lances: unknown }) => JSON.parse(JSON.stringify(x.lances));
    expect(lances(r)).toEqual(lances(simularPartidaT4({ ...base, tecnicoDecidiu: { [lado]: true } })));
    // Sem o bônus, algum sorteio sai diferente em outras sementes: o campo não é ignorado.
    expect([1, 2, 3, 4, 5, 6, 7, 8].some((seed) => JSON.stringify(simularPartidaT4({ ...base, seed, tecnicoDecidiu: { [lado]: true } }).lances) !== JSON.stringify(simularPartidaT4({ ...base, seed }).lances))).toBe(true);
  });

  it('o painel diz há quantos jogos cada Jogador está sem atuar: a mesma conta das Partidas Fora (ADR-0043)', async () => {
    const { proximaPartidaDoTime } = await import('../src/temporada2.js');
    const { painelDoTime } = await import('../src/painel.js');
    await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    const [a, b] = [await inscrever('ONC', 'GOL'), await inscrever('ONC', 'GOL')];
    let agora = new Date('2027-01-02T12:00:00Z');
    const fora = async () => Object.fromEntries((await painelDoTime(banco, a, agora, new Set([a])))!.elenco.map((x) => [x.id, x.fora]));
    expect(await fora()).toEqual({ [a]: 0, [b]: 0 });
    // Dois jogos seguidos só com o primeiro goleiro em campo.
    for (const esperado of [1, 2]) {
      const prox = (await proximaPartidaDoTime(banco, 'ONC', agora))!;
      await banco.query(`UPDATE partida SET status = 'SIMULADA' WHERE id = $1`, [prox.id]);
      await banco.query(`INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes) VALUES ($1, 'ONC', 0, $2, 'GOL', 60)`, [prox.id, a]);
      agora = prox.apito;
      expect(await fora()).toEqual({ [a]: 0, [b]: esperado });
    }
  });

  it('a escalação provável do painel reflete a Presença na hora e bate com a Escalação de verdade (ADR-0216)', async () => {
    const { aplicarEscolha, proximaPartidaDoTime } = await import('../src/temporada2.js');
    const { aprovarTecnico } = await import('../src/tecnico.js');
    const { painelDoTime } = await import('../src/painel.js');
    await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
    // Três atacantes para as 2 vagas da 4-4-2: pelo rodízio, o último inscrito fica no Banco.
    const [a1, a2, a3] = [await inscrever('ONC', 'ATA'), await inscrever('ONC', 'ATA'), await inscrever('ONC', 'ATA')];
    const goleiro = await inscrever('ONC', 'GOL');
    const rival = await inscrever('TAT', 'ATA');
    const agora = new Date('2027-01-02T12:00:00Z');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora, naJanela: true });
    const v = new Set([tec.jogadorId]);
    const plano = async () => (await painelDoTime(banco, tec.jogadorId, agora, v))!.plano!;
    const atacantes = (p: Awaited<ReturnType<typeof plano>>) => p.provavel!.titulares.filter((x) => x.posicao === 'ATA').map((x) => x.jogadorId);

    const antes = await plano();
    expect(antes.confirmados).toEqual([]);
    expect(antes.provavel!.titulares).toHaveLength(11);
    expect(atacantes(antes)).toEqual([a1, a2]);

    expect((await aplicarEscolha(banco, a3, { tipo: 'PRESENCA' }, agora, async () => v)).ok).toBe(true);
    const prox = (await proximaPartidaDoTime(banco, 'ONC', agora))!;
    // Presença de outro Time na mesma Partida não aparece no painel.
    await banco.query(`INSERT INTO presenca (partida_id, jogador_id, confirmado_em) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [prox.id, rival, agora.toISOString()]);
    const depois = await plano();
    expect(depois.confirmados).toEqual([a3]);
    expect(atacantes(depois)).toEqual([a3, a1]);
    expect(depois.provavel!.titulares.some((x) => x.jogadorId === goleiro)).toBe(true);

    // Ler a provável não escala nada; e a Escalação sai igual a ela.
    expect((await banco.query(`SELECT 1 FROM escalacao WHERE partida_id = $1`, [prox.id])).rows).toHaveLength(0);
    const job = await rodarPartida(banco, prox.id, { seed: 5 });
    const lado = job.dados.escalacoes.mandante.time === 'ONC' ? 'mandante' : 'visitante';
    const esc = job.dados.escalacoes[lado];
    expect(esc.jogadores.map((j) => ({ posicao: j.posicao, jogadorId: j.jogadorId, ovr: j.ovr }))).toEqual(depois.provavel!.titulares);
    expect((esc.banco ?? []).map((j) => j.jogadorId)).toEqual(depois.provavel!.banco);
  });
});
