import { describe, expect, it } from 'vitest';
import { layoutDasVagas, type VagasDoTime } from '../src/storiesDoDia.js';

const times = (n: number, lat: number): VagasDoTime[] =>
  Array.from({ length: n }, () => ({ time: 'ONC', livres: { GOL: 0, ZAG: 1, MEI: 1, ATA: 0, LAT: lat, VOL: 0, PON: 0 } }));

describe('Vagas no Stories (ADR-0126)', () => {
  it('na T4 mostra as 7 Posições', () => {
    expect(layoutDasVagas(times(8, 2)).posicoes).toHaveLength(7);
    expect(layoutDasVagas(times(8, 0)).posicoes).toHaveLength(4);
  });

  it('com 10 Times por Série, as linhas cabem acima do rodapé', () => {
    expect(10 * layoutDasVagas(times(10, 2)).passo).toBeLessThanOrEqual(8 * layoutDasVagas(times(8, 2)).passo);
  });
});
