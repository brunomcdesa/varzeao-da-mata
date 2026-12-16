import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import {
  aprovarTecnico,
  conferirInatividade,
  convidar,
  decidirPedido,
  desfazerTecnico,
  janelaDoTecnico,
  pedidosDeTecnico,
  pedirParaSerTecnico,
  proporTroca,
  quemDecide,
  recusarPedidoDeTecnico,
  resolverPrazos,
  responderConvite,
  responderConviteDaOrigem,
  responderTroca,
  tecnicoDoTime,
} from '../src/tecnico.js';
import { painelDoTime } from '../src/painel.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let t3: number;
const respostas: string[] = [];
const ctx = (comVinculo: string[] = []) => ({ rodadaEmVotacao: null, comVinculo: new Set(comVinculo), responder: async (_: string, texto: string) => void respostas.push(texto) });
let n = 0;
const comentar = (user: string, texto: string, em = '2026-11-28T12:00:00Z', vinculos: string[] = []) =>
  processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: `ig-${user}`, username: user, texto, comentadoEm: new Date(em) }, ctx(vinculos));
const idDe = async (user: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador_todos WHERE username = $1`, [user])).rows[0]!.id;
const timeDe = async (user: string) => (await banco.query<{ time_id: TimeId }>(`SELECT time_id FROM jogador WHERE username = $1`, [user])).rows[0]?.time_id;
const PRE = new Date('2026-11-28T12:00:00Z');

beforeEach(async () => {
  banco = await bancoDeTeste();
  respostas.length = 0;
  // T3: A = fundadores, B = Times novos da T2 (quem caiu).
  t3 = await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
});
afterEach(async () => {
  await banco.fechar();
});

describe('Técnico (ADR-0111)', () => {
  it('o seguidor aprovado vira Técnico fora do Elenco; o Time passa a ter quem decide', async () => {
    const a = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    expect(a).toMatchObject({ novo: true, pendurou: false });
    expect(await tecnicoDoTime(banco, 'ONC')).toMatchObject({ username: 'seu.tonho', time: 'ONC' });
    // Fora do Elenco: não aparece na visão dos Jogadores.
    expect((await banco.query(`SELECT 1 FROM jogador WHERE username = 'seu.tonho'`)).rows).toHaveLength(0);
    expect(await quemDecide(banco, 'ONC', PRE, new Set())).toMatchObject({ tipo: 'TECNICO', jogadorId: a.jogadorId });
    // Um Técnico por Time.
    await expect(aprovarTecnico(banco, { username: 'outro', time: 'ONC', agora: PRE, naJanela: true })).rejects.toThrow(/já tem Técnico/);
  });

  it('o Jogador pede pelo site, segue jogando até a aprovação e pendura as chuteiras', async () => {
    await comentar('bruninho', 'ENTRO Tatu atacante');
    const id = await idDe('bruninho');
    expect(await pedirParaSerTecnico(banco, id, 'TAT', PRE)).toMatchObject({ ok: true });
    expect(await timeDe('bruninho')).toBe('TAT');
    const a = await aprovarTecnico(banco, { username: 'bruninho', time: 'TAT', agora: PRE, naJanela: true });
    expect(a).toMatchObject({ jogadorId: id, pendurou: true });
    expect(await timeDe('bruninho')).toBeUndefined();
    expect(await tecnicoDoTime(banco, 'TAT')).toMatchObject({ jogadorId: id });
  });

  it('Técnico que nunca jogou e comenta ENTRO entra no Elenco e perde o cargo', async () => {
    await aprovarTecnico(banco, { username: 'seu.tonho', igUserId: 'ig-seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    expect(await comentar('seu.tonho', 'ENTRO Capivara meia')).toBe('INSCRITO');
    expect(await timeDe('seu.tonho')).toBe('CAP');
    expect(await tecnicoDoTime(banco, 'ONC')).toBeNull();
  });

  it('quem pendurou as chuteiras só volta a jogar na Janela de uma Temporada seguinte', async () => {
    await comentar('bruninho', 'ENTRO Tatu atacante');
    await aprovarTecnico(banco, { username: 'bruninho', time: 'TAT', agora: PRE, naJanela: true });
    expect(await comentar('bruninho', 'ENTRO Tatu atacante', '2026-11-28T13:00:00Z')).toBe('TECNICO_FORA');
    expect(respostas.at(-1)).toMatch(/próxima temporada/);
  });

  it('Técnico aprovado sem querer: volta a jogar na hora, mesma Posição, com o número e a faixa (ADR-0130)', async () => {
    await comentar('gui', 'ENTRO Tatu goleiro');
    const id = await idDe('gui');
    await banco.query(`UPDATE jogador_todos SET numero = 1 WHERE id = $1`, [id]);
    const p = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'TAT' OR visitante_id = 'TAT' ORDER BY apito_inicial LIMIT 1`)).rows[0]!;
    await banco.query(`INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes, numero) VALUES ($1, 'TAT', 1, $2, 'GOL', 60, 1)`, [p.id, id]);
    await banco.query(`INSERT INTO capitao_a_mao (time_id, jogador_id, escolhido_em) VALUES ('TAT', $1, $2)`, [id, PRE.toISOString()]);
    await aprovarTecnico(banco, { username: 'gui', time: 'TAT', agora: PRE, naJanela: false });
    expect(await timeDe('gui')).toBeUndefined();
    const d = await desfazerTecnico(banco, { time: 'TAT', agora: PRE, capitao: true });
    expect(d).toMatchObject({ jogadorId: id, posicao: 'GOL', numero: 1, capitao: true, acimaDoLimite: false });
    expect(await tecnicoDoTime(banco, 'TAT')).toBeNull();
    expect((await banco.query(`SELECT time_id, posicao, numero, pendurou_na_temporada FROM jogador WHERE id = $1`, [id])).rows[0]).toEqual({ time_id: 'TAT', posicao: 'GOL', numero: 1, pendurou_na_temporada: null });
    expect((await banco.query(`SELECT jogador_id::text AS j FROM capitao_a_mao WHERE time_id = 'TAT'`)).rows[0]).toEqual({ j: id });
    // Quem nunca jogou não tem para onde voltar.
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await expect(desfazerTecnico(banco, { time: 'ONC', agora: PRE, capitao: false })).rejects.toThrow(/nunca jogou/);
  });

  it('3 jogos do Time sem nenhuma decisão: o Técnico perde o cargo', async () => {
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const jogos = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 3`)).rows;
    await banco.query(`UPDATE partida SET resultado = '{}'::jsonb WHERE id = ANY($1)`, [jogos.map((j) => j.id)]);
    expect(await conferirInatividade(banco, new Date('2026-12-20T12:00:00Z'))).toEqual(['ONC']);
    expect(await tecnicoDoTime(banco, 'ONC')).toBeNull();
  });

  it('o jogo em que o Técnico decidiu não conta na inatividade: só 3 jogos seguidos sem decisão derrubam (ADR-0144)', async () => {
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const jogos = (await banco.query<{ id: number; apito_inicial: Date }>(`SELECT id, apito_inicial FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 4`)).rows;
    // Caso do @foco7__ (02/12): decidiu antes do 1º jogo, depois 2 jogos sem decisão.
    const antes = new Date(jogos[0]!.apito_inicial.getTime() - 3_600_000);
    await banco.query(`INSERT INTO postura (partida_id, time_id, fixados, capitao_id, escolhida_em, do_tecnico) VALUES ($1, 'ONC', '[]'::jsonb, $2, $3, '["fixados"]'::jsonb)`, [jogos[0]!.id, tec.jogadorId, antes.toISOString()]);
    await banco.query(`UPDATE tecnico SET decidiu_em = $1 WHERE jogador_id = $2`, [antes.toISOString(), tec.jogadorId]);
    await banco.query(`UPDATE partida SET resultado = '{}'::jsonb WHERE id = ANY($1)`, [jogos.slice(0, 3).map((j) => j.id)]);
    const depoisDo3o = new Date(jogos[2]!.apito_inicial.getTime() + 60_000);
    expect(await conferirInatividade(banco, depoisDo3o)).toEqual([]);
    expect(await tecnicoDoTime(banco, 'ONC')).not.toBeNull();
    // O 4º jogo sem decisão completa os 3 seguidos.
    await banco.query(`UPDATE partida SET resultado = '{}'::jsonb WHERE id = $1`, [jogos[3]!.id]);
    expect(await conferirInatividade(banco, new Date(jogos[3]!.apito_inicial.getTime() + 60_000))).toEqual(['ONC']);
  });
});

describe('Pedido de Transferência (ADR-0111)', () => {
  it('Pedido aceito durante a Copa fica guardado e é feito depois da Final, pela Janela (ADR-0166)', async () => {
    await comentar('gabi', 'ENTRO Tatu meia');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    // Domingo 29/11, 15h de Brasília: as 24 horas passam do Corte da Copa (segunda, 10h30).
    expect(await comentar('gabi', 'TRANSFERIR Onça', '2026-11-29T18:00:00Z')).toBe('PEDIDO_ENVIADO');
    const p = (await banco.query<{ id: number; prazo: Date }>(`SELECT id, prazo FROM pedido_transferencia WHERE status = 'ABERTO'`)).rows[0]!;
    expect(new Date(p.prazo).toISOString()).toBe('2026-11-30T18:00:00.000Z');
    const r = await decidirPedido(banco, tec.jogadorId, p.id, true, new Date('2026-11-30T15:00:00Z'), new Set());
    expect(r).toMatchObject({ ok: true, mensagem: 'Pedido aceito: a troca acontece depois da Final da Copa.' });
    expect(await decidirPedido(banco, tec.jogadorId, p.id, false, new Date('2026-11-30T16:00:00Z'), new Set())).toMatchObject({ ok: false });
    expect(await resolverPrazos(banco, new Date('2026-11-30T20:00:00Z'))).toEqual([]);
    expect(await timeDe('gabi')).toBe('TAT');
    await banco.query(`UPDATE temporada SET campeao_copa_id = 'ONC' WHERE id = $1`, [t3]);
    const avisos = await resolverPrazos(banco, new Date('2026-12-02T23:00:00Z'));
    expect(avisos[0]?.mensagem).toMatch(/aceito.*Janela/);
    expect(await timeDe('gabi')).toBe('ONC');
  });

  it('Pedido que só valeria depois do último jogo da Liga cai, sem gastar a troca (ADR-0166)', async () => {
    await comentar('gabi', 'ENTRO Tatu meia');
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await banco.query(`UPDATE temporada SET campeao_copa_id = 'ONC' WHERE id = $1`, [t3]);
    const ultimo = (await banco.query<{ apito: Date }>(`SELECT max(p.apito_inicial) AS apito FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.fase = 'LIGA'`, [t3])).rows[0]!.apito;
    const em = (horas: number) => new Date(new Date(ultimo).getTime() + horas * 3_600_000);
    expect(await comentar('gabi', 'TRANSFERIR Onça', em(-3).toISOString())).toBe('PEDIDO_ENVIADO');
    const avisos = await resolverPrazos(banco, em(22));
    expect(avisos[0]?.mensagem).toMatch(/Mata-mata começou.*Não gastou/);
    expect(await timeDe('gabi')).toBe('TAT');
    expect((await banco.query(`SELECT 1 FROM transferencia`)).rows).toEqual([]);
  });

  it('sem resposta e com as 24 horas vencendo na Copa, o Pedido vale depois da Final (ADR-0166)', async () => {
    await comentar('gabi', 'ENTRO Tatu meia');
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await comentar('gabi', 'TRANSFERIR Onça', '2026-11-29T18:00:00Z');
    expect(await resolverPrazos(banco, new Date('2026-11-30T18:05:00Z'))).toEqual([]);
    expect(await timeDe('gabi')).toBe('TAT');
    await banco.query(`UPDATE temporada SET campeao_copa_id = 'ONC' WHERE id = $1`, [t3]);
    await resolverPrazos(banco, new Date('2026-12-02T23:00:00Z'));
    expect(await timeDe('gabi')).toBe('ONC');
  });

  it('durante a Copa, Convite e Troca casada nem nascem', async () => {
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await comentar('nina', 'ENTRO Capivara meia');
    await comentar('lia', 'ENTRO Onça meia');
    const [nina, lia] = [await idDe('nina'), await idDe('lia')];
    const naCopa = new Date('2026-11-30T15:00:00Z');
    const convite = await convidar(banco, { autorId: tec.jogadorId, jogadorId: nina, agora: naCopa, comVinculo: new Set([nina]) });
    expect(convite).toMatchObject({ ok: false });
    expect(convite.mensagem).toContain('Copa');
    const troca = await proporTroca(banco, { autorId: nina, jogadorA: nina, jogadorB: lia, agora: naCopa, comVinculo: new Set([nina, lia]), trocaUsada: async () => false });
    expect(troca).toMatchObject({ ok: false });
    expect(troca.mensagem).toContain('Copa');
  });

  it('com Técnico no destino, o TRANSFERIR vira Pedido; recusado não gasta a troca', async () => {
    await comentar('gabi', 'ENTRO Tatu meia');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    expect(await comentar('gabi', 'TRANSFERIR Onça', '2026-11-28T14:00:00Z')).toBe('PEDIDO_ENVIADO');
    expect(await timeDe('gabi')).toBe('TAT');
    const p = (await banco.query<{ id: number }>(`SELECT id FROM pedido_transferencia WHERE status = 'ABERTO'`)).rows[0]!;
    expect(await decidirPedido(banco, tec.jogadorId, p.id, false, new Date('2026-11-28T15:00:00Z'), new Set())).toMatchObject({ ok: true });
    // Recusado não gasta: pede outro Time e passa (sem Técnico, nem Capitão com Vínculo: direto).
    expect(await comentar('gabi', 'TRANSFERIR Capivara', '2026-11-28T16:00:00Z')).toBe('TRANSFERIDO');
  });

  it('sem resposta até o prazo, o Pedido vale como aceito (pela hora do pedido, na Janela)', async () => {
    await comentar('gabi', 'ENTRO Tatu meia');
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await comentar('gabi', 'TRANSFERIR Onça', '2026-11-28T14:00:00Z');
    expect(await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'))).toEqual([]);
    const avisos = await resolverPrazos(banco, new Date('2026-11-29T14:30:00Z'));
    expect(avisos[0]?.mensagem).toMatch(/aceito.*Janela/);
    expect(await timeDe('gabi')).toBe('ONC');
  });

  it('sem Técnico, o Capitão com Vínculo decide; o pedido da Posição dele espera o prazo', async () => {
    for (const u of ['cap1', 'cap2']) await comentar(u, 'ENTRO Onça atacante');
    await comentar('gabi', 'ENTRO Tatu atacante');
    const capitao = await idDe('cap1');
    const d = await quemDecide(banco, 'ONC', PRE, new Set([capitao]));
    expect(d).toMatchObject({ tipo: 'CAPITAO', jogadorId: capitao, posicao: 'ATA' });
    expect(await comentar('gabi', 'TRANSFERIR Onça', '2026-11-28T14:00:00Z', [capitao])).toBe('PEDIDO_ENVIADO');
    const p = (await banco.query<{ id: number; decisor_id: string | null }>(`SELECT id, decisor_id FROM pedido_transferencia WHERE status = 'ABERTO'`)).rows[0]!;
    expect(p.decisor_id).toBeNull();
    expect(await decidirPedido(banco, capitao, p.id, false, new Date('2026-11-28T15:00:00Z'), new Set([capitao]))).toMatchObject({ ok: false });
  });

  it('quem caiu na T2 troca direto para a Série A na Janela da T3', async () => {
    await comentar('rebaixado', 'ENTRO Jacaré zagueiro');
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    expect(await comentar('rebaixado', 'TRANSFERIR Onça', '2026-11-28T14:00:00Z')).toBe('TRANSFERIDO');
  });
});

describe('Fila de espera, Convite e Troca casada (ADR-0111)', () => {
  it('Posição cheia: o veterano entra na Fila e é chamado quando abre vaga', async () => {
    for (let k = 0; k < 4; k++) await comentar(`ata${k}`, 'ENTRO Onça atacante');
    await comentar('gabi', 'ENTRO Tatu atacante');
    expect(await comentar('gabi', 'TRANSFERIR Onça', '2026-11-28T14:00:00Z')).toBe('NA_FILA');
    expect(respostas.at(-1)).toMatch(/Fila de espera e é o 1º/);
    // Abre vaga: um atacante da Onça vai para a Capivara.
    await comentar('ata0', 'TRANSFERIR Capivara', '2026-11-28T15:00:00Z');
    await resolverPrazos(banco, new Date('2026-11-28T15:10:00Z'));
    expect(await timeDe('gabi')).toBe('ONC');
  });

  it('durante a Copa, o veterano da Fila não é chamado: guarda o lugar e entra depois da Final da Copa (ADR-0088)', async () => {
    for (let k = 0; k < 4; k++) await comentar(`ata${k}`, 'ENTRO Onça atacante');
    await comentar('gabi', 'ENTRO Tatu atacante');
    expect(await comentar('gabi', 'TRANSFERIR Onça', '2026-11-28T14:00:00Z')).toBe('NA_FILA');
    // Abre vaga no meio da Copa (um atacante da Onça sai do Elenco).
    await banco.query(`UPDATE jogador SET banido = true WHERE username = 'ata0'`);
    await resolverPrazos(banco, new Date('2026-11-30T15:00:00Z'));
    expect(await timeDe('gabi')).toBe('TAT');
    expect((await banco.query<{ status: string }>(`SELECT status FROM fila_espera WHERE username = 'gabi'`)).rows[0]!.status).toBe('ESPERANDO');
    // A Copa tem campeão: a Fila anda.
    await banco.query(`UPDATE temporada SET campeao_copa_id = 'ONC' WHERE id = $1`, [t3]);
    await resolverPrazos(banco, new Date('2026-12-02T23:00:00Z'));
    expect(await timeDe('gabi')).toBe('ONC');
  });

  it('o Técnico não veste camisa: quem chega com o número dele entra com o número (ADR-0127)', async () => {
    await comentar('tonho', 'ENTRO Onça atacante');
    await banco.query(`UPDATE jogador_todos SET numero = 5 WHERE username = 'tonho'`);
    const tec = await aprovarTecnico(banco, { username: 'tonho', time: 'ONC', agora: PRE, naJanela: true });
    expect((await banco.query<{ numero: number | null }>(`SELECT numero FROM jogador_todos WHERE id = $1`, [tec.jogadorId])).rows[0]!.numero).toBeNull();
    await comentar('nina', 'ENTRO Capivara meia');
    const nina = await idDe('nina');
    await banco.query(`UPDATE jogador_todos SET numero = 5 WHERE id = $1`, [nina]);
    await convidar(banco, { autorId: tec.jogadorId, jogadorId: nina, agora: PRE, comVinculo: new Set([nina]) });
    const c = (await banco.query<{ id: number }>(`SELECT id FROM convite WHERE status = 'ABERTO'`)).rows[0]!;
    expect(await responderConvite(banco, nina, c.id, true, new Date('2026-11-28T13:00:00Z'))).toMatchObject({ ok: true });
    expect((await banco.query<{ time_id: string; numero: number }>(`SELECT time_id, numero FROM jogador WHERE id = $1`, [nina])).rows[0]).toEqual({ time_id: 'ONC', numero: 5 });
  });

  it('Convite aceito: o Jogador troca na hora', async () => {
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await comentar('nina', 'ENTRO Capivara meia');
    const nina = await idDe('nina');
    expect(await convidar(banco, { autorId: tec.jogadorId, jogadorId: nina, agora: PRE, comVinculo: new Set([nina]) })).toMatchObject({ ok: true });
    const c = (await banco.query<{ id: number }>(`SELECT id FROM convite WHERE status = 'ABERTO'`)).rows[0]!;
    expect(await responderConvite(banco, nina, c.id, true, new Date('2026-11-28T13:00:00Z'))).toMatchObject({ ok: true });
    expect(await timeDe('nina')).toBe('ONC');
  });

  it('Convite para quem não tem Vínculo vale como aceito no fim do prazo (ADR-0124)', async () => {
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    // Capivara e Tatu têm Técnico (em silêncio): há quem possa segurar (ADR-0151).
    const cap = await aprovarTecnico(banco, { username: 'dona.cida', time: 'CAP', agora: PRE, naJanela: true });
    const tat = await aprovarTecnico(banco, { username: 'ze.do.tatu', time: 'TAT', agora: PRE, naJanela: true });
    const v = new Set([tec.jogadorId, cap.jogadorId, tat.jogadorId]);
    await comentar('nina', 'ENTRO Capivara meia');
    await comentar('rui', 'ENTRO Tatu meia');
    const [nina, rui] = [await idDe('nina'), await idDe('rui')];
    const r = await convidar(banco, { autorId: tec.jogadorId, jogadorId: nina, agora: PRE, comVinculo: v });
    expect(r).toMatchObject({ ok: true });
    expect(r.mensagem).toMatch(/não tem Vínculo/);
    // O rui também é convidado, mas vincula e recusa: fica onde está.
    await convidar(banco, { autorId: tec.jogadorId, jogadorId: rui, agora: PRE, comVinculo: v });
    const doRui = (await banco.query<{ id: number }>(`SELECT id FROM convite WHERE jogador_id = $1`, [rui])).rows[0]!;
    expect(await responderConvite(banco, rui, doRui.id, false, PRE)).toMatchObject({ ok: true });
    // Antes do prazo, nada muda.
    await resolverPrazos(banco, new Date(PRE.getTime() + 60_000));
    expect(await timeDe('nina')).toBe('CAP');
    await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'));
    expect(await timeDe('nina')).toBe('ONC');
    expect(await timeDe('rui')).toBe('TAT');
    expect((await banco.query<{ status: string }>(`SELECT status FROM convite WHERE jogador_id = $1`, [nina])).rows[0]!.status).toBe('ACEITO');
  });

  it('Convite para quem não tem Vínculo num Time sem ninguém que segure nem nasce (ADR-0151)', async () => {
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await comentar('nina', 'ENTRO Capivara meia');
    const r = await convidar(banco, { autorId: tec.jogadorId, jogadorId: await idDe('nina'), agora: PRE, comVinculo: new Set([tec.jogadorId]) });
    expect(r).toMatchObject({ ok: false, mensagem: expect.stringMatching(/não pode ser feito/) });
    expect((await banco.query(`SELECT 1 FROM convite`)).rows).toHaveLength(0);
    await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'));
    expect(await timeDe('nina')).toBe('CAP');
  });

  it('a trava: o Time de origem segura (o Convite cai) ou libera (vai na hora); só quem decide lá (ADR-0124)', async () => {
    const onca = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const capivara = await aprovarTecnico(banco, { username: 'dona.cida', time: 'CAP', agora: PRE, naJanela: true });
    await comentar('nina', 'ENTRO Capivara meia');
    await comentar('lia', 'ENTRO Capivara meia');
    const [nina, lia] = [await idDe('nina'), await idDe('lia')];
    const v = new Set([onca.jogadorId, capivara.jogadorId]);
    await convidar(banco, { autorId: onca.jogadorId, jogadorId: nina, agora: PRE, comVinculo: v });
    await convidar(banco, { autorId: onca.jogadorId, jogadorId: lia, agora: PRE, comVinculo: v });
    const id = async (j: string) => (await banco.query<{ id: number }>(`SELECT id FROM convite WHERE jogador_id = $1`, [j])).rows[0]!.id;
    // O painel da Capivara mostra os dois em "Querem levar".
    const p = (await painelDoTime(banco, capivara.jogadorId, PRE, v))!;
    expect(p.saidas!.map((x) => [x.jogador.id, x.para])).toEqual(expect.arrayContaining([[nina, 'ONC'], [lia, 'ONC']]));
    // Quem não decide pela Capivara não responde.
    expect(await responderConviteDaOrigem(banco, { pessoaId: onca.jogadorId, conviteId: await id(nina), liberar: true, agora: PRE, comVinculo: v })).toMatchObject({ ok: false });
    // Segura a nina: o Convite cai e ela fica, nem no prazo vai.
    expect(await responderConviteDaOrigem(banco, { pessoaId: capivara.jogadorId, conviteId: await id(nina), liberar: false, agora: PRE, comVinculo: v })).toMatchObject({ ok: true });
    // Libera a lia: vai na hora.
    expect(await responderConviteDaOrigem(banco, { pessoaId: capivara.jogadorId, conviteId: await id(lia), liberar: true, agora: PRE, comVinculo: v })).toMatchObject({ ok: true });
    expect(await timeDe('lia')).toBe('ONC');
    await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'));
    expect(await timeDe('nina')).toBe('CAP');
  });

  it('Troca casada com quem não tem Vínculo: o aceite dele já conta, e no prazo ela acontece (ADR-0124)', async () => {
    for (let k = 0; k < 4; k++) await comentar(`onc${k}`, 'ENTRO Onça atacante');
    for (let k = 0; k < 4; k++) await comentar(`tat${k}`, 'ENTRO Tatu atacante');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const tecTatu = await aprovarTecnico(banco, { username: 'dona.cida', time: 'TAT', agora: PRE, naJanela: true });
    const [a, b] = [await idDe('onc0'), await idDe('tat0')];
    // Ninguém além dos Técnicos tem Vínculo; o do Tatu fica em silêncio.
    const v = new Set([tec.jogadorId, tecTatu.jogadorId]);
    const r = await proporTroca(banco, { autorId: tec.jogadorId, jogadorA: a, jogadorB: b, agora: PRE, comVinculo: v, trocaUsada: async () => false });
    expect(r).toMatchObject({ ok: true });
    expect(r.mensagem).toMatch(/não têm Vínculo/);
    await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'));
    expect(await timeDe('onc0')).toBe('TAT');
    expect(await timeDe('tat0')).toBe('ONC');
  });

  it('Troca casada com quem não tem Vínculo num Time sem ninguém que decida nem nasce (ADR-0149)', async () => {
    for (let k = 0; k < 4; k++) await comentar(`onc${k}`, 'ENTRO Onça atacante');
    for (let k = 0; k < 4; k++) await comentar(`tat${k}`, 'ENTRO Tatu atacante');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const [a, b] = [await idDe('onc0'), await idDe('tat0')];
    // Ninguém do Tatu tem Vínculo: não há quem recuse pelo tat0.
    const r = await proporTroca(banco, { autorId: tec.jogadorId, jogadorA: a, jogadorB: b, agora: PRE, comVinculo: new Set([tec.jogadorId]), trocaUsada: async () => false });
    expect(r).toMatchObject({ ok: false });
    expect(r.mensagem).toMatch(/do Tatu não tem Vínculo/);
    expect((await banco.query(`SELECT 1 FROM troca_casada`)).rows).toHaveLength(0);
  });

  it('o Capitão recusa a Troca casada da própria Posição, mas não aceita por ela (ADR-0149)', async () => {
    for (let k = 0; k < 4; k++) await comentar(`onc${k}`, 'ENTRO Onça atacante');
    for (let k = 0; k < 4; k++) await comentar(`tat${k}`, 'ENTRO Tatu atacante');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const [a, b] = [await idDe('onc0'), await idDe('tat1')];
    // Só o Capitão do Tatu (atacante) tem Vínculo no Tatu.
    const sem = new Set([tec.jogadorId]);
    const capitao = (await quemDecide(banco, 'TAT', PRE, new Set([...sem, ...(await Promise.all(['tat0', 'tat1', 'tat2', 'tat3'].map(idDe)))])))!.jogadorId;
    const v = new Set([tec.jogadorId, capitao]);
    expect(await quemDecide(banco, 'TAT', PRE, v)).toMatchObject({ tipo: 'CAPITAO', posicao: 'ATA' });
    const outro = capitao === b ? await idDe('tat2') : b;
    expect(await proporTroca(banco, { autorId: tec.jogadorId, jogadorA: a, jogadorB: outro, agora: PRE, comVinculo: v, trocaUsada: async () => false })).toMatchObject({ ok: true });
    const t = (await banco.query<{ id: number }>(`SELECT id FROM troca_casada WHERE status = 'ABERTA'`)).rows[0]!;
    expect(await responderTroca(banco, { pessoaId: capitao, trocaId: t.id, aceitar: true, agora: PRE, comVinculo: v })).toMatchObject({ ok: false, mensagem: expect.stringMatching(/só pode recusar/) });
    expect(await responderTroca(banco, { pessoaId: capitao, trocaId: t.id, aceitar: false, agora: PRE, comVinculo: v })).toMatchObject({ ok: true });
    await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'));
    expect(await timeDe('onc0')).toBe('ONC');
  });

  it('Troca casada: com os dois Jogadores de acordo e os Times em silêncio, acontece no prazo', async () => {
    for (let k = 0; k < 4; k++) await comentar(`onc${k}`, 'ENTRO Onça atacante');
    for (let k = 0; k < 4; k++) await comentar(`tat${k}`, 'ENTRO Tatu atacante');
    const [a, b] = [await idDe('onc0'), await idDe('tat0')];
    const v = new Set([a, b]);
    expect(await proporTroca(banco, { autorId: a, jogadorA: a, jogadorB: b, agora: PRE, comVinculo: v, trocaUsada: async () => false })).toMatchObject({ ok: true });
    const t = (await banco.query<{ id: number }>(`SELECT id FROM troca_casada WHERE status = 'ABERTA'`)).rows[0]!;
    expect(await responderTroca(banco, { pessoaId: b, trocaId: t.id, aceitar: true, agora: PRE, comVinculo: v })).toMatchObject({ ok: true });
    expect(await timeDe('onc0')).toBe('ONC');
    await resolverPrazos(banco, new Date('2026-11-29T13:00:00Z'));
    expect(await timeDe('onc0')).toBe('TAT');
    expect(await timeDe('tat0')).toBe('ONC');
  });
});

describe('Troca casada que não passa inteira (ADR-0147)', () => {
  it('se o segundo Jogador já usou a troca, ela cai inteira: ninguém muda, ninguém gasta e o prazo não trava', async () => {
    for (let k = 0; k < 4; k++) await comentar(`onc${k}`, 'ENTRO Onça atacante');
    for (let k = 0; k < 4; k++) await comentar(`tat${k}`, 'ENTRO Tatu atacante');
    const [a, b] = [await idDe('onc0'), await idDe('tat0')];
    const v = new Set([a, b]);
    expect(await proporTroca(banco, { autorId: a, jogadorA: a, jogadorB: b, agora: PRE, comVinculo: v, trocaUsada: async () => false })).toMatchObject({ ok: true });
    const t = (await banco.query<{ id: number }>(`SELECT id FROM troca_casada WHERE status = 'ABERTA'`)).rows[0]!;
    expect(await responderTroca(banco, { pessoaId: b, trocaId: t.id, aceitar: true, agora: PRE, comVinculo: v })).toMatchObject({ ok: true });
    // Antes do prazo, o segundo Jogador gasta a troca dele indo para outro Time.
    expect(await comentar('tat0', 'TRANSFERIR Capivara', '2026-11-28T13:00:00Z')).toBe('TRANSFERIDO');
    const avisos = await banco.transacao((tx) => resolverPrazos(tx, new Date('2026-11-29T13:00:00Z')));
    expect(await timeDe('onc0')).toBe('ONC');
    expect(await timeDe('tat0')).toBe('CAP');
    expect((await banco.query<{ status: string }>(`SELECT status FROM troca_casada WHERE id = $1`, [t.id])).rows[0]!.status).toBe('CAIU');
    expect((await banco.query(`SELECT 1 FROM transferencia WHERE jogador_id = $1`, [a])).rows).toHaveLength(0);
    expect(avisos.map((x) => x.mensagem)).toEqual(expect.arrayContaining([expect.stringMatching(/Troca casada caiu \(um dos dois já tinha usado a troca\)/)]));
    // A próxima passada não tenta de novo nem quebra.
    await expect(resolverPrazos(banco, new Date('2026-11-29T13:10:00Z'))).resolves.toBeDefined();
  });
});

describe('Plano do Time com Técnico (ADRs 0111 e 0112)', () => {
  it('o Técnico decide; com Técnico, o Capitão sugere e a Sugestão vale no que ele não decidiu', async () => {
    const { aplicarEscolha } = await import('../src/temporada2.js');
    const { planosDaPartida } = await import('../src/planoDoTime.js');
    for (const u of ['cap1', 'z1', 'm1']) await comentar(u, `ENTRO Onça ${u === 'z1' ? 'zagueiro' : u === 'm1' ? 'meia' : 'atacante'}`);
    const [cap, z1, m1] = [await idDe('cap1'), await idDe('z1'), await idDe('m1')];
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const vinc = async () => new Set([cap, tec.jogadorId]);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '2-3-1' }, PRE, vinc)).ok).toBe(true);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FIXADOS', valor: [z1, m1] }, PRE, vinc)).ok).toBe(true);
    // O Capitão sugere Postura e Formação: a Formação é do Técnico; a Postura vale a sugestão.
    expect((await aplicarEscolha(banco, cap, { tipo: 'POSTURA', valor: 'OFENSIVA' }, PRE, vinc)).mensagem).toMatch(/Sugestão/);
    await aplicarEscolha(banco, cap, { tipo: 'FORMACAO', valor: '3-2-1' }, PRE, vinc);
    // O Capitão não fixa a si mesmo, e o Técnico não faz Presença.
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'PRESENCA' }, PRE, vinc)).ok).toBe(false);
    const p = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 1`)).rows[0]!;
    expect((await planosDaPartida(banco, p.id)).get('ONC')).toMatchObject({ formacao: '2-3-1', postura: 'OFENSIVA', fixados: [z1, m1] });
    // Os Batedores continuam do Capitão.
    expect((await aplicarEscolha(banco, cap, { tipo: 'BATEDORES', valor: [cap] }, PRE, vinc)).ok).toBe(true);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'BATEDORES', valor: [cap] }, PRE, vinc)).ok).toBe(false);
  });

  it('o titular fixado entra mesmo sem Presença, na frente do rodízio', async () => {
    const { aplicarEscolha } = await import('../src/temporada2.js');
    const { escalarPartida } = await import('../src/escalacao.js');
    for (let k = 0; k < 4; k++) await comentar(`a${k}`, 'ENTRO Onça atacante');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const ultimo = await idDe('a3');
    await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FIXADOS', valor: [ultimo] }, PRE, async () => new Set());
    const p = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 1`)).rows[0]!;
    await escalarPartida(banco, p.id);
    const r = (await banco.query<{ fixado: boolean; reserva: boolean }>(`SELECT fixado, reserva FROM escalacao WHERE partida_id = $1 AND jogador_id = $2`, [p.id, ultimo])).rows[0];
    expect(r).toMatchObject({ fixado: true, reserva: false });
  });

  // O Amistoso conta no rodízio do fixar (ADR-0191), seja o jogo em que fixou ou o do descanso.
  it.each([['jogos oficiais', null], ['o 1º é Amistoso', 0], ['o 2º é Amistoso', 1]] as const)('fixado num jogo descansa no seguinte (só pela Presença) e pode ser fixado de novo depois: %s', async (_, amistoso) => {
    const { aplicarEscolha } = await import('../src/temporada2.js');
    const { escalarPartida } = await import('../src/escalacao.js');
    for (let k = 0; k < 4; k++) await comentar(`a${k}`, 'ENTRO Onça atacante');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const ultimo = await idDe('a3');
    const jogos = (await banco.query<{ id: number; apito: Date }>(`SELECT id, apito_inicial AS apito FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 3`)).rows;
    if (amistoso !== null) await banco.query(`UPDATE partida SET amistoso = true WHERE id = $1`, [jogos[amistoso]!.id]);
    const depois = (k: number) => new Date(new Date(jogos[k]!.apito).getTime() + 60_000);
    const fixar = (agora: Date) => aplicarEscolha(banco, tec.jogadorId, { tipo: 'FIXADOS', valor: [ultimo] }, agora, async () => new Set());
    expect((await fixar(PRE)).ok).toBe(true);
    await escalarPartida(banco, jogos[0]!.id);
    // Jogo 2: não dá para fixar de novo; mesmo um plano já gravado não vale na Escalação.
    const r2 = await fixar(depois(0));
    expect(r2.ok).toBe(false);
    expect(r2.mensagem).toMatch(/fixado no jogo anterior/);
    await banco.query(`INSERT INTO postura (partida_id, time_id, fixados, do_tecnico) VALUES ($1, 'ONC', $2, '["fixados"]') ON CONFLICT (partida_id, time_id) DO UPDATE SET fixados = EXCLUDED.fixados, do_tecnico = EXCLUDED.do_tecnico`, [jogos[1]!.id, [ultimo]]);
    await escalarPartida(banco, jogos[1]!.id);
    expect((await banco.query<{ fixado: boolean }>(`SELECT fixado FROM escalacao WHERE partida_id = $1 AND jogador_id = $2`, [jogos[1]!.id, ultimo])).rows[0]?.fixado ?? false).toBe(false);
    // Jogo 3: pode de novo.
    expect((await fixar(depois(1))).ok).toBe(true);
  });

  it('escanteio e Marcação do Capitão chegam à simulação; Marcação só com marcador ZAG/MEI e alvo de linha rival', async () => {
    const { aplicarEscolha } = await import('../src/temporada2.js');
    const { capitaoEmCampo } = await import('../src/planoDoTime.js');
    for (const u of ['cap1', 'z1']) await comentar(u, `ENTRO Onça ${u === 'z1' ? 'zagueiro' : 'atacante'}`);
    const [cap, z1] = [await idDe('cap1'), await idDe('z1')];
    const p = (await banco.query<{ id: number; mandante_id: TimeId; visitante_id: TimeId }>(`SELECT id, mandante_id, visitante_id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 1`)).rows[0]!;
    const rival = p.mandante_id === 'ONC' ? p.visitante_id : p.mandante_id;
    const nomeDoRival = { TAT: 'Tatu', CAP: 'Capivara', LEA: 'Leão', JAC: 'Jacaré', TUC: 'Tucano', LOB: 'Lobo', ARA: 'Arara', COR: 'Coruja' }[rival as string] ?? rival;
    await comentar('alvo1', `ENTRO ${nomeDoRival} atacante`);
    await comentar('golrival', `ENTRO ${nomeDoRival} goleiro`);
    const [alvo, gol] = [await idDe('alvo1'), await idDe('golrival')];
    const vinc = async () => new Set([cap]);
    expect((await aplicarEscolha(banco, cap, { tipo: 'ESCANTEIO', valor: [z1, cap] }, PRE, vinc)).ok).toBe(true);
    expect((await aplicarEscolha(banco, cap, { tipo: 'MARCACAO', valor: `${cap}:${alvo}` }, PRE, vinc)).ok).toBe(false);
    expect((await aplicarEscolha(banco, cap, { tipo: 'MARCACAO', valor: `${z1}:${gol}` }, PRE, vinc)).ok).toBe(false);
    expect((await aplicarEscolha(banco, cap, { tipo: 'MARCACAO', valor: `${z1}:${alvo}` }, PRE, vinc)).ok).toBe(true);
    const lado = p.mandante_id === 'ONC' ? 'mandante' : 'visitante';
    const r = await capitaoEmCampo(banco, p.id, p.mandante_id, p.visitante_id);
    expect(r.escanteio[lado]).toEqual([z1, cap]);
    expect(r.marcacao[lado]).toEqual({ marcador: z1, alvo });
    expect(r.marcacao[lado === 'mandante' ? 'visitante' : 'mandante']).toBeUndefined();
  });

  it('o Grito da Temporada escolhido na Janela vai para a faixa das Partidas do Time', async () => {
    const { aplicarEscolha } = await import('../src/temporada2.js');
    const { gritosDaPartida } = await import('../src/planoDoTime.js');
    const { GRITOS_DA_TEMPORADA } = await import('@liga/shared');
    await comentar('cap1', 'ENTRO Onça atacante');
    const cap = await idDe('cap1');
    const p = (await banco.query<{ id: number; mandante_id: TimeId }>(`SELECT id, mandante_id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 1`)).rows[0]!;
    expect(await gritosDaPartida(banco, p.id)).toEqual({});
    expect((await aplicarEscolha(banco, cap, { tipo: 'GRITO', valor: '2' }, PRE, async () => new Set([cap]))).ok).toBe(true);
    const lado = p.mandante_id === 'ONC' ? 'mandante' : 'visitante';
    expect(await gritosDaPartida(banco, p.id)).toEqual({ [lado]: GRITOS_DA_TEMPORADA.ONC[2] });
    // Depois do primeiro jogo, o Grito não muda mais.
    expect((await aplicarEscolha(banco, cap, { tipo: 'GRITO', valor: '0' }, new Date('2026-12-30T12:00:00Z'), async () => new Set([cap]))).ok).toBe(false);
  });

  it('Avisos pessoais: Pedido para o Técnico, Convite e resposta, só para quem tem aparelho ligado', async () => {
    const { tomarAvisosPessoais, houveAvisoPessoal } = await import('../src/avisosPessoais.js');
    const ligar = (id: string, n: number) =>
      banco.query(`INSERT INTO aviso_aparelho (endpoint, p256dh, auth, times, jogador_id) VALUES ($1, 'B', 'A', '{}', $2)`, [`https://push.exemplo.com/${n}`, id]);
    await comentar('gabi', 'ENTRO Tatu meia');
    await comentar('nina', 'ENTRO Capivara meia');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const [gabi, nina] = [await idDe('gabi'), await idDe('nina')];
    await ligar(tec.jogadorId, 1);
    await ligar(gabi, 2);
    houveAvisoPessoal();
    // Pedido: o Técnico é avisado.
    expect(await comentar('gabi', 'TRANSFERIR Onça', '2026-11-28T14:00:00Z')).toBe('PEDIDO_ENVIADO');
    expect(houveAvisoPessoal()).toBe(true);
    let fila = await tomarAvisosPessoais(banco);
    expect(fila.map((e) => [e.aparelho.endpoint, e.aviso.tipo])).toEqual([['https://push.exemplo.com/1', 'PEDIDO']]);
    expect(fila[0]!.aviso.url).toBe('#/time/ONC');
    // Resposta: quem pediu é avisado. A fila já tomada não volta.
    const p = (await banco.query<{ id: number }>(`SELECT id FROM pedido_transferencia WHERE status = 'ABERTO'`)).rows[0]!;
    await decidirPedido(banco, tec.jogadorId, p.id, false, new Date('2026-11-28T15:00:00Z'), new Set());
    fila = await tomarAvisosPessoais(banco);
    expect(fila.map((e) => [e.aparelho.endpoint, e.aviso.tipo])).toEqual([['https://push.exemplo.com/2', 'TRANSFERENCIA']]);
    expect(fila[0]!.aviso.corpo).toMatch(/^O time ONC recusou/);
    // Convite para quem não ligou os Avisos: nada na fila.
    houveAvisoPessoal();
    expect(await convidar(banco, { autorId: tec.jogadorId, jogadorId: nina, agora: PRE, comVinculo: new Set([nina]) })).toMatchObject({ ok: true });
    expect(await tomarAvisosPessoais(banco)).toEqual([]);
    expect(houveAvisoPessoal()).toBe(false);
  });
});

