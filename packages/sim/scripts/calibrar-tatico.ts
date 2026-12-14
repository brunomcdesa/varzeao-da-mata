/**
 * Calibração do bônus tático do Técnico (ADR-0158): quanto o bônus muda a chance de vitória do
 * lado com Técnico que escolheu a Postura que vence a do rival (alvo: 3 a 5 pontos percentuais).
 *
 *   pnpm --filter @liga/sim exec tsx scripts/calibrar-tatico.ts
 */
import type { Postura } from '@liga/shared';
import { simularPartida } from '../src/partida.js';
import { PARAMETROS_T3 } from '../src/parametros.js';
import { escalacao } from '../test/fabricas.js';

const N = 12000;
const a = escalacao('CAP', 70);
const b = escalacao('ONC', 70, 'R');
const PARES: readonly (readonly [Postura, Postura])[] = [['OFENSIVA', 'EQUILIBRADA'], ['EQUILIBRADA', 'DEFENSIVA'], ['DEFENSIVA', 'OFENSIVA']];

function vitorias(m: Postura, v: Postura, tec: boolean): number {
  let w = 0;
  for (let seed = 1; seed <= N; seed++) {
    const r = simularPartida({ mandante: a, visitante: b, seed, fase: 'LIGA', t2: { postura: { mandante: m, visitante: v } }, t3: { juiz: 'NORMAL', ...(tec ? { tecnicoDecidiu: { mandante: true } } : {}) } });
    if (r.vencedor === 'mandante') w++;
  }
  return (100 * w) / N;
}

const base = PARES.map(([m, v]) => vitorias(m, v, false));
console.log('base (sem bônus):', PARES.map(([m, v], i) => `${m[0]}×${v[0]} ${base[i]!.toFixed(1)}%`).join(' · '));
for (const bonus of [0.01, 0.02, 0.03, 0.04]) {
  (PARAMETROS_T3 as { bonusTatico: number }).bonusTatico = bonus;
  const com = PARES.map(([m, v]) => vitorias(m, v, true));
  console.log(`bônus ${bonus}:`, PARES.map(([m, v], i) => `${m[0]}×${v[0]} +${(com[i]! - base[i]!).toFixed(1)}pp`).join(' · '));
}
