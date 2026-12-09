import { beforeAll, describe, expect, it, vi } from 'vitest';
import { habilidadesDoPerfilT4 } from '@liga/shared';
import { POSICOES_EM_ORDEM, pluralDaPosicao, posicoesDaTemporada } from '../src/ui.js';

// A página lê o <meta> do documento ao carregar: um documento mínimo basta para o teste.
let barrasDeHabilidade: typeof import('../src/paginas/jogadores.js').barrasDeHabilidade;
let habilidadesDaPosicao: typeof import('../src/paginas/jogadores.js').habilidadesDaPosicao;
beforeAll(async () => {
  vi.stubGlobal('document', { querySelector: () => null, documentElement: { dataset: {} } });
  ({ barrasDeHabilidade, habilidadesDaPosicao } = await import('../src/paginas/jogadores.js'));
});

describe('Posições do onze no site (T4, ADR-0148)', () => {
  it('a lista de Posições é de 4 até a T3 e de 7 com 11 em campo', () => {
    expect(posicoesDaTemporada(false)).toEqual(POSICOES_EM_ORDEM);
    expect(posicoesDaTemporada(true)).toEqual(['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA']);
  });

  it('o plural do lateral é laterais', () => {
    expect(pluralDaPosicao('LAT')).toBe('Laterais');
    expect(pluralDaPosicao('PON')).toBe('Pontas');
  });

  it('lateral, volante e ponta mostram Habilidades da Posição, com Cruzamento, Velocidade e Marcação', () => {
    for (const p of ['LAT', 'VOL', 'PON'] as const) {
      const h = habilidadesDoPerfilT4(p, 60);
      const ids = habilidadesDaPosicao(p, h);
      expect(ids.length).toBeGreaterThan(2);
      const html = barrasDeHabilidade(p, h as never).toString();
      for (const id of ids) expect(html).toContain(`>${id}<`);
    }
    expect(habilidadesDaPosicao('LAT', habilidadesDoPerfilT4('LAT', 60))).toContain('CRU');
  });

  it('quem ainda tem as 5 Habilidades de antes (ZAG da T3) segue com os pesos antigos', () => {
    const ids = habilidadesDaPosicao('ZAG', { FIN: 40, PAS: 50, DRI: 40, DEF: 70, GOL: 10 });
    expect(ids[0]).toBe('DEF');
  });
});