describe('Pedidos para ser Técnico no Painel do Dono (ADR-0121)', () => {
  const ligarAvisos = (id: string) =>
    banco.query(`INSERT INTO aviso_aparelho (endpoint, p256dh, auth, times, jogador_id) VALUES ($1, 'B', 'A', '{}', $2)`, [`https://push.exemplo.com/${id}`, id]);
  const avisosDe = async (id: string) =>
    (await banco.query<{ tipo: string; corpo: string }>(`SELECT tipo, corpo FROM aviso_pessoal WHERE jogador_id = $1 ORDER BY id`, [id])).rows;

  it('lista os pedidos por Time, em ordem de chegada, marcando o primeiro de cada Time', async () => {
    await comentar('bruninho', 'ENTRO Tatu atacante');
    await comentar('zeca', 'ENTRO Capivara meia');
    await comentar('dudu', 'ENTRO Onça goleiro');
    await pedirParaSerTecnico(banco, await idDe('zeca'), 'TAT', new Date('2026-11-28T12:05:00Z'));
    await pedirParaSerTecnico(banco, await idDe('bruninho'), 'TAT', new Date('2026-11-28T12:01:00Z'));
    await pedirParaSerTecnico(banco, await idDe('dudu'), 'ONC', new Date('2026-11-28T12:03:00Z'));
    const pedidos = await pedidosDeTecnico(banco);
    expect(pedidos.map((p) => [p.time, p.username, p.primeiroDoTime, p.timeAtual])).toEqual([
      ['ONC', 'dudu', true, 'ONC'],
      ['TAT', 'bruninho', true, 'TAT'],
      ['TAT', 'zeca', false, 'CAP'],
    ]);
    expect(pedidos[1]!.pedidoEm).toBe('2026-11-28T12:01:00.000Z');
    expect(pedidos.every((p) => !p.timeTemTecnico)).toBe(true);
  });

  it('recusar tira o pedido da lista, o Jogador segue jogando e recebe o Aviso', async () => {
    await comentar('bruninho', 'ENTRO Tatu atacante');
    const id = await idDe('bruninho');
    await ligarAvisos(id);
    await pedirParaSerTecnico(banco, id, 'TAT', PRE);
    const [p] = await pedidosDeTecnico(banco);
    expect(await recusarPedidoDeTecnico(banco, p!.id, PRE)).toEqual({ jogadorId: id, time: 'TAT' });
    expect(await pedidosDeTecnico(banco)).toEqual([]);
    expect(await timeDe('bruninho')).toBe('TAT');
    expect(await avisosDe(id)).toEqual([{ tipo: 'TECNICO', corpo: 'A Liga não aprovou o pedido. Você segue jogando normalmente.' }]);
    // Recusar de novo não faz nada; e ele pode pedir outra vez.
    expect(await recusarPedidoDeTecnico(banco, p!.id, PRE)).toBeNull();
    expect(await pedirParaSerTecnico(banco, id, 'TAT', PRE)).toMatchObject({ ok: true });
  });

  it('aprovar um Técnico derruba os outros pedidos para o mesmo Time', async () => {
    await comentar('bruninho', 'ENTRO Tatu atacante');
    await comentar('zeca', 'ENTRO Capivara meia');
    await comentar('dudu', 'ENTRO Onça goleiro');
    const zeca = await idDe('zeca');
    await ligarAvisos(zeca);
    await pedirParaSerTecnico(banco, await idDe('bruninho'), 'TAT', PRE);
    await pedirParaSerTecnico(banco, zeca, 'TAT', PRE);
    await pedirParaSerTecnico(banco, await idDe('dudu'), 'ONC', PRE);
    await aprovarTecnico(banco, { username: 'bruninho', time: 'TAT', agora: PRE, naJanela: true });
    expect((await pedidosDeTecnico(banco)).map((p) => p.username)).toEqual(['dudu']);
    expect(await timeDe('zeca')).toBe('CAP');
    expect(await avisosDe(zeca)).toEqual([{ tipo: 'TECNICO', corpo: 'O Tatu já tem Técnico. Você segue jogando normalmente.' }]);
  });

  it('a Janela do Técnico vale na Pré-temporada até o Corte do primeiro jogo', async () => {
    const primeiro = (await banco.query<{ apito: Date | string }>(`SELECT min(apito_inicial) AS apito FROM partida`)).rows[0]!.apito;
    const corte = new Date(new Date(primeiro).getTime() - 30 * 60_000);
    expect(await janelaDoTecnico(banco, PRE)).toBe(true);
    expect(await janelaDoTecnico(banco, new Date(corte.getTime() - 1000))).toBe(true);
    expect(await janelaDoTecnico(banco, corte)).toBe(false);
  });
});

