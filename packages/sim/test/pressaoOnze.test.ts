import { describe, expect, it } from 'vitest';
import { simularPartidaT4 } from '../src/index.js';
import { escalacaoT4 } from './fabricasT4.js';

/** Pressão do Time sem a bola, no onze (ADR-0207). */
const jogo = (seed: number, pressao?: { mandante?: 'BAIXA' | 'NORMAL' | 'ALTA'; visitante?: 'BAIXA' | 'NORMAL' | 'ALTA' }) =>
  simularPartidaT4({
    mandante: escalacaoT4('CAP', 70),
    visitante: escalacaoT4('LOB', 70, '4-4-2', 'R'),
    seed,
    fase: 'LIGA',
    formacao: { mandante: '4-4-2', visitante: '4-4-2' },
    postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' },
    ...(pressao ? { pressao } : {}),
    juiz: 'NORMAL',
  });

describe('Pressão (T5)', () => {
  it('sem escolha, ou com Normal nos dois lados, o jogo é idêntico ao de antes', () => {
    for (let seed = 1; seed <= 40; seed++) {
      expect(jogo(seed, { mandante: 'NORMAL', visitante: 'NORMAL' })).toEqual(jogo(seed));
    }
  });

  it('com Pressão alta o jogo muda: mais contra-ataques sofridos pelo Time que pressiona', () => {
    let normal = 0;
    let alta = 0;
    for (let seed = 1; seed <= 300; seed++) {
      normal += jogo(seed).lances.filter((l) => l.contraAtaque && l.ataque === 'visitante').length;
      alta += jogo(seed, { mandante: 'ALTA' }).lances.filter((l) => l.contraAtaque && l.ataque === 'visitante').length;
    }
    expect(alta).toBeGreaterThan(normal * 1.15);
  });

  it('com Pressão baixa o Time sofre menos contra-ataques', () => {
    let normal = 0;
    let baixa = 0;
    for (let seed = 1; seed <= 300; seed++) {
      normal += jogo(seed).lances.filter((l) => l.contraAtaque && l.ataque === 'visitante').length;
      baixa += jogo(seed, { mandante: 'BAIXA' }).lances.filter((l) => l.contraAtaque && l.ataque === 'visitante').length;
    }
    expect(baixa).toBeLessThan(normal);
  });
});
