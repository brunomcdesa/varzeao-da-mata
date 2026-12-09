import { describe, expect, it } from 'vitest';
import { cenasDasNovidades } from '../src/novidades.js';

const dados = { reels: 'T4_LOJA' as const, estreia: '2026-12-13', publicadoEm: '2026-12-12T15:00:00Z', partidas: [], clipes: {} };

describe('Boneco feminino nas Novidades da T4 (ADR-0156)', () => {
  it('o Reels da Loja nova tem a cena do Boneco feminino antes do que vem na Rodada 4, dizendo que é grátis', () => {
    const cenas = cenasDasNovidades(dados);
    const ids = cenas.map((c) => c.id);
    expect(ids.indexOf('boneco')).toBeGreaterThan(ids.indexOf('goleiro'));
    expect(ids.indexOf('boneco')).toBeLessThan(ids.indexOf('em-breve'));
    const cena = cenas.find((c) => c.id === 'boneco')!;
    expect(cena.visual).toEqual({ cartela: 'BONECO_T4' });
    expect(cena.fala).toMatch(/de graça/i);
    expect(cena.fala).toMatch(/rabo de cavalo, longo solto e tranças longas/);
    expect(cena.fala).not.toMatch(/coque/i);
  });
});
