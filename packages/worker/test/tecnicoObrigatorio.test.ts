import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { aprovarTecnico, quemDecide } from '../src/tecnico.js';
import { aplicarEscolha, type Escolha } from '../src/temporada2.js';
import { planosDaPartida, tecnicoDecidiuPostura } from '../src/planoDoTime.js';
import { bancoDeTeste } from './banco-de-teste.js';

// Técnico obrigatório (ADR-0158): vale da T4 em diante. Na T3, o Capitão ainda decide sem Técnico.
let banco: Banco;
let n = 0;
const ctx = (comVinculo: string[] = []) => ({ rodadaEmVotacao: null, comVinculo: new Set(comVinculo), responder: async () => {} });
const comentar = (user: string, texto: string, em = '2026-12-10T12:00:00Z', vinculos: string[] = []) =>
  processarComentario(banco, { igCommentId: `c${++n}`, igMediaId: 'm', igUserId: `ig-${user}`, username: user, texto, comentadoEm: new Date(em) }, ctx(vinculos));
const idDe = async (user: string) => (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador_todos WHERE username = $1`, [user])).rows[0]!.id;
const PRE = new Date('2026-12-10T12:00:00Z');
const primeiroJogo = async () => (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 1`)).rows[0]!.id;

afterEach(async () => {
  await banco.fechar();
});

describe.each([[4, true], [3, false]])('Temporada %i: Técnico obrigatório = %s (ADR-0158)', (numero, obrigatorio) => {
  beforeEach(async () => {
    banco = await bancoDeTeste();
    await criarTemporada(banco, { numero, primeiraRodada: '2026-12-13', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
  });

  it('sem Técnico, o Capitão com Vínculo decide só até a T3', async () => {
    await comentar('cap1', 'ENTRO Onça atacante');
    const cap = await idDe('cap1');
    const d = await quemDecide(banco, 'ONC', PRE, new Set([cap]));
    if (obrigatorio) expect(d).toBeNull();
    else expect(d).toMatchObject({ tipo: 'CAPITAO', jogadorId: cap });
  });

  it('o Capitão só mexe em Postura e Formação sem Técnico até a T3', async () => {
    await comentar('cap1', 'ENTRO Onça atacante');
    const cap = await idDe('cap1');
    const vinc = async () => new Set([cap]);
    const r = await aplicarEscolha(banco, cap, { tipo: 'POSTURA', valor: 'OFENSIVA' }, PRE, vinc);
    expect(r.ok).toBe(!obrigatorio);
    expect((await aplicarEscolha(banco, cap, { tipo: 'FORMACAO', valor: '2-3-1' }, PRE, vinc)).ok).toBe(!obrigatorio);
    const plano = (await planosDaPartida(banco, await primeiroJogo())).get('ONC');
    expect(plano?.postura ?? 'EQUILIBRADA').toBe(obrigatorio ? 'EQUILIBRADA' : 'OFENSIVA');
    if (obrigatorio) expect(r.mensagem).toMatch(/Só o Técnico/);
  });

  it('a Sugestão do Capitão só vale até a T3; o Técnico decide em qualquer Temporada', async () => {
    for (const u of ['cap1', 'z1']) await comentar(u, `ENTRO Onça ${u === 'z1' ? 'zagueiro' : 'atacante'}`);
    const [cap, z1] = [await idDe('cap1'), await idDe('z1')];
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const vinc = async () => new Set([cap, tec.jogadorId]);
    expect((await aplicarEscolha(banco, cap, { tipo: 'POSTURA', valor: 'OFENSIVA' }, PRE, vinc)).ok).toBe(!obrigatorio); // vira Sugestão (T3) ou é negada (T4)
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: (obrigatorio ? '4-2-3-1' : '2-3-1') as never }, PRE, vinc)).ok).toBe(true);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FIXADOS', valor: [z1] }, PRE, vinc)).ok).toBe(true);
    const plano = (await planosDaPartida(banco, await primeiroJogo())).get('ONC');
    expect(plano).toMatchObject({ formacao: obrigatorio ? '4-2-3-1' : '2-3-1', fixados: [z1], postura: obrigatorio ? 'EQUILIBRADA' : 'OFENSIVA' });
  });

  it('o bônus tático só aparece da T4 em diante, para o Técnico que decidiu a Postura', async () => {
    await comentar('cap1', 'ENTRO Onça atacante');
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const vinc = async () => new Set([tec.jogadorId]);
    const p = await primeiroJogo();
    const { mandante_id, visitante_id } = (await banco.query<{ mandante_id: TimeId; visitante_id: TimeId }>(`SELECT mandante_id, visitante_id FROM partida WHERE id = $1`, [p])).rows[0]!;
    // Técnico que ainda não decidiu a Postura: nada.
    expect(await tecnicoDecidiuPostura(banco, p, mandante_id, visitante_id)).toEqual({});
    const escolha: Escolha = { tipo: 'POSTURA', valor: 'OFENSIVA' };
    expect((await aplicarEscolha(banco, tec.jogadorId, escolha, PRE, vinc)).ok).toBe(true);
    const lado = mandante_id === 'ONC' ? 'mandante' : 'visitante';
    expect(await tecnicoDecidiuPostura(banco, p, mandante_id, visitante_id)).toEqual(obrigatorio ? { [lado]: true } : {});
  });

  it('o outro Time, sem Técnico, nunca ganha bônus', async () => {
    const p = await primeiroJogo();
    const { mandante_id, visitante_id } = (await banco.query<{ mandante_id: TimeId; visitante_id: TimeId }>(`SELECT mandante_id, visitante_id FROM partida WHERE id = $1`, [p])).rows[0]!;
    expect(await tecnicoDecidiuPostura(banco, p, mandante_id, visitante_id)).toEqual({});
  });
});
