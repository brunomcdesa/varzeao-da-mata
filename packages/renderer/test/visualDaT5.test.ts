import { describe, expect, it } from 'vitest';
import { VERSAO_SIM_T4, VERSAO_SIM_T5 } from '@liga/sim';
import { SALTO_DO_CABECEIO, VOO_DO_GOLEIRO, escolherPoseT5, gradeDaPose, passosPorSegundo, rumoDaT5, tempoDoChute } from '../src/sprites.js';
import { temVisualDaT5 } from '../src/timeline.js';

describe('visual da T5 (ADR-0212)', () => {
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

  it('o cabeceio agacha, salta alto, toca arqueado e cai agachado', () => {
    const v = { x: 0, y: 0 };
    const olhar = { x: 0.1, y: -0.1 };
    const em = (p: number) => escolherPoseT5('CABECEIO', v, olhar, 0, p);
    expect(em(0.05).pose).toBe('LADO_CABECEIO_AGACHA');
    expect(em(0.05).pulo).toBeLessThan(0);
    expect(em(0.3).pose).toBe('LADO_CABECEIO_SALTO');
    expect(em(0.52).pose).toBe('LADO_CABECEIO_TOCA');
    expect(em(0.52).pulo).toBe(SALTO_DO_CABECEIO);
    expect(em(0.95).pose).toBe('LADO_CABECEIO_AGACHA');
    // Virado para a bola.
    expect(escolherPoseT5('CABECEIO', v, { x: -0.1, y: 0 }, 0, 0.5).espelhar).toBe(true);
  });

  it('o goleiro faz base, voa em arco e cai; quem cai na falta vai direto ao chão', () => {
    const v = { x: 0.01, y: 0 };
    const gol = (p: number) => escolherPoseT5('MERGULHO', v, v, 0, p, { goleiro: true });
    expect(gol(0.1).pose).toBe('FRENTE_GOLEIRO_BASE');
    expect(gol(0.45).pose).toBe('MERGULHO');
    expect(gol(0.45).pulo).toBe(VOO_DO_GOLEIRO);
    expect(gol(0.9)).toMatchObject({ pose: 'MERGULHO', pulo: -2 });
    expect(escolherPoseT5('MERGULHO', v, v, 0, 0.1)).toMatchObject({ pose: 'MERGULHO', pulo: -2 });
  });

  it('o carrinho tem desenho próprio, depois de chegar correndo', () => {
    const v = { x: -0.01, y: 0 };
    expect(escolherPoseT5('CARRINHO', v, v, 0, 0.05).pose).toBe('LADO_DISPARA_A');
    expect(escolherPoseT5('CARRINHO', v, v, 0, 0.5)).toMatchObject({ pose: 'CARRINHO', espelhar: true });
  });

  it('a disparada tem quadros próprios de lado e sobe mais na passada', () => {
    const v = { x: 0.01, y: 0 };
    const quadros = [0, 0.5, 1, 1.5].map((passo) => escolherPoseT5('CORRENDO', v, v, passo, undefined, { velocidadeNaTela: 80 }));
    expect(quadros.map((q) => q.pose)).toEqual(['LADO_DISPARA_A', 'LADO_DISPARA_B', 'LADO_DISPARA_A', 'LADO_DISPARA_B']);
    expect(quadros[1]!.pulo).toBe(2);
    expect(escolherPoseT5('CORRENDO', v, v, 0, undefined, { velocidadeNaTela: 30 }).pose).toBe('LADO_CORRE_A');
  });

  it('quem só ajusta a posição, ou recua sem disparar, continua olhando a bola', () => {
    const paraTras = { x: 0, y: 0.01 };
    const bolaNaFrente = { x: 0, y: -0.2 };
    expect(rumoDaT5(paraTras, bolaNaFrente, 20)).toBe(bolaNaFrente);
    expect(rumoDaT5(paraTras, bolaNaFrente, 60)).toBe(bolaNaFrente);
    expect(rumoDaT5(paraTras, bolaNaFrente, 90)).toBe(paraTras);
    expect(escolherPoseT5('CORRENDO', paraTras, bolaNaFrente, 0, undefined, { velocidadeNaTela: 60 }).pose.startsWith('COSTAS')).toBe(true);
    // Indo para a bola, correndo, olha para onde vai.
    expect(rumoDaT5({ x: 0.01, y: 0 }, { x: 0.1, y: -0.1 }, 40)).toEqual({ x: 0.01, y: 0 });
  });

  it('o boneco feminino tem os quadros novos do chute', () => {
    for (const pose of ['LADO_CHUTE_PREPARA', 'LADO_CHUTE_SEGUE', 'LADO_DISPARA_A', 'LADO_DISPARA_B', 'LADO_CABECEIO_SALTO', 'LADO_CABECEIO_AGACHA'] as const) expect(gradeDaPose(pose, 'FEMININO')).not.toEqual(gradeDaPose(pose, 'MASCULINO'));
  });
});

describe('física da bola da T5 (ADR-0212)', () => {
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
