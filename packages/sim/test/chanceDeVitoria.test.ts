import { describe, expect, it } from 'vitest';
import { arredondarChance, chanceDeVitoria } from '../src/index.js';
import { escalacao } from './fabricas.js';

describe('Chance de vitória (ADR-0142)', () => {
  it('soma 100, é sempre a mesma para a mesma entrada e favorece o Time mais forte', () => {
    const e = { mandante: escalacao('CAP', 75), visitante: escalacao('ONC', 55), fase: 'LIGA' as const };
    const c = chanceDeVitoria(e, 400);
    expect(c.mandante + c.empate + c.visitante).toBe(100);
    expect(chanceDeVitoria(e, 400)).toEqual(c);
    expect(c.mandante).toBeGreaterThan(c.visitante);
  });

  it('times iguais ficam perto de iguais', () => {
    const c = chanceDeVitoria({ mandante: escalacao('CAP', 62), visitante: escalacao('ONC', 62), fase: 'LIGA' }, 1000);
    expect(Math.abs(c.mandante - c.visitante)).toBeLessThan(10);
  });

  it('arredonda para somar 100 e não mostra 0 quando aconteceu', () => {
    expect(arredondarChance({ mandante: 1, empate: 0, visitante: 1999 }, 2000)).toEqual({ mandante: 1, empate: 0, visitante: 99 });
    expect(arredondarChance({ mandante: 667, empate: 667, visitante: 666 }, 2000)).toEqual({ mandante: 34, empate: 33, visitante: 33 });
  });
});
