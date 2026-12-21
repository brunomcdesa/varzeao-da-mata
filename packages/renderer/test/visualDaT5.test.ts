import { describe, expect, it } from 'vitest';
import { VERSAO_SIM_T4, VERSAO_SIM_T5 } from '@liga/sim';
import { escolherPoseT5, gradeDaPose, passosPorSegundo, tempoDoChute } from '../src/sprites.js';
import { temVisualDaT5 } from '../src/timeline.js';

describe('visual da T5 (ADR-0203)', () => {
  it('só nas Partidas da T5 (versão ímpar a partir da 29)', () => {
    expect(temVisualDaT5({ versaoSim: VERSAO_SIM_T5 })).toBe(true);
    expect(temVisualDaT5({ versaoSim: VERSAO_SIM_T4 })).toBe(false);
    expect(temVisualDaT5({ versaoSim: 24 })).toBe(false);
    expect(temVisualDaT5({ versaoSim: 21 })).toBe(false);
  });

  it('a passada acompanha a velocidade, em degraus: trote, corrida e disparada', () => {
    expect(passosPorSegundo(10)).toBe(3);
    expect(passosPorSegundo(30)).toBe(4);
    expect(passosPorSegundo(90)).toBe(5.5);
    expect(passosPorSegundo(10)).toBeLessThan(passosPorSegundo(90));
  });

  it('o chute tem 3 tempos: perna atrás, toque e perna no alto', () => {
    expect(tempoDoChute(0.1)).toBe('LADO_CHUTE_PREPARA');
    expect(tempoDoChute(0.45)).toBe('LADO_CHUTE');
    expect(tempoDoChute(0.9)).toBe('LADO_CHUTE_SEGUE');
    const v = { x: 0.01, y: 0 };
    expect(escolherPoseT5('CHUTE', v, v, 0, 0.1).pose).toBe('LADO_CHUTE_PREPARA');
    expect(escolherPoseT5('PASSE', v, v, 0, 0.9).pose).toBe('LADO_CHUTE_SEGUE');
  });

  it('o cabeceio sobe e desce em arco', () => {
    const v = { x: 0, y: 0 };
    const pulos = [0, 0.25, 0.5, 0.75, 1].map((p) => escolherPoseT5('CABECEIO', v, { x: 0, y: 1 }, 0, p).pulo);
    expect(pulos[0]).toBe(0);
    expect(pulos[2]).toBe(5);
    expect(pulos[4]).toBe(0);
    expect(pulos[1]).toBeLessThan(pulos[2]!);
  });

  it('o boneco feminino tem os quadros novos do chute', () => {
    for (const pose of ['LADO_CHUTE_PREPARA', 'LADO_CHUTE_SEGUE'] as const) expect(gradeDaPose(pose, 'FEMININO')).not.toEqual(gradeDaPose(pose, 'MASCULINO'));
  });
});

describe('física da bola da T5 (ADR-0203)', () => {
  it('a bola sai e chega no mesmo lugar e na mesma hora', async () => {
    const { vooDaT5 } = await import('../src/timeline.js');
    for (const trecho of [{ altura: 0 }, { altura: 0.05, chute: true }, { altura: 0.55 }, { altura: 0.3, chegaNaCabeca: true as const }]) {
      expect(vooDaT5(trecho, 0)).toEqual({ andamento: 0, altura: 0 });
      expect(vooDaT5(trecho, 1).andamento).toBe(1);
      expect(vooDaT5(trecho, 1).altura).toBeCloseTo(0);
    }
  });

  it('no chute, o ponto mais alto fica no meio do caminho', async () => {
    const { vooDaT5 } = await import('../src/timeline.js');
    let maior = { altura: -1, andamento: 0 };
    for (let s = 0; s <= 1; s += 0.01) {
      const v = vooDaT5({ altura: 0.4, chute: true }, s);
      if (v.altura > maior.altura) maior = v;
    }
    expect(maior.andamento).toBeCloseTo(0.5, 1);
  });

  it('a bola alta cai, quica baixo e chega', async () => {
    const { vooDaT5, QUIQUE_EM } = await import('../src/timeline.js');
    expect(vooDaT5({ altura: 0.55 }, QUIQUE_EM).altura).toBeCloseTo(0);
    const quique = vooDaT5({ altura: 0.55 }, (1 + QUIQUE_EM) / 2).altura;
    expect(quique).toBeGreaterThan(0);
    expect(quique).toBeLessThan(0.55 * 0.2);
    // De cabeça não quica: chega no alto.
    expect(vooDaT5({ altura: 0.55, chegaNaCabeca: true }, QUIQUE_EM).altura).toBeGreaterThan(0.1);
  });

  it('o passe rasteiro sai forte e chega mais devagar', async () => {
    const { vooDaT5 } = await import('../src/timeline.js');
    const inicio = vooDaT5({ altura: 0 }, 0.1).andamento - vooDaT5({ altura: 0 }, 0).andamento;
    const fim = vooDaT5({ altura: 0 }, 1).andamento - vooDaT5({ altura: 0 }, 0.9).andamento;
    expect(inicio).toBeGreaterThan(fim * 2);
  });
});
