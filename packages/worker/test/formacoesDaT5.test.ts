import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { aprovarTecnico } from '../src/tecnico.js';
import { aplicarEscolha } from '../src/temporada2.js';
import { planosDaPartida } from '../src/planoDoTime.js';
import { bancoDeTeste } from './banco-de-teste.js';

// As 4 Formações do Mural de ideias (ADR-0212): o Técnico só escolhe da T5 em diante.
let banco: Banco;
const PRE = new Date('2026-12-10T12:00:00Z');

afterEach(async () => {
  await banco.fechar();
});

describe.each([[4, false], [5, true]])('Temporada %i: Formações novas valem = %s', (numero, valem) => {
  beforeEach(async () => {
    banco = await bancoDeTeste();
    await criarTemporada(banco, { numero, primeiraRodada: '2026-12-13', seed: 3, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
  });

  it('o Técnico escolhe as Formações da Temporada: as novas só da T5; 4-5-1 nunca', async () => {
    await processarComentario(banco, { igCommentId: 'c1', igMediaId: 'm', igUserId: 'ig-cap1', username: 'cap1', texto: 'ENTRO Onça atacante', comentadoEm: PRE }, { rodadaEmVotacao: null, comVinculo: new Set(), responder: async () => {} });
    const tec = await aprovarTecnico(banco, { username: 'seu.tonho', time: 'ONC', agora: PRE, naJanela: true });
    const vinc = async () => new Set([tec.jogadorId]);
    for (const f of ['4-3-3', '3-4-3', '5-4-1', '4-2-4', '4-3-2-1', '4-2-1-3', '3-4-2-1', '4-4-1-1', '4-2-2-2', '4-1-4-1']) {
      const r = await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: f as never }, PRE, vinc);
      expect(r.ok, `${f}: ${r.mensagem}`).toBe(valem || f === '4-3-3');
    }
    // O 4-3-3 (2) saiu (ADR-0240).
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '4-3-3 (2)' as never }, PRE, vinc)).ok).toBe(false);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '4-5-1' as never }, PRE, vinc)).ok).toBe(false);
    // O 4-4-2 de cada Temporada: o da T4 (dois meias) só na T4; o da T5 (dois volantes) só na T5.
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '4-4-2' as never }, PRE, vinc)).ok).toBe(!valem);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '4-4-2 (T5)' as never }, PRE, vinc)).ok).toBe(valem);
    expect((await aplicarEscolha(banco, tec.jogadorId, { tipo: 'FORMACAO', valor: '4-2-4' as never }, PRE, vinc)).ok).toBe(valem);
    const p = (await banco.query<{ id: number }>(`SELECT id FROM partida WHERE mandante_id = 'ONC' OR visitante_id = 'ONC' ORDER BY apito_inicial LIMIT 1`)).rows[0]!.id;
    expect((await planosDaPartida(banco, p)).get('ONC')?.formacao ?? '4-4-2').toBe(valem ? '4-2-4' : '4-4-2');
  });
});
