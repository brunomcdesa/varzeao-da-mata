import { describe, expect, it } from 'vitest';
import { REELS_PROGRAMADOS } from '@liga/shared';
import { ID_DAS_NOVIDADES, NARRADOR_DAS_NOVIDADES, REELS_DE_NOVIDADES, RoteiroNovidades, SERIE_DE_NOVIDADES } from '../src/novidades.js';

describe('Reels de ideias (ADR-0196)', () => {
  const dados = { reels: 'T4_IDEIAS' as const, estreia: '2026-12-13', publicadoEm: '2026-12-16T22:30:00Z', partidas: [], clipes: {} };
  it('é do Zé, fora da série, com cinco cenas, depois do Resumo de 16/12', () => {
    expect(REELS_DE_NOVIDADES).toContain('T4_IDEIAS');
    expect(SERIE_DE_NOVIDADES[4]).not.toContain('T4_IDEIAS');
    expect(NARRADOR_DAS_NOVIDADES.T4_IDEIAS).toBe('ZE');
    expect(new RoteiroNovidades(dados).segmentos).toHaveLength(5);
    expect(REELS_PROGRAMADOS.find((p) => p.id === ID_DAS_NOVIDADES.T4_IDEIAS)?.publicarEm).toBe('2026-12-16T22:30:00Z');
  });
});
