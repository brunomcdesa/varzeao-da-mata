import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CLASSICOS, FASE_DO_CLASSICO, FASE_DO_CLASSICO_ORIGINAL, TIMES_DA_EXPANSAO, TIMES_FUNDADORES, TIMES_NOVOS, ehClassico, faseDoClassico, type TimeId } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { bancoDeTeste } from './banco-de-teste.js';

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

const par = ([a, b]: readonly [TimeId, TimeId]) => [a, b].sort().join('-');
const series = { A: [...TIMES_FUNDADORES, ...TIMES_DA_EXPANSAO.slice(0, 2)], B: [...TIMES_NOVOS, ...TIMES_DA_EXPANSAO.slice(2)] };

describe('Rodízio do Clássico (ADR-0176)', () => {
  it('os originais são Clássicos de verdade e cobrem os mesmos 20 Times da Fase do Clássico', () => {
    expect(FASE_DO_CLASSICO_ORIGINAL).toHaveLength(10);
    expect(FASE_DO_CLASSICO_ORIGINAL.every(([a, b]) => ehClassico(a, b))).toBe(true);
    expect(new Set(FASE_DO_CLASSICO_ORIGINAL.flat())).toEqual(new Set(FASE_DO_CLASSICO.flat()));
    expect(FASE_DO_CLASSICO_ORIGINAL.slice(0, 8).map(par)).toEqual(CLASSICOS.slice(0, 8).map(par));
    expect(FASE_DO_CLASSICO_ORIGINAL.map(par).some((x) => FASE_DO_CLASSICO.map(par).includes(x))).toBe(false);
  });

  it('até a T4, sempre os segundos; da T5 em diante, ímpar joga os originais e par os segundos', () => {
    expect(faseDoClassico(3)).toBe(FASE_DO_CLASSICO);
    expect(faseDoClassico(4)).toBe(FASE_DO_CLASSICO);
    expect(faseDoClassico(5)).toBe(FASE_DO_CLASSICO_ORIGINAL);
    expect(faseDoClassico(6)).toBe(FASE_DO_CLASSICO);
    expect(faseDoClassico(7)).toBe(FASE_DO_CLASSICO_ORIGINAL);
  });

  it.each([
    [4, FASE_DO_CLASSICO],
    [5, FASE_DO_CLASSICO_ORIGINAL],
  ] as const)('a Copa da T%i cria a Fase do Clássico da sua vez', async (numero, esperado) => {
    const t = await criarTemporada(banco, { numero, primeiraRodada: '2027-01-05', seed: 7, series });
    const jogos = (
      await banco.query<{ mandante_id: TimeId; visitante_id: TimeId }>(
        `SELECT p.mandante_id, p.visitante_id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.copa_etapa = 'CLASSICO' ORDER BY p.apito_inicial`,
        [t],
      )
    ).rows;
    expect(jogos.map((j) => par([j.mandante_id, j.visitante_id]))).toEqual(esperado.map(par));
  });
});
