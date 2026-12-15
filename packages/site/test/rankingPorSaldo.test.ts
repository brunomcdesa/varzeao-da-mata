import { describe, expect, it } from 'vitest';
import { faseDoClassico, rankingDaCopaPorSaldo, rankingPorSaldoNaCopa, type ClassicoDoRanking } from '@liga/shared';

const JOGOS = faseDoClassico(5);
/** Placar por jogo, do mandante; empate = o mandante passa nos pênaltis; null = ainda não jogou. */
const dia = (placares: ([number, number] | null)[]): ClassicoDoRanking[] =>
  JOGOS.map((times, k) => {
    const g = placares[k] ?? null;
    return { times, gols: g, vencedor: g ? (g[0] >= g[1] ? times[0] : times[1]) : null };
  });

describe('Ranking da Copa por saldo (ADR-0186)', () => {
  it('vale da T5 em diante; a Copa da T4 fica como está', () => {
    expect([3, 4, 5, 6].map(rankingPorSaldoNaCopa)).toEqual([false, false, true, true]);
  });

  it('ordena por saldo e gols; vitória nos pênaltis é saldo zero', () => {
    const r = rankingDaCopaPorSaldo(dia([[1, 0], [6, 2], [0, 3], [2, 2], [4, 1], [3, 1], [2, 0], [1, 1], [5, 4], [0, 0]]));
    const v = r.filter((x) => x.situacao === 'VENCEU');
    expect(v.map((x) => [x.saldo, x.gols])).toEqual([[4, 6], [3, 4], [3, 3], [2, 3], [2, 2], [1, 5], [1, 1], [0, 2], [0, 1], [0, 0]]);
    expect(v.map((x) => x.destino)).toEqual([...Array(6).fill('QUARTAS'), ...Array(4).fill('REPESCAGEM')]);
    expect(r.filter((x) => x.situacao === 'CAIU')).toHaveLength(10);
    expect(v.some((x) => x.sorteio)).toBe(false);
  });

  it('empate em tudo vai a sorteio, sempre igual para os mesmos placares, e não favorece a ordem dos jogos', () => {
    const iguais = (g: number) => dia([[6, 0], [5, 0], [4, 0], [3, 0], [g + 2, g], [g + 2, g], [g + 2, g], [1, 1], [0, 0], [0, 0]]);
    const a = rankingDaCopaPorSaldo(iguais(0));
    expect(rankingDaCopaPorSaldo([...iguais(0)].reverse()).slice(0, 10).map((x) => x.time)).toEqual(a.slice(0, 10).map((x) => x.time));
    expect(a.slice(4, 7).every((x) => x.sorteio)).toBe(true);
    const quintos = new Set(Array.from({ length: 12 }, (_, g) => rankingDaCopaPorSaldo(iguais(g))[4]!.time));
    expect(quintos.size).toBe(3);
  });

  it('com Clássico por jogar, só dá como certo o que não muda mais', () => {
    // 5 jogados: ninguém garante, porque os 5 que faltam podem passar na frente... menos o líder.
    const r = rankingDaCopaPorSaldo(dia([[6, 0], [3, 0], [2, 0], [1, 0], [0, 0], null, null, null, null, null]));
    expect(r.slice(0, 5).map((x) => x.destino)).toEqual(['QUARTAS', 'DEPENDE', 'DEPENDE', 'DEPENDE', 'DEPENDE']);
    expect(r.filter((x) => x.situacao === 'JOGA')).toHaveLength(10);
    // Falta um: o 5º já é certo; o 6º depende; do 7º em diante, Repescagem.
    const q = rankingDaCopaPorSaldo(dia([[9, 0], [8, 0], [7, 0], [6, 0], [5, 0], [4, 0], [3, 0], [2, 0], [1, 0], null]));
    expect(q.slice(0, 9).map((x) => x.destino)).toEqual([...Array(5).fill('QUARTAS'), 'DEPENDE', ...Array(3).fill('REPESCAGEM')]);
  });

  it('o que foi dado como certo nunca muda depois', () => {
    let s = 7;
    const rng = (n: number) => (s = (s * 1103515245 + 12345) % 2147483648) % n;
    for (let k = 0; k < 300; k++) {
      const todos = Array.from({ length: 10 }, () => [rng(5), rng(5)] as [number, number]);
      const fim = new Map(rankingDaCopaPorSaldo(dia(todos)).map((x) => [x.time, x.destino]));
      for (let n = 1; n < 10; n++)
        for (const x of rankingDaCopaPorSaldo(dia(todos.map((p, i) => (i < n ? p : null))))) if (x.situacao === 'VENCEU' && x.destino !== 'DEPENDE') expect(fim.get(x.time)).toBe(x.destino);
    }
  });
});
