import { describe, expect, it } from 'vitest';
import { ITEM_POR_CODIGO, PRECO_DO_ITEM, aVendaNaFase, aVendaNoMes, ehJogoDeNatal } from '@liga/shared';

describe('Natal (ADR-0177)', () => {
  it('a Arquibancada é natalina de 18 a 25/12, no horário de Brasília', () => {
    expect(ehJogoDeNatal('2026-12-18T02:59:59Z')).toBe(false);
    expect(ehJogoDeNatal('2026-12-18T03:00:00Z')).toBe(true);
    expect(ehJogoDeNatal(new Date('2026-12-25T21:00:00Z'))).toBe(true);
    expect(ehJogoDeNatal('2026-12-26T02:59:59Z')).toBe(true);
    expect(ehJogoDeNatal('2026-12-26T03:00:00Z')).toBe(false);
    expect(ehJogoDeNatal('2026-11-20T15:00:00Z')).toBe(false);
    expect(ehJogoDeNatal('2027-12-20T15:00:00Z')).toBe(true);
    expect(ehJogoDeNatal('')).toBe(false);
  });
  it('não muda Partidas de antes da estreia', () => {
    expect(ehJogoDeNatal('2025-12-20T15:00:00Z')).toBe(false);
  });
  it('"Abrir presente" custa 100 Moedas e só é vendida em dezembro, desde a abertura da T4', () => {
    const item = ITEM_POR_CODIGO.get('COMEMORACAO_PRESENTE')!;
    expect(PRECO_DO_ITEM[item.raridade]).toBe(100);
    expect(aVendaNaFase(item, 2)).toBe(false);
    expect(aVendaNaFase(item, 3)).toBe(true);
    expect(aVendaNoMes(item, new Date('2026-12-31T23:00:00Z'))).toBe(true);
    expect(aVendaNoMes(item, new Date('2027-01-01T04:00:00Z'))).toBe(false);
  });
});
