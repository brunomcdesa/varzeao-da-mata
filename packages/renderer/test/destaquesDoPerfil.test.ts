import { describe, expect, it } from 'vitest';
import { POSICOES_T4, ehClassico } from '@liga/shared';
import { DESTAQUES, POSICOES_NO_DESTAQUE, SERIES_NO_DESTAQUE, classicosDaSerie, pastaDoDestaque } from '../src/destaquesDoPerfil.js';

describe('Destaques do perfil (ADR-0109)', () => {
  it('seis destaques, na ordem do perfil, e nenhum Story repetido', () => {
    expect(DESTAQUES.map((d) => d.nome)).toEqual(['Como entrar', 'Como funciona', 'Site e App', 'Times', 'Perfis dos Times', 'Campeões']);
    const stories = DESTAQUES.flatMap((d) => d.stories);
    expect(new Set(stories).size).toBe(stories.length);
  });

  it('as 7 Posições da T4, na ordem do campo', () => {
    expect(POSICOES_NO_DESTAQUE.map((p) => p.posicao)).toEqual([...POSICOES_T4]);
  });

  it('duas Séries de 10, sem Time repetido', () => {
    expect(SERIES_NO_DESTAQUE.A).toHaveLength(10);
    expect(SERIES_NO_DESTAQUE.B).toHaveLength(10);
    expect(new Set([...SERIES_NO_DESTAQUE.A, ...SERIES_NO_DESTAQUE.B]).size).toBe(20);
  });

  it('os Clássicos de cada Série são entre Times dela e têm nome', () => {
    for (const s of ['A', 'B'] as const) {
      const cs = classicosDaSerie(s);
      expect(cs.length).toBeGreaterThan(0);
      for (const c of cs) {
        expect(ehClassico(c.a, c.b)).toBe(true);
        expect(SERIES_NO_DESTAQUE[s]).toEqual(expect.arrayContaining([c.a, c.b]));
        expect(c.nome).toMatch(/^Clássico d/);
      }
    }
  });

  it('nome da pasta sem acento nem espaço', () => {
    expect(pastaDoDestaque('Perfis dos Times')).toBe('perfis-dos-times');
    expect(pastaDoDestaque('Campeões')).toBe('campeoes');
  });
});

describe('Campeões no destaque', () => {
  it('uma Temporada por Story, com Copa e Supercopa', async () => {
    const { CAMPEOES } = await import('../src/destaquesDoPerfil.js');
    expect(CAMPEOES.map((c) => c.temporada)).toEqual([1, 2, 3, 4]);
    expect(CAMPEOES[2]).toMatchObject({ time: 'BOT', serieB: 'TUC', copa: 'JAC' });
    expect(CAMPEOES[3]).toEqual({ temporada: 4, supercopa: 'JAC' });
  });
});
