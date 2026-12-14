import { describe, expect, it } from 'vitest';
import { HORA_DAS_NOVIDADES, ID_DAS_NOVIDADES, NARRADOR_DAS_NOVIDADES, REELS_DE_NOVIDADES, SERIE_DE_NOVIDADES, cenasDasNovidades } from '../src/novidades.js';

const dados = {
  reels: 'T4_EXPANSAO' as const,
  estreia: '2026-12-14',
  publicadoEm: '2026-12-13T13:00:00Z',
  partidas: [],
  clipes: {},
};

describe('Reels de expansão da T4', () => {
  it('fica fora da série principal, às 13h e com a identidade própria', () => {
    expect(REELS_DE_NOVIDADES).toContain('T4_EXPANSAO');
    expect(SERIE_DE_NOVIDADES[4]).not.toContain('T4_EXPANSAO');
    expect(ID_DAS_NOVIDADES.T4_EXPANSAO).toBe('novidades-t4-expansao');
    expect(NARRADOR_DAS_NOVIDADES.T4_EXPANSAO).toBe('BETO');
    expect(HORA_DAS_NOVIDADES.T4_EXPANSAO).toBe(13);
  });

  it('explica os novos Times, o acesso e a volta das duas quedas', () => {
    const texto = cenasDasNovidades(dados).map((c) => c.fala).join(' ').toLowerCase();
    expect(texto).toContain('gato preto');
    expect(texto).toContain('rato');
    expect(texto).toContain('escorpião');
    expect(texto).toContain('aranha');
    expect(texto).toContain('capivara');
    expect(texto).toContain('tucano');
    expect(texto).toContain('ninguém caiu');
    expect(texto).toContain('dez times');
    expect(texto).toContain('duas vagas de acesso e duas de rebaixamento');
  });
});
