/**
 * Pressão com onze em campo (ADR-0208): vitória do Time A (70) contra o Time B (70), cada um com a
 * sua Pressão e Postura, para ver se nenhuma escolha é sempre a melhor.
 *
 *   N=3000 pnpm --filter @liga/sim exec tsx scripts/calibrar-pressao-onze.ts
 */
import type { FormacaoT4, Postura, Pressao, TimeId } from '@liga/shared';
import { simularPartidaT4, type LanceT4 } from '../src/index.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 3000);
const medir = (a: Pressao, b: Pressao, pa: Postura, pb: Postura, fa: FormacaoT4 = '4-4-2', fb: FormacaoT4 = '4-4-2', rival: TimeId = 'LOB') => {
  let v = 0, e = 0, d = 0, gols = 0, contra = 0, lances = 0;
  for (let seed = 1; seed <= N; seed++) {
    const r = simularPartidaT4({
      mandante: escalacaoT4('CAP', 70, fa),
      visitante: escalacaoT4(rival, 70, fb, 'R'),
      seed,
      fase: 'LIGA',
      formacao: { mandante: fa, visitante: fb },
      postura: { mandante: pa, visitante: pb },
      pressao: { mandante: a, visitante: b },
      juiz: 'NORMAL',
    });
    if (r.vencedor === 'mandante') v++;
    else if (r.vencedor === 'visitante') d++;
    else e++;
    gols += r.gols.mandante + r.gols.visitante;
    lances += r.lances.length;
    contra += (r.lances as LanceT4[]).filter((l) => l.contraAtaque).length;
  }
  const p = (x: number) => ((100 * x) / N).toFixed(1).padStart(5);
  return `${p(v)}% V  ${p(e)}% E  ${p(d)}% D · gols ${(gols / N).toFixed(2)} · contra-ataques ${(contra / N).toFixed(1)}/jogo (${((100 * contra) / lances).toFixed(1)}% dos lances)`;
};
const NIVEIS: Pressao[] = ['BAIXA', 'NORMAL', 'ALTA'];
if (process.env.FOCO) {
  // Quem a pressão alta enfrenta: bola longa (3-5-2 Defensiva) e saída curta pelo meio (4-1-2-1-2).
  console.log('== Foco: A (4-4-2 Equilibrada) × B com Pressão normal ==');
  for (const [nome, fb, pb] of [['bola longa: 3-5-2 Defensiva', '3-5-2', 'DEFENSIVA'], ['pelo meio: 4-1-2-1-2 Equilibrada', '4-1-2-1-2', 'EQUILIBRADA'], ['pelas pontas: 4-3-3 Ofensiva', '4-3-3', 'OFENSIVA']] as const)
    for (const a of NIVEIS) console.log(`${a.padEnd(7)} × ${nome.padEnd(34)} ${medir(a, 'NORMAL', 'EQUILIBRADA', pb, '4-4-2', fb)}`);
  process.exit(0);
}
console.log('== Pressão × Pressão (Equilibrada × Equilibrada, 4-4-2) ==');
for (const a of NIVEIS) for (const b of NIVEIS) if (a <= b || true) console.log(`${a.padEnd(7)} × ${b.padEnd(7)} ${medir(a, b, 'EQUILIBRADA', 'EQUILIBRADA')}`);
for (const pb of ['DEFENSIVA', 'OFENSIVA'] as Postura[]) {
  console.log(`\n== Pressão de A contra um rival ${pb} com Pressão normal ==`);
  for (const a of NIVEIS) console.log(`${a.padEnd(7)} (Eq) × NORMAL (${pb.slice(0, 3)}) ${medir(a, 'NORMAL', 'EQUILIBRADA', pb)}`);
}
console.log('\n== Contra o 4-3-3 com pontas (mais Lado) e o 3-5-2 (mais Lançamento) ==');
for (const fb of ['4-3-3', '3-5-2'] as FormacaoT4[]) for (const a of NIVEIS) console.log(`${a.padEnd(7)} × NORMAL em ${fb} ${medir(a, 'NORMAL', 'EQUILIBRADA', 'EQUILIBRADA', '4-4-2', fb)}`);
