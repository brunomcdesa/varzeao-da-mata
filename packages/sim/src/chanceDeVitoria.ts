/**
 * Chance de vitória (ADR-0142), só para calibração desde o ADR-0209: a própria Partida simulada muitas vezes com a mesma entrada
 * (Escalação, Formação, Postura, Clássico, Juiz…) e outras sementes, sem a semente de verdade.
 * Mostra o que o motor espera, não o resultado: a Partida real segue a semente dela.
 */
import { simularPartida } from './partida.js';
import type { EntradaPartida } from './tipos.js';
import { simularPartidaT4 } from './partidaT4.js';
import type { EntradaPartidaT4 } from './tiposT4.js';

export interface ChanceDeVitoria {
  /** Porcentagens inteiras que somam 100. */
  mandante: number;
  empate: number;
  visitante: number;
}

export const SIMULACOES_DA_CHANCE = 2000;
/** Sementes próprias da Chance: sempre as mesmas, então refazer a conta dá o mesmo número. */
const SEMENTE_DA_CHANCE = 0x5eed_c4a7;

export function chanceDeVitoria(entrada: Omit<EntradaPartida, 'seed'>, n = SIMULACOES_DA_CHANCE): ChanceDeVitoria {
  const conta = { mandante: 0, empate: 0, visitante: 0 };
  for (let k = 0; k < n; k++) {
    const r = simularPartida({ ...entrada, seed: (SEMENTE_DA_CHANCE + k * 2_654_435_761) >>> 0 });
    // No tempo normal: no Mata-mata, o empate é o que vai para os pênaltis.
    const d = r.gols.mandante - r.gols.visitante;
    conta[d > 0 ? 'mandante' : d < 0 ? 'visitante' : 'empate']++;
  }
  return arredondar(conta, n);
}

/** Arredonda para inteiros que somam 100 (maior resto), sem mostrar 0 nem 100 quando pode acontecer. */
export function arredondar(c: Record<keyof ChanceDeVitoria, number>, n: number): ChanceDeVitoria {
  const chaves = ['mandante', 'empate', 'visitante'] as const;
  const bruto = chaves.map((k) => (c[k] / n) * 100);
  const base = bruto.map((x, i) => (c[chaves[i]!] > 0 ? Math.max(1, Math.floor(x)) : 0));
  let falta = 100 - base.reduce((a, b) => a + b, 0);
  const ordem = [0, 1, 2].sort((a, b) => bruto[b]! - Math.floor(bruto[b]!) - (bruto[a]! - Math.floor(bruto[a]!)));
  for (let i = 0; falta !== 0 && i < 30; i++) {
    const j = falta > 0 ? ordem[i % 3]! : [0, 1, 2].sort((a, b) => base[b]! - base[a]!)[0]!;
    base[j]! += falta > 0 ? 1 : -1;
    falta += falta > 0 ? -1 : 1;
  }
  return { mandante: base[0]!, empate: base[1]!, visitante: base[2]! };
}

/** Chance de vitória com onze em campo (T4, ADR-0160): a mesma conta, no motor da T4. */
export function chanceDeVitoriaT4(entrada: Omit<EntradaPartidaT4, 'seed'>, n = SIMULACOES_DA_CHANCE): ChanceDeVitoria {
  const conta = { mandante: 0, empate: 0, visitante: 0 };
  for (let k = 0; k < n; k++) {
    const r = simularPartidaT4({ ...entrada, seed: (SEMENTE_DA_CHANCE + k * 2_654_435_761) >>> 0 });
    // No tempo normal: o que se decide na Prorrogação (ADR-0210) conta como empate.
    const gols = r.prorrogacao?.tempoNormal ?? r.gols;
    const d = gols.mandante - gols.visitante;
    conta[d > 0 ? 'mandante' : d < 0 ? 'visitante' : 'empate']++;
  }
  return arredondar(conta, n);
}
