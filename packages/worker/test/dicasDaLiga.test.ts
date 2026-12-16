import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Banco } from '../src/banco.js';
import { processarComentario, type Comentario } from '../src/coletar.js';
import { avisarDicasNovas, urlDasDicas } from '../src/dicasDaLiga.js';
import { bancoDeTeste } from './banco-de-teste.js';

/** Aviso "Dicas novas" (ADR-0192). */
let banco: Banco;
const comentario = (username: string): Comentario => ({
  igCommentId: `c-${username}`,
  igMediaId: 'reels-1',
  igUserId: `u-${username}`,
  username,
  texto: 'ENTRO ONCA ATA',
  comentadoEm: new Date(Date.UTC(2026, 10, 6, 12, 0, 0)),
});
const id = async (u: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE username = $1`, [u])).rows[0]!.id;
const avisos = async () => (await banco.query<{ jogador_id: string; url: string }>(`SELECT jogador_id::text, url FROM aviso_pessoal WHERE tipo = 'DICAS' ORDER BY jogador_id`)).rows;

beforeEach(async () => {
  banco = await bancoDeTeste();
  for (const u of ['bruninho', 'fulano']) expect(await processarComentario(banco, comentario(u), { rodadaEmVotacao: null })).toBe('INSCRITO');
  await banco.query(`INSERT INTO aviso_aparelho (endpoint, p256dh, auth, times, jogador_id) VALUES ('https://push.exemplo.com/a', 'B', 'A', '{}', $1)`, [await id('bruninho')]);
});
afterEach(async () => {
  await banco.fechar();
});

describe('Aviso de Dicas novas (ADR-0192)', () => {
  it('na T4 não sai nada (a caixinha chega com a Conta, na T5)', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (4, '2026-12-15', 'EM_ANDAMENTO')`);
    expect(await avisarDicasNovas(banco)).toBe(0);
  });

  it('na Pré-temporada da T5, só quem tem aparelho ligado recebe, uma vez por Temporada', async () => {
    await banco.query(`INSERT INTO temporada (numero, inicio, status) VALUES (5, '2027-01-01', 'PRE_TEMPORADA')`);
    expect(await avisarDicasNovas(banco)).toBe(1);
    expect(await avisarDicasNovas(banco)).toBe(0);
    expect(await avisos()).toEqual([{ jogador_id: await id('bruninho'), url: urlDasDicas(5) }]);
  });
});
