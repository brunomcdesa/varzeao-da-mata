import { ESTADIOS, TIMES_DA_EXPANSAO, TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LUGAR_DA_MARCA, marcaDoEstadio } from '../src/visao3d/marcaDoEstadio.js';

const TIMES = [...TIMES_FUNDADORES, ...TIMES_NOVOS, ...TIMES_DA_EXPANSAO];

describe('Estádios dos Times (ADR-0231)', () => {
  it('os 20 Times da T5 têm Estádio, com nome só dele e que cabe na placa', () => {
    expect(Object.keys(ESTADIOS).sort()).toEqual([...TIMES].sort());
    const nomes = Object.values(ESTADIOS).map((e) => e!.nome);
    expect(new Set(nomes).size).toBe(20);
    for (const n of nomes) expect(n.length, n).toBeLessThanOrEqual(20);
  });
  it.each(TIMES)('a Marca 3D de %s cabe no vão da torcida e no orçamento do celular', (time) => {
    const g = (marcaDoEstadio(time)!.children[0] as THREE.Mesh).geometry;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(Math.max(-min.x, max.x)).toBeLessThan(LUGAR_DA_MARCA.livre);
    expect(max.y).toBeLessThan(6.5);
    expect(g.index!.count / 3).toBeLessThan(40_000);
    expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
  });
  it('Time guardado ainda não tem Marca', () => expect(marcaDoEstadio('QUA')).toBeNull());
});
