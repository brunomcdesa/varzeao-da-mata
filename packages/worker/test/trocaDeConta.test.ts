import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Banco } from '../src/banco.js';
import { registrarApoioManual } from '../src/apoioAvulso.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { trocarDeConta } from '../src/trocaDeConta.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

let n = 0;
const comentar = (conta: string, username: string, texto: string, em: string, igCommentId = `c${++n}`) =>
  processarComentario(banco, { igCommentId, igMediaId: 'm', igUserId: conta, username, texto, comentadoEm: new Date(em) }, { rodadaEmVotacao: null });
const jogadores = async () =>
  (await banco.query<{ id: string; ig_user_id: string; username: string; time_id: string; posicao: string; ovr: number }>(`SELECT id::text AS id, ig_user_id, username, time_id, posicao, ovr FROM jogador ORDER BY id`)).rows;

describe('Troca de Conta (ADR-0125)', () => {
  it('sem gravar é só simulação', async () => {
    await comentar('conta-velha', 'velho', 'ENTRO ONC ATA', '2026-11-10T12:00:00Z');
    const r = await trocarDeConta(banco, '@velho', '@novo', { gravar: false });
    expect(r).toMatchObject({ de: 'velho', para: 'novo', time: 'ONC', posicao: 'ATA', idProvisorio: true, gravado: false });
    expect((await jogadores())[0]!.username).toBe('velho');
  });

  it('o mesmo Jogador passa para a conta nova, e o primeiro comentário do @ novo assume a conta', async () => {
    await comentar('conta-velha', 'velho', 'ENTRO ONC ATA', '2026-11-10T12:00:00Z');
    const [antes] = await jogadores();
    await trocarDeConta(banco, 'velho', 'novo', { gravar: true, agora: new Date('2026-11-20T12:00:00Z') });
    const [depois] = await jogadores();
    // Mesmo id: Partidas, gols, Notas e o resto do histórico continuam dele.
    expect(depois).toEqual({ ...antes, ig_user_id: 'dm-novo', username: 'novo' });
    // A conta nova comenta: não cria outro Jogador, só fica com o id da conta.
    await comentar('conta-nova', 'novo', 'ENTRO TAT GOL', '2026-11-21T12:00:00Z');
    expect(await jogadores()).toEqual([{ ...antes, ig_user_id: 'conta-nova', username: 'novo' }]);
  });

  it('com o id da conta nova, já fica ligado a ela', async () => {
    await comentar('conta-velha', 'velho', 'ENTRO ONC ATA', '2026-11-10T12:00:00Z');
    const r = await trocarDeConta(banco, 'velho', 'novo', { gravar: true, igUserIdNovo: 'conta-nova' });
    expect(r.idProvisorio).toBe(false);
    expect((await jogadores())[0]!.ig_user_id).toBe('conta-nova');
  });

  it('a conta antiga fica livre para uma Inscrição nova, mas comentário de antes da troca não é relido', async () => {
    await comentar('conta-velha', 'velho', 'ENTRO ONC ATA', '2026-11-10T12:00:00Z');
    // Comentário ignorado da conta antiga que hoje seria lido como Inscrição na releitura.
    await banco.query(
      `INSERT INTO comando (ig_comment_id, ig_media_id, ig_user_id, username, texto, comentado_em, tipo) VALUES ('velho-ignorado', 'm', 'conta-velha', 'velho', 'ENTRO TAT ZAG', '2026-11-11T12:00:00Z', 'IGNORADO')`,
    );
    await trocarDeConta(banco, 'velho', 'novo', { gravar: true, agora: new Date('2026-11-20T12:00:00Z') });
    expect(await comentar('conta-velha', 'velho', 'ENTRO TAT ZAG', '2026-11-11T12:00:00Z', 'velho-ignorado')).toBe('REPETIDO');
    expect(await jogadores()).toHaveLength(1);
    await comentar('conta-velha', 'velho', 'ENTRO TAT ZAG', '2026-11-22T12:00:00Z');
    const todos = await jogadores();
    expect(todos.map((j) => [j.username, j.time_id])).toEqual([['novo', 'ONC'], ['velho', 'TAT']]);
  });

  it('para e avisa quando o @ novo já é Jogador', async () => {
    await comentar('conta-velha', 'velho', 'ENTRO ONC ATA', '2026-11-10T12:00:00Z');
    await comentar('conta-nova', 'novo', 'ENTRO TAT ZAG', '2026-11-12T12:00:00Z');
    await expect(trocarDeConta(banco, 'velho', 'novo', { gravar: true })).rejects.toThrow(/já joga.*remover-jogador/);
    expect((await jogadores()).map((j) => j.username)).toEqual(['velho', 'novo']);
  });

  it('o Apoio vai junto para o @ novo', async () => {
    await comentar('conta-velha', 'velho', 'ENTRO ONC ATA', '2026-11-10T12:00:00Z');
    await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-12-01', seed: 3 });
    await registrarApoioManual(banco, { username: 'velho', valorCentavos: 1500, agora: new Date('2026-11-15T12:00:00Z'), gravar: true });
    const r = await trocarDeConta(banco, 'velho', 'novo', { gravar: true });
    expect(r.apoios).toBe(1);
    expect((await banco.query<{ username: string }>(`SELECT username FROM apoio_avulso`)).rows).toEqual([{ username: 'novo' }]);
  });

  it('não aceita o mesmo @ nem @ desconhecido', async () => {
    await comentar('conta-velha', 'velho', 'ENTRO ONC ATA', '2026-11-10T12:00:00Z');
    await expect(trocarDeConta(banco, 'velho', 'Velho', { gravar: true })).rejects.toThrow(/igual ao antigo/);
    await expect(trocarDeConta(banco, 'ninguem', 'novo', { gravar: true })).rejects.toThrow(/Nenhum Jogador/);
  });
});
