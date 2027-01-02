import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { aprovarTecnico } from '../src/tecnico.js';
import { aplicarEscolha } from '../src/temporada2.js';
import { planosDaPartida, planosPublicosDasPartidas } from '../src/planoDoTime.js';
import { bancoDeTeste } from './banco-de-teste.js';

// Pressão do Time sem a bola (ADR-0208): só o Técnico, só a partir da T5, sem escolha vale Normal.
let banco: Banco;
const ctx = { rodadaEmVotacao: null, comVinculo: new Set<string>(), responder: async () => {} };
const PRE = new Date('2026-12-10T12:00:00Z');
const primeiroJogo = async () => (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 1`)).rows[0]!.id;

afterEach(async () => {
  await banco.fechar();
});

describe.each([[5, true], [4, false]])('Temporada %i: Pressão liberada = %s', (numero, liberada) => {
  beforeEach(async () => {
    banco = await bancoDeTeste();
    await criarTemporada(banco, { numero, primeiraRodada: '2026-12-13', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
  });

  it('o Técnico escolhe; o Capitão e valores errados são recusados; sem escolha vale Normal', async () => {
    await processarComentario(banco, { igCommentId: 'c1', igMediaId: 'm', igUserId: 'ig-cap1', username: 'cap1', texto: 'ENTRO Onça atacante', comentadoEm: PRE }, ctx);
    const cap = (await banco.query<{ id: string }>(`SELECT id::text AS id FROM jogador_todos WHERE username = 'cap1'`)).rows[0]!.id;
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const vinc = async () => new Set([cap, tec.jogadorId]);
    const jogo = await primeiroJogo();
    expect((await planosDaPartida(banco, jogo)).get('ONC')?.pressao ?? 'NORMAL').toBe('NORMAL');

    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'PRESSAO', valor: 'ALTA' }, PRE, vinc)).ok).toBe(liberada);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'PRESSAO', valor: 'LOUCA' }, PRE, vinc)).ok).toBe(false);
    expect((await aplicarEscolha(banco, cap, { tipo: 'PRESSAO', valor: 'ALTA' }, PRE, vinc)).ok).toBe(false);
    expect((await planosDaPartida(banco, jogo)).get('ONC')?.pressao ?? 'NORMAL').toBe(liberada ? 'ALTA' : 'NORMAL');

    // Pública na Escalação só onde a simulação usa (ADR-0240): Liga da T5 em diante.
    const p = (await banco.query<{ mandante: TimeId; visitante: TimeId }>(`SELECT mandante_id AS mandante, visitante_id AS visitante FROM partida WHERE id = $1`, [jogo])).rows[0]!;
    const publicos = async (fase: string, amistoso = false) => (await planosPublicosDasPartidas(banco, [{ id: jogo, ...p, temporada: numero, fase, amistoso }])).get(jogo)!;
    const [lado, rival] = p.mandante === 'ONC' ? (['mandante', 'visitante'] as const) : (['visitante', 'mandante'] as const);
    const naLiga = await publicos('LIGA');
    expect(naLiga[lado].pressao).toBe(liberada ? 'ALTA' : undefined);
    expect(naLiga[rival].pressao).toBe(liberada ? 'NORMAL' : undefined);
    expect((await publicos('MATA_MATA'))[lado]).not.toHaveProperty('pressao');
    expect((await publicos('LIGA', true))[lado]).not.toHaveProperty('pressao');
  });
});
