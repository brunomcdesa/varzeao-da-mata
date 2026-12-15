import { describe, expect, it } from 'vitest';
import { FASE_DO_CLASSICO, rankingDaCopa, type TimeId } from '@liga/shared';

// A tabela da T3: Série A e depois Série B (os 4 Times novos não jogaram).
const T3 = ['COR', 'PRE', 'ONC', 'BOT', 'SUC', 'JAC', 'ARA', 'LOB', 'CAP', 'SAG', 'TUC', 'BES', 'LEA', 'TAR', 'TAM', 'TAT'] as TimeId[];
const jogos = (vencedores: TimeId[]) => FASE_DO_CLASSICO.map((times) => ({ times, vencedor: times.find((t) => vencedores.includes(t)) ?? null }));

describe('Ranking da Copa (ADR-0180)', () => {
  const de = (v: TimeId[], t: TimeId) => rankingDaCopa(T3, jogos(v)).find((x) => x.time === t)!;

  it('com três Clássicos jogados: Onça e Jacaré já estão nas Quartas, a Capivara depende', () => {
    const v = ['ONC', 'CAP', 'JAC'] as TimeId[];
    expect(de(v, 'ONC')).toMatchObject({ situacao: 'VENCEU', pior: 3, destino: 'QUARTAS' });
    expect(de(v, 'JAC')).toMatchObject({ situacao: 'VENCEU', pior: 5, destino: 'QUARTAS' });
    expect(de(v, 'CAP')).toMatchObject({ situacao: 'VENCEU', melhor: 4, pior: 7, destino: 'DEPENDE' });
    expect(de(v, 'SUC')).toEqual({ time: 'SUC', situacao: 'CAIU', melhor: null, pior: null, destino: null });
  });

  it('Time novo fica no fim: quem vencer vai à Repescagem', () => {
    expect(rankingDaCopa(T3, jogos([])).slice(-4).map((x) => [x.time, x.destino])).toEqual(['GAT', 'RAT', 'ESC', 'ARN'].map((t) => [t, 'REPESCAGEM']));
  });

  it('com tudo jogado, são 6 direto às Quartas e 4 na Repescagem, sem dúvida', () => {
    const r = rankingDaCopa(T3, jogos(['ONC', 'CAP', 'JAC', 'LOB', 'PRE', 'BOT', 'SAG', 'COR', 'RAT', 'ESC'] as TimeId[])).filter((x) => x.situacao === 'VENCEU');
    expect(r.map((x) => x.time)).toEqual(['COR', 'PRE', 'ONC', 'BOT', 'JAC', 'LOB', 'CAP', 'SAG', 'RAT', 'ESC']);
    expect(r.map((x) => x.destino)).toEqual([...Array(6).fill('QUARTAS'), ...Array(4).fill('REPESCAGEM')]);
    expect(r.every((x, i) => x.melhor === i + 1 && x.pior === i + 1)).toBe(true);
  });
});
