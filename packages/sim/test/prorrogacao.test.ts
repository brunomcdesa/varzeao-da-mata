import { describe, expect, it } from 'vitest';
import { PRORROGACAO, VERSAO_SIM_T4, VERSAO_SIM_T5, VERSAO_SIM_T6 } from '../src/parametros.js';
import { posturaPeloPlacar, simularPartidaT4 } from '../src/partidaT4.js';
import type { EntradaPartidaT4 } from '../src/tiposT4.js';
import { escalacaoT4 } from './fabricasT4.js';

type Muda = { [K in keyof EntradaPartidaT4]?: EntradaPartidaT4[K] | undefined };
const jogo = (seed: number, o: Muda = {}) =>
  simularPartidaT4({
    mandante: escalacaoT4('ONC', 70), visitante: escalacaoT4('CAP', 70), seed, fase: 'MATA_MATA', juiz: 'NORMAL', escalaDoGanho: 0.5, intervalo: true,
    formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, ...o,
  } as EntradaPartidaT4);
const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);
const golsAte = (r: ReturnType<typeof jogo>, minuto: number) => {
  const g = { mandante: 0, visitante: 0 };
  for (const l of r.lances) if (l.tipo === 'GOL' && l.minuto <= minuto) g[l.ataque]++;
  return g;
};

describe('Intervalo e Prorrogação (T6, ADR-0208)', () => {
  const copa = SEEDS.map((s) => jogo(s));

  it('a Postura muda um degrau pelo placar: perdendo solta, ganhando por 2 segura', () => {
    expect(posturaPeloPlacar('EQUILIBRADA', -1)).toBe('OFENSIVA');
    expect(posturaPeloPlacar('DEFENSIVA', -3)).toBe('EQUILIBRADA');
    expect(posturaPeloPlacar('OFENSIVA', -1)).toBe('OFENSIVA');
    expect(posturaPeloPlacar('EQUILIBRADA', 0)).toBe('EQUILIBRADA');
    expect(posturaPeloPlacar('EQUILIBRADA', 1)).toBe('EQUILIBRADA');
    expect(posturaPeloPlacar('EQUILIBRADA', 2)).toBe('DEFENSIVA');
    expect(posturaPeloPlacar('DEFENSIVA', 4)).toBe('DEFENSIVA');
  });

  it('a Postura do 2º tempo sai do placar do 1º, e a do Corte continua no resultado', () => {
    for (const r of copa) {
      const g = golsAte(r, 45);
      expect(r.versaoSim).toBe(VERSAO_SIM_T6);
      expect(r.postura).toEqual({ mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' });
      expect(r.posturaNoSegundoTempo).toEqual({ mandante: posturaPeloPlacar('EQUILIBRADA', g.mandante - g.visitante), visitante: posturaPeloPlacar('EQUILIBRADA', g.visitante - g.mandante) });
    }
  });

  it('tem Prorrogação só com empate nos 90 minutos, e pênaltis só se ela também empatar', () => {
    for (const r of copa) {
      const n = golsAte(r, 90);
      expect(!!r.prorrogacao).toBe(n.mandante === n.visitante);
      if (r.prorrogacao) expect(r.prorrogacao.tempoNormal).toEqual(n);
      else expect(Math.max(...r.lances.map((l) => l.minuto))).toBeLessThanOrEqual(90);
      expect(!!r.penaltis).toBe(r.gols.mandante === r.gols.visitante);
      expect(golsAte(r, 120)).toEqual(r.gols);
      expect(r.vencedor).toBeTruthy();
    }
    const com = copa.filter((r) => r.prorrogacao);
    expect(com.length).toBeGreaterThan(30);
    expect(com.some((r) => r.penaltis)).toBe(true);
    expect(com.some((r) => !r.penaltis)).toBe(true);
  });

  it('a Prorrogação vai do minuto 91 ao 120, em ordem, com lances nos dois tempos e sem trocas', () => {
    for (const r of copa.filter((x) => x.prorrogacao)) {
      const dela = r.lances.filter((l) => l.minuto > 90);
      expect(dela.some((l) => l.minuto <= 105)).toBe(true);
      expect(dela.some((l) => l.minuto > 105)).toBe(true);
      expect(Math.max(...dela.map((l) => l.minuto))).toBeLessThanOrEqual(120);
      // Os lances dos 90 minutos vêm todos antes; o 2º tempo dela, depois do 1º.
      const tempo = (m: number) => (m <= 45 ? 0 : m <= 90 ? 1 : m <= 105 ? 2 : 3);
      for (let i = 1; i < r.lances.length; i++) expect(tempo(r.lances[i]!.minuto)).toBeGreaterThanOrEqual(tempo(r.lances[i - 1]!.minuto));
      for (const l of dela) if (l.pressao) expect(l.minuto).toBeGreaterThan(PRORROGACAO.pressaoDesde);
      expect((r.substituicoes ?? []).every((s) => s.minuto <= 90)).toBe(true);
      for (const d of r.desempenhos) expect(d.nota).toBeLessThanOrEqual(10);
    }
  });

  it('na Fase de Liga o empate vale, sem Prorrogação', () => {
    const liga = SEEDS.map((s) => jogo(s, { fase: 'LIGA' }));
    expect(liga.some((r) => r.gols.mandante === r.gols.visitante)).toBe(true);
    expect(liga.every((r) => !r.prorrogacao && !r.penaltis && r.intervalo)).toBe(true);
  });

  it('sem o Intervalo (T4 e T5) nada muda: empate vai direto para os pênaltis', () => {
    for (const s of SEEDS) {
      const t5 = jogo(s, { intervalo: undefined });
      expect(t5.versaoSim).toBe(VERSAO_SIM_T5);
      expect(t5.intervalo ?? t5.prorrogacao ?? t5.posturaNoSegundoTempo).toBeUndefined();
      expect(!!t5.penaltis).toBe(t5.gols.mandante === t5.gols.visitante);
    }
    expect(jogo(1, { intervalo: undefined, escalaDoGanho: undefined }).versaoSim).toBe(VERSAO_SIM_T4);
  });

  it('a mesma semente dá a mesma Partida', () => expect(jogo(42)).toEqual(jogo(42)));
});
