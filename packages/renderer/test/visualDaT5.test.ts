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
