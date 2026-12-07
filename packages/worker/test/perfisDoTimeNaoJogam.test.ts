import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Banco } from '../src/banco.js';
import { processarComentario, type Comentario } from '../src/coletar.js';
import { afastarPerfisDoTime, definirPerfilDoTime, jaFoiPerfilDoTime } from '../src/perfilDoTime.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let n = 0;
const comentario = (igUserId: string, username: string, texto: string): Comentario => ({
  igCommentId: `c${++n}`,
  igMediaId: 'reels-1',
  igUserId,
  username,
  texto,
  comentadoEm: new Date(Date.UTC(2026, 10, 6, 12, 0, n)),
});
const semVotacao = { rodadaEmVotacao: null };
const jogadores = async () => (await banco.query<{ username: string; banido: boolean }>(`SELECT username, banido FROM jogador_todos ORDER BY id`)).rows;

beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

describe('Perfil do Time não joga (ADR-0145)', () => {
  it('Perfil do Time que comenta ENTRO não vira Jogador', async () => {
    await definirPerfilDoTime(banco, 'TAT', 'tartarug4_fc', { gravar: true });
    expect(await processarComentario(banco, comentario('t1', 'tartarug4_fc', 'ENTRO TAMANDUA GOL'), semVotacao)).toBe('PERFIL_DO_TIME');
    expect(await jogadores()).toEqual([]);
  });

  it('o perfil antigo continua sendo Perfil do Time depois da troca', async () => {
    await definirPerfilDoTime(banco, 'TUC', 'tucano_antigo', { gravar: true });
    await definirPerfilDoTime(banco, 'TUC', 'tucano_novo', { gravar: true, trocar: true });
    expect(await jaFoiPerfilDoTime(banco, '@Tucano_Antigo')).toBe(true);
    expect(await processarComentario(banco, comentario('t2', 'tucano_antigo', 'ENTRO TUCANO ATA'), semVotacao)).toBe('PERFIL_DO_TIME');
  });

  it('quem não é Perfil do Time entra normal', async () => {
    await definirPerfilDoTime(banco, 'TAT', 'tartarug4_fc', { gravar: true });
    expect(await processarComentario(banco, comentario('p1', 'torcedor_da_tartaruga', 'ENTRO TAMANDUA GOL'), semVotacao)).toBe('INSCRITO');
  });

  it('afastar: nunca escalado é apagado; já escalado fica banido (o histórico não muda)', async () => {
    expect(await processarComentario(banco, comentario('b1', 'besouro_fc_oficial', 'ENTRO TAMANDUA GOL'), semVotacao)).toBe('INSCRITO');
    expect(await processarComentario(banco, comentario('l1', 'leaoo.fc', 'ENTRO ONCA ATA'), semVotacao)).toBe('INSCRITO');
    expect(await processarComentario(banco, comentario('p1', 'torcedor', 'ENTRO ONCA MEI'), semVotacao)).toBe('INSCRITO');
    // O Besouro já foi escalado numa Partida.
    const temporada = (await banco.query<{ id: number }>(`INSERT INTO temporada (numero, inicio, status) VALUES (1, '2026-11-06', 'EM_ANDAMENTO') RETURNING id`)).rows[0]!.id;
    const rodada = (await banco.query<{ id: number }>(`INSERT INTO rodada (temporada_id, numero, fase, data) VALUES ($1, 1, 'LIGA', '2026-11-10') RETURNING id`, [temporada])).rows[0]!.id;
    const partida = (await banco.query<{ id: number }>(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial) VALUES ($1, 'TAM', 'PRE', '2026-11-10T15:00:00Z') RETURNING id`, [rodada])).rows[0]!.id;
    await banco.query(`INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes) SELECT $1, 'TAM', 1, id, 'GOL', ovr FROM jogador WHERE username = 'besouro_fc_oficial'`, [partida]);
    await definirPerfilDoTime(banco, 'BES', 'besouro_fc_oficial', { gravar: true });
    await definirPerfilDoTime(banco, 'LEA', 'leaoo.fc', { gravar: true });

    const sim = await afastarPerfisDoTime(banco, { gravar: false });
    expect(sim.map((a) => [a.username, a.acao])).toEqual([['besouro_fc_oficial', 'BANIDO'], ['leaoo.fc', 'REMOVIDO']]);
    expect((await jogadores()).length).toBe(3);

    await afastarPerfisDoTime(banco, { gravar: true });
    expect(await jogadores()).toEqual([{ username: 'besouro_fc_oficial', banido: true }, { username: 'torcedor', banido: false }]);
    expect((await banco.query(`SELECT 1 FROM escalacao WHERE partida_id = $1`, [partida])).rows.length).toBe(1);
    expect(await afastarPerfisDoTime(banco, { gravar: true })).toEqual([]);
  });
});
