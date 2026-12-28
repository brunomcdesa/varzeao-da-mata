import { describe, expect, it } from 'vitest';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { escalacaoT4 } from './fabricasT4.js';

const jogo = (seed: number, t5: boolean) =>
  simularPartidaT4({
    mandante: escalacaoT4('CAP', 70, '4-3-3'),
    visitante: escalacaoT4('ONC', 70, '4-3-3', 'R'),
    seed,
    fase: 'LIGA',
    formacao: { mandante: '4-3-3', visitante: '4-3-3' },
    postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' },
    juiz: 'NORMAL',
    ...(t5 ? { regrasT5: true as const, t5: true as const } : {}),
  });

describe('Rebote no onze (ADR-0225)', () => {
  const jogos = Array.from({ length: 600 }, (_, i) => jogo(i + 1, true));
  const rebotes = jogos.flatMap((r) => r.lances.flatMap((l, i) => (l.rebote ? [{ l, antes: r.lances[i - 1]! }] : [])));

  it('sai mais de um por jogo, em média, com todos os finais', () => {
    expect(rebotes.length / jogos.length).toBeGreaterThan(1);
    expect(rebotes.length / jogos.length).toBeLessThan(2);
    expect(new Set(rebotes.map((x) => x.l.tipo))).toEqual(new Set(['GOL', 'DEFESA', 'FORA', 'DESARME']));
  });

  it('vem logo depois de uma defesa com a bola rolando, do mesmo ataque, e um não gera outro', () => {
    for (const { l, antes } of rebotes) {
      expect(antes.tipo).toBe('DEFESA');
      expect(antes.ataque).toBe(l.ataque);
      expect(antes.bolaParada).toBeUndefined();
      expect(antes.rebote).toBeUndefined();
      expect(l.criador).toEqual(antes.finalizador);
      expect(l.finalizador!.lado).toBe(l.ataque);
      expect(l.minuto).toBe(antes.minuto);
    }
  });

  it('gol de rebote conta no placar e não tem assistência', () => {
    for (const r of jogos) {
      const gols = r.lances.filter((l) => l.tipo === 'GOL');
      expect(gols.length).toBe(r.desempenhos.reduce((s, d) => s + d.gols, 0));
      const semAssistencia = gols.filter((l) => l.rebote).length;
      expect(r.desempenhos.reduce((s, d) => s + d.assistencias, 0)).toBeLessThanOrEqual(gols.length - semAssistencia);
    }
  });

  it('na T4 continua sem Rebote', () => {
    for (let s = 1; s <= 200; s++) expect(jogo(s, false).lances.some((l) => l.rebote)).toBe(false);
  });
});
