import { describe, expect, it } from 'vitest';
import { RoteiroAmistosos, narracaoDosAmistosos } from '../src/anuncioDosAmistosos.js';

describe('Reels dos Amistosos (ADR-0129)', () => {
  it('uma fala por cartela, dentro dela, com os valores do Amistoso', () => {
    const r = new RoteiroAmistosos();
    const falas = narracaoDosAmistosos(r);
    expect(falas).toHaveLength(r.segmentos.length);
    for (const [i, f] of falas.entries()) expect(f.inicio).toBeLessThan(r.segmentos[i]!.fim);
    const tudo = falas.map((f) => f.texto).join(' ');
    expect(tudo).toContain('pela metade');
    expect(tudo).toContain('cada gol dá 2 moedas');
    expect(tudo).toContain('não vale pontos');
    expect(tudo).not.toContain('@');
  });

  it('a cartela estica para caber a fala', () => {
    const base = new RoteiroAmistosos();
    const longa = new RoteiroAmistosos({ 2: { antes: 15 } });
    expect(longa.segmentos[2]!.fim - longa.segmentos[2]!.inicio).toBeGreaterThan(15);
    expect(longa.duracao).toBeGreaterThan(base.duracao);
  });
});
