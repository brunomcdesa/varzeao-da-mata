import { describe, expect, it } from 'vitest';
import { SERIE_DE_NOVIDADES, cenasDasNovidades, temporadaDasNovidades, type ReelsDeNovidades } from '../src/novidades.js';

const dados = (reels: ReelsDeNovidades) => ({ reels, estreia: '2026-12-13', publicadoEm: '2026-12-13T13:00:00Z', partidas: [], clipes: {} });

describe('Novidades da T4: Técnico obrigatório (ADR-0158)', () => {
  it('abre a série da T4, antes do Uniforme e da Loja', () => {
    expect(SERIE_DE_NOVIDADES[4]).toEqual(['T4_TECNICO', 'T4_UNIFORME', 'T4_LOJA', 'T4_LOJA2', 'T4_TREINO']);
    expect(temporadaDasNovidades('T4_TECNICO')).toBe(4);
  });
  it('explica quem decide, o padrão sem Técnico e o ciclo do Bônus tático', () => {
    const cenas = cenasDasNovidades(dados('T4_TECNICO'));
    const fala = cenas.map((c) => c.fala).join(' ');
    expect(fala).toContain('quem decide pelo time é o técnico');
    expect(fala).toContain('Time sem técnico joga no padrão');
    expect(fala).toContain('A ofensiva vence a equilibrada, a equilibrada vence a defensiva, e a defensiva vence a ofensiva');
    expect(fala).toContain('só vale se o técnico escolher a postura até o corte');
  });
  it('chama o Uniforme ao meio-dia', () => {
    expect(cenasDasNovidades(dados('T4_TECNICO')).at(-1)!.fala).toContain('ao meio-dia, tem mais: o uniforme do time!');
  });
});
