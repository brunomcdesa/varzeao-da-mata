import { describe, expect, it } from 'vitest';
import { simularPartida } from '../src/partida.js';
import { PARAMETROS_T4, VERSAO_SIM_T3, VERSAO_SIM_T4 } from '../src/parametros.js';
import type { EntradaPartida, ResultadoPartida } from '../src/tipos.js';
import { escalacao } from './fabricas.js';

const neutra = { postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } } as const;
const a = escalacao('CAP', 70);
const b = escalacao('ONC', 70, 'R');

const entrada = (seed: number, longa: boolean): EntradaPartida => ({
  mandante: a,
  visitante: b,
  seed,
  fase: 'LIGA',
  t2: neutra,
  t3: { juiz: 'NORMAL' },
  ...(longa ? { t4: {} } : {}),
});
const varias = (n: number, longa: boolean): ResultadoPartida[] => Array.from({ length: n }, (_, i) => simularPartida(entrada(i + 1, longa)));
const media = (rs: ResultadoPartida[], f: (r: ResultadoPartida) => number) => rs.reduce((s, r) => s + f(r), 0) / rs.length;
const faltas = (r: ResultadoPartida) => r.lances.filter((l) => l.tipo === 'FALTA').length;
const notaMedia = (rs: ResultadoPartida[]) => media(rs, (r) => r.desempenhos.reduce((s, d) => s + d.nota, 0) / r.desempenhos.length);
const ganho = (rs: ResultadoPartida[]) => media(rs, (r) => r.desempenhos.reduce((s, d) => s + Object.values(d.deltaHabilidades).reduce((x, v) => x + v, 0), 0) / r.desempenhos.length);

describe('Partida longa na T4 (ADR-0155)', () => {
  const t3 = varias(1500, false);
  const t4 = varias(1500, true);

  it('marca a Partida longa e usa a versão da T4', () => {
    expect(t4[0]!.longa).toBe(true);
    expect(t4[0]!.versaoSim).toBe(VERSAO_SIM_T4);
    expect(t3[0]!.longa).toBeUndefined();
    expect(t3[0]!.versaoSim).toBe(VERSAO_SIM_T3);
  });

  it('tem 60% mais lances de ataque, com o mesmo Ritmo de base', () => {
    for (let i = 0; i < 50; i++) expect(t4[i]!.ritmo).toBe(Math.round(t3[i]!.ritmo! * PARAMETROS_T4.fatorLances));
  });

  it('mantém por jogo a média de gols, as faltas, a Nota e o ganho de Habilidade da T3', () => {
    expect(Math.abs(media(t4, (r) => r.gols.mandante + r.gols.visitante) - media(t3, (r) => r.gols.mandante + r.gols.visitante))).toBeLessThan(0.3);
    expect(Math.abs(media(t4, faltas) - media(t3, faltas))).toBeLessThan(0.25);
    expect(Math.abs(notaMedia(t4) - notaMedia(t3))).toBeLessThan(0.15);
    expect(Math.abs(ganho(t4) - ganho(t3))).toBeLessThan(0.15);
  });

  it('sem as regras da T3, o campo t4 não vale', () => {
    const r = simularPartida({ mandante: a, visitante: b, seed: 7, fase: 'LIGA', t2: neutra, t4: {} });
    expect(r.longa).toBeUndefined();
  });

  it('a mesma semente dá a mesma Partida', () => {
    expect(simularPartida(entrada(42, true))).toEqual(simularPartida(entrada(42, true)));
  });
});