describe('Meu Time: Jogadores disponíveis (ADR-0123)', () => {
  it('quem decide vê os de outros Times, por OVR, marcando o Vínculo; quem não decide não vê', async () => {
    await comentar('ana', 'ENTRO Capivara atacante');
    await comentar('beto', 'ENTRO Tatu atacante');
    await comentar('caio', 'ENTRO Lobo meia');
    await comentar('dani', 'ENTRO Onça atacante');
    const [ana, beto, caio, dani] = await Promise.all(['ana', 'beto', 'caio', 'dani'].map(idDe));
    await banco.query(`UPDATE jogador_todos SET ovr = 70 WHERE id = $1`, [caio]);
    const a = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const vinculos = new Set([a.jogadorId, ana!, caio!, dani!]);
    const p = (await painelDoTime(banco, a.jogadorId, PRE, vinculos))!;
    // A dani (do próprio Time) fica de fora; o caio (OVR 70) vem primeiro; o beto vem sem Vínculo.
    expect(p.disponiveis![0]!.id).toBe(caio);
    expect(new Set(p.disponiveis!.map((x) => x.id))).toEqual(new Set([caio, ana, beto]));
    expect(p.disponiveis!.find((x) => x.id === beto)!.vinculo).toBe(false);
    expect(p.disponiveis!.find((x) => x.id === ana)!.vinculo).toBe(true);
    expect(p.vinculadosDeFora).toEqual(expect.arrayContaining([ana, caio]));
    expect(p.vinculadosDeFora).not.toContain(beto);
    expect(p.elenco.find((x) => x.id === dani)?.vinculo).toBe(true);
    // A dani é Jogadora da Onça e não decide: não recebe a lista.
    const dela = (await painelDoTime(banco, dani!, PRE, vinculos))!;
    expect(dela.disponiveis).toBeUndefined();
    expect(dela.vinculadosDeFora).toBeUndefined();
  });
});

