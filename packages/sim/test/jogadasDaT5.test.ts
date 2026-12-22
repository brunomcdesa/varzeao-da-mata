import { describe, expect, it } from 'vitest';
import { FORMACOES_T5, JOGADA_DA_FORMACAO_T5, type FormacaoT4 } from '@liga/shared';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { VERSAO_SIM_T4, VERSAO_SIM_T5 } from '../src/parametros.js';
import { escalacaoT4 } from './fabricasT4.js';

const neutra = { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const;
const jogo = (seed: number, fa: FormacaoT4, fb: FormacaoT4, t5: boolean) =>
  simularPartidaT4({
    mandante: escalacaoT4('CAP', 70, fa),
    visitante: escalacaoT4('ONC', 70, fb, 'R'),
    seed,
    fase: 'LIGA',
    formacao: { mandante: fa, visitante: fb },
    postura: neutra,
    juiz: 'NORMAL',
    ...(t5 ? { regrasT5: true as const } : {}),
  });

describe('Jogadas das Formações na T5 (ADR-0203)', () => {
  it('na T4 nenhum lance tem Jogada e a versão é a da T4', () => {
    for (let s = 1; s <= 100; s++) {
      const r = jogo(s, '4-3-3', '5-3-2', false);
      expect(r.versaoSim).toBe(VERSAO_SIM_T4);
      expect(r.lances.some((l) => l.jogada)).toBe(false);
    }
  });

  it('na T5 a versão é a da T5 em qualquer Partida, mesmo fora da Liga', () => {
    expect(jogo(1, '4-4-2 (T5)', '4-4-2 (T5)', true).versaoSim).toBe(VERSAO_SIM_T5);
  });

  it.each(FORMACOES_T5.map((f) => [f, JOGADA_DA_FORMACAO_T5[f]!] as const))('%s faz a %s, e só ela', (f, jogada) => {
    const rival: FormacaoT4 = f === '4-4-2 (T5)' ? '4-3-3' : '4-4-2 (T5)';
    const minhas = Array.from({ length: 150 }, (_, i) => jogo(i + 1, f, rival, true)).flatMap((r) => r.lances.filter((l) => l.jogada?.lado === 'mandante'));
    expect(minhas.length).toBeGreaterThan(50);
    expect(new Set(minhas.map((l) => l.jogada!.tipo))).toEqual(new Set([jogada]));
  });

  it('a Cobertura e a Blitz são de quem defende: o lance é do rival', () => {
    const rs = Array.from({ length: 300 }, (_, i) => jogo(i + 1, '5-3-2', '4-2-4', true));
    const cob = rs.flatMap((r) => r.lances.filter((l) => l.jogada?.tipo === 'COBERTURA'));
    expect(cob.length).toBeGreaterThan(0);
    for (const l of cob) expect(l).toMatchObject({ ataque: 'visitante', tipo: 'DESARME', jogada: { lado: 'mandante' } });
    const blitz = rs.flatMap((r) => r.lances.filter((l) => l.jogada?.tipo === 'BLITZ'));
    expect(blitz.length).toBeGreaterThan(0);
    for (const l of blitz) expect(l).toMatchObject({ ataque: 'visitante', jogada: { lado: 'visitante' } });
  });
});
