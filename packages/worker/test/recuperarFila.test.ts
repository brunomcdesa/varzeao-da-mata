import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LIMITE_POR_POSICAO_T4, TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { recuperarFila, tirarDaFila } from '../src/recuperarFila.js';
import { resolverPrazos } from '../src/tecnico.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let t3: number;
let n = 0;
const AGORA = new Date('2026-12-14T12:00:00Z');
const TIMES: TimeId[] = [...TIMES_FUNDADORES, ...TIMES_NOVOS];
const comentar = (user: string, texto: string) =>
  processarComentario(banco, { igCommentId: `r${++n}`, igMediaId: 'm', igUserId: `ig-${user}`, username: user, texto, comentadoEm: AGORA }, { rodadaEmVotacao: null, forcar: true });
const esperar = (user: string, time: TimeId, posicao: string, status = 'SAIU', temporada = t3) =>
  banco.query(`INSERT INTO fila_espera (time_id, posicao, ig_user_id, username, ref, entrou_em, temporada_id, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [time, posicao, `ig-${user}`, user, `f-${user}`, AGORA.toISOString(), temporada, status]);
const jogador = async (user: string) => (await banco.query<{ time_id: TimeId; posicao: string }>(`SELECT time_id, posicao FROM jogador WHERE username = $1`, [user])).rows[0];
/** Enche uma Posição de um Time direto no banco. */
async function encher(time: TimeId, posicao: 'ZAG' | 'LAT' | 'GOL') {
  for (let k = 0; k < LIMITE_POR_POSICAO_T4[posicao]; k++) {
    await comentar(`x${++n}`, 'ENTRO Onça atacante');
    await banco.query(`UPDATE jogador SET time_id = $1, posicao = $2 WHERE username = $3`, [time, posicao, `x${n - 1}`]);
  }
}

beforeEach(async () => {
  banco = await bancoDeTeste();
  t3 = await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
  await banco.query(`UPDATE temporada SET status = 'ENCERRADA' WHERE id = $1`, [t3]);
  await criarTemporada(banco, { numero: 4, primeiraRodada: '2026-12-21', seed: 4, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
});
afterEach(async () => {
  await banco.fechar();
});

describe('recuperar-fila (ADR-0172)', () => {
  it('sem gravar só mostra; gravando, inscreve no Time pedido', async () => {
    await esperar('ana', 'ONC', 'ZAG');
    expect(await recuperarFila(banco, { agora: AGORA, gravar: false })).toMatchObject([{ username: 'ana', destino: { time: 'ONC', posicao: 'ZAG' } }]);
    expect(await jogador('ana')).toBeUndefined();
    expect(await recuperarFila(banco, { agora: AGORA, gravar: true })).toMatchObject([{ inscrito: true }]);
    expect(await jogador('ana')).toEqual({ time_id: 'ONC', posicao: 'ZAG' });
    expect(await recuperarFila(banco, { agora: AGORA, gravar: true })).toEqual([]);
  });

  it('Posição cheia no Time pedido: a mesma em outro Time; cheia em todos: a equivalente', async () => {
    await encher('ONC', 'ZAG');
    await esperar('bia', 'ONC', 'ZAG');
    const [bia] = await recuperarFila(banco, { agora: AGORA, gravar: false });
    expect(bia!.destino!.posicao).toBe('ZAG');
    expect(bia!.destino!.time).not.toBe('ONC');
    for (const t of TIMES.filter((x) => x !== 'ONC')) await encher(t, 'ZAG');
    await recuperarFila(banco, { agora: AGORA, gravar: true });
    expect(await jogador('bia')).toEqual({ time_id: 'ONC', posicao: 'LAT' });
  });

  it('goleiro não tem equivalente: sem vaga, volta para a Fila', async () => {
    for (const t of TIMES) await encher(t, 'GOL');
    await esperar('caio', 'ONC', 'GOL');
    expect(await recuperarFila(banco, { agora: AGORA, gravar: true })).toMatchObject([{ destino: null }]);
    expect((await banco.query(`SELECT 1 FROM fila_espera WHERE username = 'caio' AND status = 'ESPERANDO'`)).rows).toHaveLength(1);
  });

  it('a Fila passa de Temporada: quem espera da T3 é chamado na T4', async () => {
    await esperar('duda', 'ONC', 'ZAG', 'ESPERANDO');
    await resolverPrazos(banco, AGORA);
    expect(await jogador('duda')).toEqual({ time_id: 'ONC', posicao: 'ZAG' });
  });
});

describe('tirar-da-fila', () => {
  it('sem gravar só mostra; gravando, sai da Fila sem mexer nos outros', async () => {
    await esperar('ana', 'ONC', 'ZAG', 'ESPERANDO');
    await esperar('bia', 'ONC', 'ZAG', 'ESPERANDO');
    const esperando = async () => (await banco.query<{ username: string }>(`SELECT username FROM fila_espera WHERE status = 'ESPERANDO' ORDER BY username`)).rows.map((x) => x.username);
    expect(await tirarDaFila(banco, '@Ana', { gravar: false })).toEqual({ username: 'ana', time: 'ONC', posicao: 'ZAG' });
    expect(await esperando()).toEqual(['ana', 'bia']);
    await tirarDaFila(banco, 'ana', { gravar: true });
    expect(await esperando()).toEqual(['bia']);
    expect(await tirarDaFila(banco, 'ana', { gravar: true })).toBeNull();
  });
});
