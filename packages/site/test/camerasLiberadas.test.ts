import type { LigaPublica } from '@liga/shared';
import { describe, expect, it } from 'vitest';
import { camerasLiberadas } from '../src/visaoDoReplay.js';

const liga = (numero: number, jogos: [rodada: number, apito: string][]) =>
  ({ temporada: { numero, status: 'EM_ANDAMENTO' }, calendario: jogos.map(([rodada, apito]) => ({ rodada, apito })) }) as unknown as LigaPublica;
const as = (iso: string) => Date.parse(iso);

describe('Estreia das escolhas de câmera com o Mundial da Mata (ADR-0219)', () => {
  const mundial: [number, string][] = [[93, '2026-12-31T20:00:00Z'], [93, '2026-12-31T21:00:00Z'], [92, '2027-01-01T20:00:00Z'], [1, '2027-01-06T12:00:00Z']];

  it('só aparecem a partir do apito do primeiro jogo do Mundial', () => {
    expect(camerasLiberadas(null)).toBe(false);
    expect(camerasLiberadas(liga(4, [[6, '2026-12-25T12:00:00Z']]), as('2026-12-26T00:00:00Z'))).toBe(false);
    expect(camerasLiberadas(liga(5, mundial), as('2026-12-31T19:59:00Z'))).toBe(false);
    expect(camerasLiberadas(liga(5, mundial), as('2026-12-31T20:00:00Z'))).toBe(true);
    expect(camerasLiberadas(liga(5, mundial), as('2027-01-20T12:00:00Z'))).toBe(true);
    expect(camerasLiberadas(liga(6, [[1, '2027-02-10T12:00:00Z']]), as('2027-02-01T12:00:00Z'))).toBe(true);
  });
});
