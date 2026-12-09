import { describe, expect, it } from 'vitest';
import { REELS_DE_NOVIDADES, SERIE_DE_NOVIDADES, cenasDasNovidades } from '../src/novidades.js';

const dados = { reels: 'T4_TREINO' as const, estreia: '2026-12-13', publicadoEm: '2026-12-12T15:00:00Z', partidas: [], clipes: {} };

describe('Reels do Treino jogável (ADR-0158)', () => {
  it('fica fora da série da T4 e é gravável', () => {
    expect(SERIE_DE_NOVIDADES[4]).not.toContain('T4_TREINO');
    expect(REELS_DE_NOVIDADES).toContain('T4_TREINO');
  });
  it('não chama outro Reels e termina no convite', () => {
    const cenas = cenasDasNovidades(dados);
    expect(cenas[0]!.fala).toContain('temporada quatro');
    expect(cenas.at(-1)!.fala).not.toContain('tem mais');
    expect(cenas.at(-1)!.visual).toEqual({ cartela: 'CHAMADA' });
  });
  it('os valores falados batem com as regras', () => {
    const tudo = cenasDasNovidades(dados).map((c) => c.fala).join(' ');
    for (const frase of ['seis toques', 'treino vale por dia', 'meia-noite', 'sete dias seguidos', 'ouro']) expect(tudo).toContain(frase);
  });
});
