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

describe('Jogadas das Formações na T5 (ADR-0212)', () => {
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

  // Quantas vezes cada Formação (de mandante) faz cada Jogada em 150 jogos.
  const contagem = new Map<FormacaoT4, Map<string, number>>();
  const deQuem = (f: FormacaoT4) => {
    if (!contagem.has(f)) {
      const rival: FormacaoT4 = f === '4-4-2 (T5)' ? '4-3-3' : '4-4-2 (T5)';
      const m = new Map<string, number>();
      for (let i = 1; i <= 150; i++) for (const l of jogo(i, f, rival, true).lances) if (l.jogada?.lado === 'mandante') m.set(l.jogada.tipo, (m.get(l.jogada.tipo) ?? 0) + 1);
      contagem.set(f, m);
    }
    return contagem.get(f)!;
  };

  it.each(FORMACOES_T5.map((f) => [f, JOGADA_DA_FORMACAO_T5[f]!] as const))('%s faz a %s bem mais que as outras Formações', (f, jogada) => {
    const minha = deQuem(f).get(jogada) ?? 0;
    expect(minha).toBeGreaterThan(50);
    // Duas Formações podem ter a mesma Jogada (ADR-0241).
    for (const outra of FORMACOES_T5) if (JOGADA_DA_FORMACAO_T5[outra] !== jogada) expect(minha).toBeGreaterThan(2 * (deQuem(outra).get(jogada) ?? 0));
    // E também faz Jogadas das outras Formações.
    expect(deQuem(f).size).toBeGreaterThan(3);
  });

  it('a Cobertura termina em desarme de quem defende; a Blitz dá o ataque a quem roubou', () => {
    const rs = Array.from({ length: 300 }, (_, i) => jogo(i + 1, '5-3-2', '4-2-4', true));
    const cob = rs.flatMap((r) => r.lances.filter((l) => l.jogada?.tipo === 'COBERTURA'));
    expect(cob.length).toBeGreaterThan(0);
    // Quem cobre é quem defende: o lance (de quem ataca) termina em desarme.
    for (const l of cob) expect(l.tipo).toBe('DESARME');
    for (const l of cob) expect(l.jogada!.lado).not.toBe(l.ataque);
    const blitz = rs.flatMap((r) => r.lances.filter((l) => l.jogada?.tipo === 'BLITZ'));
    expect(blitz.length).toBeGreaterThan(0);
    // A Blitz rouba a bola: quem fez fica com o ataque.
    for (const l of blitz) expect(l.jogada!.lado).toBe(l.ataque);
  });
});
