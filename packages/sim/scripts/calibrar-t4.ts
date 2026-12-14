/**
 * Calibração da Partida longa (T4, ADR-0161): com 60% mais lances, a média de gols, de faltas,
 * cartões e escanteios, a Nota e o ganho de Habilidade por jogo devem ficar perto da T3.
 *
 *   pnpm --filter @liga/sim exec tsx scripts/calibrar-t4.ts
 */
import type { Escalacao } from '@liga/shared';
import { PARAMETROS_T4 } from '../src/parametros.js';
import { simularPartida } from '../src/partida.js';
import type { ResultadoPartida } from '../src/tipos.js';
import { escalacao } from '../test/fabricas.js';

const N = Number(process.env.N ?? 6000);
// Testar outros valores sem mexer no código: AJUSTE=-0.15 FATOR=0.6 tsx scripts/calibrar-t4.ts
if (process.env.AJUSTE) (PARAMETROS_T4 as { ajusteCriacao: number }).ajusteCriacao = Number(process.env.AJUSTE);
if (process.env.FATOR) (PARAMETROS_T4 as { fatorFalta: number }).fatorFalta = Number(process.env.FATOR);
const t2 = { postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } } as const;

function medir(rotulo: string, a: Escalacao, b: Escalacao, longa: boolean) {
  let gols = 0, goleadas = 0, empates = 0, zero = 0, sete = 0, forte = 0, lances = 0, faltas = 0, cartoes = 0, escanteios = 0;
  const nota = new Map<string, { s: number; n: number }>();
  const ganho = new Map<string, { s: number; n: number }>();
  for (let seed = 1; seed <= N; seed++) {
    const r: ResultadoPartida = simularPartida({ mandante: a, visitante: b, seed, fase: 'LIGA', t2, t3: { juiz: 'NORMAL' }, ...(longa ? { t4: {} } : {}) });
    const gm = r.gols.mandante, gv = r.gols.visitante;
    gols += gm + gv;
    if (gm + gv === 0) zero++;
    if (gm + gv >= 7) sete++;
    if (gm > gv) forte++;
    if (Math.max(gm, gv) >= 4 && Math.abs(gm - gv) >= 3) goleadas++;
    if (gm === gv) empates++;
    lances += r.ritmo ?? 0;
    for (const l of r.lances) {
      if (l.tipo === 'FALTA') { faltas++; if (l.falta?.cartao) cartoes++; }
      if (l.bolaParada === 'ESCANTEIO') escanteios++;
    }
    for (const d of r.desempenhos) {
      const x = nota.get(d.posicao) ?? { s: 0, n: 0 };
      x.s += d.nota; x.n++;
      nota.set(d.posicao, x);
      const g = ganho.get(d.posicao) ?? { s: 0, n: 0 };
      g.s += Object.values(d.deltaHabilidades).reduce((s, v) => s + v, 0); g.n++;
      ganho.set(d.posicao, g);
    }
  }
  const m = (x: number) => (x / N).toFixed(2);
  const p = (x: number) => ((100 * x) / N).toFixed(1) + '%';
  const med = (x: Map<string, { s: number; n: number }>, c = 2) => ['GOL', 'ZAG', 'MEI', 'ATA'].map((k) => `${k} ${(x.get(k)!.s / x.get(k)!.n).toFixed(c)}`).join(' ');
  console.log(
    `${rotulo.padEnd(14)} lances ${m(lances)} · gols ${m(gols)} · 0 gols ${p(zero)} · 7+ ${p(sete)} · goleadas ${p(goleadas)} · empates ${p(empates)} · mandante vence ${p(forte)} · faltas ${m(faltas)} · cartões ${m(cartoes)} · escanteios ${m(escanteios)}\n` +
      `${''.padEnd(14)} Nota: ${med(nota)} · ganho/jogo: ${med(ganho)}`,
  );
}

for (const [rot, a, b] of [
  ['70 × 70', escalacao('CAP', 70), escalacao('ONC', 70, 'R')],
  ['80 × 65', escalacao('CAP', 80), escalacao('ONC', 65, 'R')],
] as const) {
  medir(`T3 ${rot}`, a, b, false);
  medir(`T4 ${rot}`, a, b, true);
}