describe('Convite e Troca casada aceitos com a Copa rolando (ADR-0166)', () => {
  it('o Convite aceito na Copa é feito depois da Final, contando pela Janela', async () => {
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    await comentar('nina', 'ENTRO Capivara meia');
    const nina = await idDe('nina');
    const domingo = new Date('2026-11-29T18:00:00Z');
    expect(await convidar(banco, { autorId: tec.jogadorId, jogadorId: nina, agora: domingo, comVinculo: new Set([nina]) })).toMatchObject({ ok: true });
    const c = (await banco.query<{ id: number }>(`SELECT id FROM convite WHERE jogador_id = $1`, [nina])).rows[0]!;
    expect(await responderConvite(banco, nina, c.id, true, new Date('2026-11-30T15:00:00Z'))).toEqual({ ok: true, mensagem: 'Convite aceito: a troca acontece depois da Final da Copa.' });
    await resolverPrazos(banco, new Date('2026-11-30T20:00:00Z'));
    expect(await timeDe('nina')).toBe('CAP');
    await banco.query(`UPDATE temporada SET campeao_copa_id = 'ONC' WHERE id = $1`, [t3]);
    await resolverPrazos(banco, new Date('2026-12-02T23:00:00Z'));
    expect(await timeDe('nina')).toBe('ONC');
    expect((await banco.query(`SELECT janela FROM transferencia WHERE jogador_id = $1`, [nina])).rows).toEqual([{ janela: true }]);
  });
});

