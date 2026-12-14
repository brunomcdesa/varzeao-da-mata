import { describe, expect, it } from 'vitest';
import { REELS_PROGRAMADOS } from '@liga/shared';
import { HORA_DAS_NOVIDADES, ID_DAS_NOVIDADES, NARRADOR_DAS_NOVIDADES, REELS_DE_NOVIDADES, SERIE_DE_NOVIDADES, cenasDasNovidades } from '../src/novidades.js';

const dados = { reels: 'T4_APOIE' as const, estreia: '2026-12-13', publicadoEm: '2026-12-14T15:00:00Z', partidas: [], clipes: {} };

describe('Reels Apoie a Liga (ADR-0167, ADR-0168)', () => {
  it('fora da série, ao meio-dia de segunda 14/12, com o Seu Dito', () => {
    expect(REELS_DE_NOVIDADES).toContain('T4_APOIE');
    expect(SERIE_DE_NOVIDADES[4]).not.toContain('T4_APOIE');
    expect(ID_DAS_NOVIDADES.T4_APOIE).toBe('novidades-t4-apoie');
    expect(NARRADOR_DAS_NOVIDADES.T4_APOIE).toBe('DITO');
    expect(HORA_DAS_NOVIDADES.T4_APOIE).toBe(12);
    expect(REELS_PROGRAMADOS.find((p) => p.id === 'novidades-t4-apoie')?.publicarEm).toBe('2026-12-14T15:00:00Z');
  });

  it('diz o porquê, o que ganha, como apoiar e a regra de ouro', () => {
    const cenas = cenasDasNovidades(dados);
    const texto = cenas.map((c) => c.fala).join(' ').toLowerCase();
    for (const t of ['de graça', 'pix', 'selo de apoiador', 'créditos', 'trinta reais', 'faixa da mata', 'página apoie', 'só visual', 'não compra ovr']) expect(texto).toContain(t);
    expect(cenas.map((c) => c.id)).toEqual(['abertura', 'porque', 'ganha', 'como', 'regra', 'chamada']);
  });
});
