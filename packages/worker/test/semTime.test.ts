import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { LIMITE_POR_POSICAO, moverJogador, processarComentario } from '../src/coletar.js';
import { aplicarEscolha } from '../src/temporada2.js';
import { aprovarTecnico, conferirInatividade, deixarCargo, semTime, tecnicoDoTime, voltarDoCargo } from '../src/tecnico.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
let n = 0;
const PRE = new Date('2026-11-28T12:00:00Z');
const comentar = (user: string, texto: string, em = '2026-11-28T12:00:00Z') =>
  processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: `ig-${user}`, username: user, texto, comentadoEm: new Date(em) }, { rodadaEmVotacao: null, comVinculo: new Set() });
const idDe = async (user: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador_todos WHERE username = $1`, [user])).rows[0]!.id;
const noElenco = async (user: string) => (await banco.query<{ time_id: TimeId; posicao: string; numero: number | null }>(`SELECT time_id, posicao, numero FROM jogador WHERE username = $1`, [user])).rows[0];
const escalar = async (user: string, time: TimeId, numero: number) => {
  const p = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = $1 OR visitante_id = $1 ORDER BY apito_inicial LIMIT 1`, [time])).rows[0]!;
  await banco.query(`INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes, numero) VALUES ($1, $2, 5, $3, 'ATA', 60, $4)`, [p.id, time, await idDe(user), numero]);
};
/** Enche o ATA do Tatu até o Limite por Posição. */
const encherAtaqueDoTatu = async () => {
  for (let i = 0; ; i++) {
    const r = await banco.query<{ n: string }>(`SELECT count(*) AS n FROM jogador WHERE time_id = 'TAT' AND posicao = 'ATA'`);
    if (Number(r.rows[0]!.n) >= LIMITE_POR_POSICAO.ATA) return;
    await comentar(`ata${i}`, 'ENTRO Tatu atacante');
  }
};

beforeEach(async () => {
  banco = await bancoDeTeste();
  await criarTemporada(banco, { numero: 3, primeiraRodada: '2026-11-30', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
  await comentar('bruninho', 'ENTRO Tatu atacante');
  await banco.query(`UPDATE jogador SET numero = 9 WHERE username = 'bruninho'`);
  await escalar('bruninho', 'TAT', 9);
  // Pendura as chuteiras para ser Técnico de outro Time.
  await aprovarTecnico(banco, { username: 'bruninho', time: 'ONC', agora: PRE, naJanela: true });
});
afterEach(async () => {
  await banco.fechar();
});

describe('Ex-Técnico ao deixar o cargo (ADR-0140)', () => {
  it('com vaga, volta na hora ao Time em que jogava, na mesma Posição e com o número', async () => {
    const cargo = (await tecnicoDoTime(banco, 'ONC'))!;
    await deixarCargo(banco, cargo.id, 'TIRADO', PRE);
    const v = await voltarDoCargo(banco, cargo.jogadorId, PRE);
    expect(v).toMatchObject({ voltou: true, time: 'TAT', posicao: 'ATA', numero: 9 });
    expect(await noElenco('bruninho')).toEqual({ time_id: 'TAT', posicao: 'ATA', numero: 9 });
    expect(await semTime(banco)).toEqual([]);
  });

  it('sem vaga, fica Sem Time e o mover-jogador o põe de volta num Time', async () => {
    await encherAtaqueDoTatu();
    const cargo = (await tecnicoDoTime(banco, 'ONC'))!;
    await deixarCargo(banco, cargo.id, 'TIRADO', PRE);
    expect(await voltarDoCargo(banco, cargo.jogadorId, PRE)).toMatchObject({ voltou: false, time: 'TAT' });
    expect(await noElenco('bruninho')).toBeUndefined();
    expect(await semTime(banco)).toEqual([cargo.jogadorId]);
    // O ENTRO continua parado até a Janela seguinte (ADR-0111).
    expect(await comentar('bruninho', 'ENTRO Capivara atacante')).toBe('TECNICO_FORA');

    const m = await moverJogador(banco, 'bruninho', 'CAP', 'MEI');
    expect(m).toMatchObject({ para: 'CAP', posicao: 'MEI' });
    expect(await noElenco('bruninho')).toMatchObject({ time_id: 'CAP', posicao: 'MEI' });
    expect(await semTime(banco)).toEqual([]);
  });

  it('pedido pelo site: deixa o cargo e já volta ao Time (ou avisa que ficou Sem Time)', async () => {
    const id = await idDe('bruninho');
    const r = await aplicarEscolha(banco, id, { tipo: 'SAIR_DO_CARGO', valor: null } as never, PRE, async () => new Set());
    expect(r).toMatchObject({ ok: true, mensagem: expect.stringMatching(/voltou a jogar/) });
    expect(await noElenco('bruninho')).toMatchObject({ time_id: 'TAT', posicao: 'ATA' });
  });

  it('por inatividade também volta ao Time de onde saiu', async () => {
    await banco.query(`UPDATE partida SET resultado = '{}'::jsonb WHERE mandante_id = 'ONC' OR visitante_id = 'ONC'`);
    expect(await conferirInatividade(banco, new Date('2027-06-01T12:00:00Z'))).toContain('ONC');
    expect(await noElenco('bruninho')).toMatchObject({ time_id: 'TAT', posicao: 'ATA' });
  });

  it('quem nunca jogou só perde o cargo: não vira Sem Time', async () => {
    await aprovarTecnico(banco, { username: 'seu.tonho', time: 'CAP', agora: PRE, naJanela: true });
    const cargo = (await tecnicoDoTime(banco, 'CAP'))!;
    await deixarCargo(banco, cargo.id, 'TIRADO', PRE);
    expect(await voltarDoCargo(banco, cargo.jogadorId, PRE)).toBeNull();
    expect(await semTime(banco)).toEqual([]);
  });
});
