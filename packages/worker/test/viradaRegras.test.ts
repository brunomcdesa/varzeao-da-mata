import { describe, expect, it } from 'vitest';
import { REELS_PROGRAMADOS, diasAteADecisao, dispararProgramadosAgora, dispararViradaAgora, ehUltimaDecisaoDoAno, programadosDaVez, reelsDaVirada, viradaDoId } from '@liga/shared';

describe('Virada da Temporada: regras puras (ADR-0225)', () => {
  it('Fim às 20h do dia da decisão e Abertura às 21h do dia seguinte, em Brasília', () => {
    expect(reelsDaVirada(4, '2026-12-30')).toMatchObject([
      { id: 'fim-da-temporada-4', publicarEm: '2026-12-30T23:00:00.000Z' },
      { id: 'abertura-da-temporada-5', publicarEm: '2027-01-01T00:00:00.000Z' },
    ]);
  });

  it('vale da T4 em diante e nenhum número da agenda se repete', () => {
    expect(reelsDaVirada(3, '2026-12-11')).toEqual([]);
    const refs = [...REELS_PROGRAMADOS, ...Array.from({ length: 40 }, (_, k) => reelsDaVirada(k + 4, '2027-01-25')).flat()].map((p) => p.ref);
    expect(new Set(refs).size).toBe(refs.length);
  });

  it('a decisão é a Final (2 dias depois da Liga) até a T4 e a última Rodada nos pontos corridos', () => {
    expect([4, 5, 9].map(diasAteADecisao)).toEqual([2, 0, 0]);
  });

  it('o id diz o Reels e a Temporada', () => {
    expect(viradaDoId('fim-da-temporada-12')).toEqual({ tipo: 'FIM', temporada: 12 });
    expect(viradaDoId('abertura-da-temporada-5')).toEqual({ tipo: 'ABERTURA', temporada: 5 });
    for (const id of ['abertura-t3', 'fim-da-temporada-', 'fim-da-temporada-x', 'mundial-da-mata']) expect(viradaDoId(id)).toBeNull();
  });

  it('a borda tenta toda noite, 90 e 60 min antes de cada um', () => {
    const horas = Array.from({ length: 1440 }, (_, m) => new Date(Date.UTC(2027, 0, 25, 3, m))).filter(dispararViradaAgora);
    expect(horas.map((d) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(11, 16))).toEqual(['18:30', '19:00', '19:30', '20:00']);
  });

  it('cada disparo cai na janela do seu Reels; atrasado, ainda sai até 3 h depois', () => {
    const lista = reelsDaVirada(4, '2026-12-30');
    const ids = (t: string) => programadosDaVez(new Date(t), lista).map((p) => p.id);
    expect(ids('2026-12-30T21:30:00Z')).toEqual(['fim-da-temporada-4']);
    expect(ids('2026-12-31T01:59:00Z')).toEqual(['fim-da-temporada-4']);
    expect(ids('2026-12-31T02:00:00Z')).toEqual([]);
    expect(ids('2026-12-31T22:30:00Z')).toEqual(['abertura-da-temporada-5']);
    expect(dispararProgramadosAgora(new Date('2026-12-30T21:30:00Z'))).toBe(false);
  });

  it('a Retrospectiva sai só na última decisão do ano', () => {
    expect(['2026-12-30', '2027-01-25', '2027-11-28', '2027-12-06'].map(ehUltimaDecisaoDoAno)).toEqual([true, false, false, true]);
  });
});
