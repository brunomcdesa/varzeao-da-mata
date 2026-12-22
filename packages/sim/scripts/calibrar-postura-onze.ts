/**
 * Calibração da Postura com onze em campo (ADR-0191). Alvos: a Ofensiva ataca claramente mais que o
 * rival e o jogo tem mais gols, mas nenhuma Postura vence mais que a outra sem o Bônus tático.
 *
 *   N=4000 pnpm --filter @liga/sim exec tsx scripts/calibrar-postura-onze.ts
 */
import type { Postura } from '@liga/shared';
import { PARAMETROS_ONZE } from '../src/parametrosOnze.js';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 4000);
/** T5=1: com a Jogada em passos (ADR-0212). */
const T5 = process.env.T5 ? ({ t5: true } as const) : {};
const P = PARAMETROS_ONZE as unknown as Record<string, Record<Postura, number>>;
// Para testar valores: posturaDefesa="0.07,-0.06" (Ofensiva, Defensiva).
for (const k of ['posturaPosse', 'posturaExposta', 'posturaAtaque', 'posturaDefesa']) {
  const [o, d] = (process.env[k] ?? '').split(',');
  if (o && d) (P[k]!.OFENSIVA = Number(o)), (P[k]!.DEFENSIVA = Number(d));
}
const CHUTES = new Set(['GOL', 'DEFESA', 'FORA', 'TRAVE']);

function medir(m: Postura, v: Postura, tecnico: boolean): void {
  let a = 0, b = 0, ca = 0, cb = 0, ga = 0, gb = 0, w = 0, l = 0, contras = 0, menor = 99;
  for (let seed = 1; seed <= N; seed++) {
    const r = simularPartidaT4({
      mandante: escalacaoT4('CAP', 70), visitante: escalacaoT4('ONC', 70, '4-4-2', 'R'), seed, fase: 'LIGA',
      formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: m, visitante: v }, juiz: 'NORMAL',
      ...(tecnico ? { tecnicoDecidiu: { mandante: true as const } } : {}),
      ...T5,
    });
    for (const x of r.lances) {
      const meu = x.ataque === 'mandante';
      if (meu) a++; else b++;
      if (CHUTES.has(x.tipo)) { if (meu) ca++; else cb++; }
      if (x.contraAtaque && !meu) contras++;
    }
    menor = Math.min(menor, r.lances.length);
    ga += r.gols.mandante; gb += r.gols.visitante;
    if (r.vencedor === 'mandante') w++;
    if (r.vencedor === 'visitante') l++;
  }
  const f = (x: number) => (x / N).toFixed(2);
  const p = (x: number) => ((100 * x) / N).toFixed(1);
  console.log(`${m.slice(0, 5)} × ${v.slice(0, 5)}${tecnico ? ' +bônus' : ''}: ataques ${f(a)}×${f(b)} · chutes ${f(ca)}×${f(cb)} · gols ${f(ga)}×${f(gb)} · contra-ataques sofridos ${f(contras)} · vence ${p(w)}% perde ${p(l)}% · menos lances ${menor}`);
}

const PARES: readonly (readonly [Postura, Postura])[] = [['EQUILIBRADA', 'EQUILIBRADA'], ['OFENSIVA', 'EQUILIBRADA'], ['EQUILIBRADA', 'DEFENSIVA'], ['DEFENSIVA', 'OFENSIVA']];
for (const [m, v] of PARES) medir(m, v, false);
if (process.env.BONUS) for (const [m, v] of PARES.slice(1)) medir(m, v, true);
