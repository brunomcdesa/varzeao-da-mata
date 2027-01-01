import { describe, expect, it } from 'vitest';
import { titulosDoTime } from '../src/temporada.js';

const t = (numero: number, x: object) => ({ numero, campeao: null, ...x }) as never;

describe('titulosDoTime', () => {
  it('junta Liga, Série B, Copa e Supercopa do Time, nessa ordem', () => {
    const temporadas = [t(4, { supercopa: { campeao: 'JAC' } }), t(3, { campeao: 'ONC', serieB: { campeao: 'TAT' }, copa: { campeao: 'JAC' } })];
    expect(titulosDoTime(temporadas, 'JAC' as never)).toEqual([
      { competicao: 'COPA', temporadas: [3] },
      { competicao: 'SUPERCOPA', temporadas: [4] },
    ]);
    expect(titulosDoTime(temporadas, 'TAT' as never)).toEqual([{ competicao: 'SERIE_B', temporadas: [3] }]);
    expect(titulosDoTime(temporadas, 'ARA' as never)).toEqual([]);
  });
  it('o Mundial vem primeiro', () => {
    const ts = [t(5, { campeao: 'JAC', mundial: { campeao: 'JAC' } })];
    expect(titulosDoTime(ts, 'JAC' as never).map((x) => x.competicao)).toEqual(['MUNDIAL', 'LIGA']);
  });
});