describe('Troca casada vencendo com a Copa rolando (ADR-0166)', () => {
  it('fica aberta durante a Copa e é feita depois da Final', async () => {
    await comentar('nina', 'ENTRO Capivara meia');
    await comentar('lia', 'ENTRO Onça meia');
    const [nina, lia] = [await idDe('nina'), await idDe('lia')];
    const domingo = new Date('2026-11-29T18:00:00Z');
    expect(await proporTroca(banco, { autorId: nina, jogadorA: nina, jogadorB: lia, agora: domingo, comVinculo: new Set([nina, lia]), trocaUsada: async () => false })).toMatchObject({ ok: true });
    const t = (await banco.query<{ id: number }>(`SELECT id FROM troca_casada`)).rows[0]!;
    await responderTroca(banco, { pessoaId: lia, trocaId: t.id, aceitar: true, agora: domingo, comVinculo: new Set([nina, lia]) });
    await resolverPrazos(banco, new Date('2026-11-30T18:05:00Z'));
    expect(await timeDe('nina')).toBe('CAP');
    await banco.query(`UPDATE temporada SET campeao_copa_id = 'ONC' WHERE id = $1`, [t3]);
    await resolverPrazos(banco, new Date('2026-12-02T23:00:00Z'));
    expect([await timeDe('nina'), await timeDe('lia')]).toEqual(['ONC', 'CAP']);
  });
});
