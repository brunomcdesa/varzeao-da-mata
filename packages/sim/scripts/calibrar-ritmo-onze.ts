/**
 * Ritmo com onze em campo (ADR-0192): lances, gols e espera entre os lances (Ao Vivo de 8 min) em
 * cada jeito de jogo, e quantas Partidas caem no Ritmo mínimo.
 *
 *   N=4000 pnpm --filter @liga/sim exec tsx scripts/calibrar-ritmo-onze.ts
 */
import type { FormacaoT4, Postura, TimeId } from '@liga/shared';
import { PARAMETROS_ONZE } from '../src/parametrosOnze.js';
import { ritmoDoOnze, simularPartidaT4 } from '../src/partidaT4.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 4000);
const medir = (nome: string, pm: Postura, pv: Postura, fm: FormacaoT4 = '4-4-2', fv: FormacaoT4 = '4-4-2', rival: TimeId = 'LOB') => {
  let lances = 0, gols = 0, minimo = 0, vence = 0, perde = 0, menor = 999;
  for (let seed = 1; seed <= N; seed++) {
    const postura = { mandante: pm, visitante: pv };
    const formacao = { mandante: fm, visitante: fv };
    const r = simularPartidaT4({ mandante: escalacaoT4('CAP', 70, fm), visitante: escalacaoT4(rival, 70, fv, 'R'), seed, fase: 'LIGA', formacao, postura, juiz: 'NORMAL' });
    if (ritmoDoOnze(seed, postura, formacao, r.classico) === PARAMETROS_ONZE.ritmoMinimo) minimo++;
    lances += r.lances.length;
    menor = Math.min(menor, r.lances.length);
    gols += r.gols.mandante + r.gols.visitante;
    if (r.vencedor === 'mandante') vence++;
    if (r.vencedor === 'visitante') perde++;
  }
  const p = (x: number) => ((100 * x) / N).toFixed(1);
  console.log(`${nome.padEnd(26)} lances ${(lances / N).toFixed(1)} (menor ${menor}) · um a cada ${((480 * N) / lances).toFixed(1)} s · gols ${(gols / N).toFixed(2)} · no mínimo ${p(minimo)}% · vence ${p(vence)} perde ${p(perde)}`);
};
medir('Equilibrada × Equilibrada', 'EQUILIBRADA', 'EQUILIBRADA');
medir('Ofensiva × Equilibrada', 'OFENSIVA', 'EQUILIBRADA');
medir('Ofensiva × Ofensiva', 'OFENSIVA', 'OFENSIVA');
medir('Defensiva × Equilibrada', 'DEFENSIVA', 'EQUILIBRADA');
medir('Defensiva × Defensiva', 'DEFENSIVA', 'DEFENSIVA');
medir('Defensiva × Ofensiva', 'DEFENSIVA', 'OFENSIVA');
medir('4-3-3 × 4-3-3, Ofensivas', 'OFENSIVA', 'OFENSIVA', '4-3-3', '4-3-3');
medir('5-3-2 × 5-3-2, Defensivas', 'DEFENSIVA', 'DEFENSIVA', '5-3-2', '5-3-2');
medir('Clássico', 'EQUILIBRADA', 'EQUILIBRADA', '4-4-2', '4-4-2', 'ONC');
