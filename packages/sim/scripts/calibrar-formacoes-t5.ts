/**
 * Calibração das 4 Formações da T5 (ADR-0203), só o motor (sem voz).
 * 1. Equilíbrio: cada Formação contra todas as outras, Times iguais (OVR 70): vitórias, empates, gols.
 * 2. Nota: ajusta `EXPECTATIVA_DA_FORMACAO` das novas até a Nota média dos titulares de cada Posição
 *    ficar igual à média das 6 da T4 (como no ADR-0189). Imprime os valores para colar.
 *
 *   N=3000 RODADAS=4 pnpm --filter @liga/sim exec tsx scripts/calibrar-formacoes-t5.ts
 */
import { FORMACOES_NOVAS_T5, FORMACOES_T4, FORMACOES_T5, type FormacaoT4, type PosicaoT4 } from '@liga/shared';
import { EXPECTATIVA_DA_FORMACAO } from '../src/parametrosOnze.js';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { criarRng } from '../src/rng.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 3000);
const RODADAS = Number(process.env.RODADAS ?? 4);
const PASSO = Number(process.env.PASSO ?? 0.7);
const SO_NOTA = !!process.env.SO_NOTA;
const neutra = { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const;
const jogar = (seed: number, fm: FormacaoT4, fv: FormacaoT4, a = 70, b = 70) =>
  simularPartidaT4({ mandante: escalacaoT4('CAP', a, fm), visitante: escalacaoT4('ONC', b, fv, 'R'), seed, fase: 'LIGA', formacao: { mandante: fm, visitante: fv }, postura: neutra, juiz: 'NORMAL' });

// 1. Equilíbrio
if (!SO_NOTA) {
console.log('Formação     V%    E%    D%   gols pró  contra');
for (const f of FORMACOES_T5) {
  let v = 0, e = 0, d = 0, gp = 0, gc = 0, n = 0;
  for (const outra of FORMACOES_T5) {
    if (outra === f) continue;
    for (let seed = 1; seed <= N / 10; seed++) {
      const casa = seed % 2 === 0;
      const r = casa ? jogar(seed, f, outra) : jogar(seed, outra, f);
      const pro = casa ? r.gols.mandante : r.gols.visitante, contra = casa ? r.gols.visitante : r.gols.mandante;
      gp += pro; gc += contra; n++;
      if (pro > contra) v++; else if (pro === contra) e++; else d++;
    }
  }
  const pc = (x: number) => ((100 * x) / n).toFixed(1).padStart(5);
  console.log(`${f.padEnd(10)} ${pc(v)} ${pc(e)} ${pc(d)}   ${(gp / n).toFixed(2).padStart(5)}  ${(gc / n).toFixed(2).padStart(5)}`);
}

}
// 2. Nota
const exp = EXPECTATIVA_DA_FORMACAO as Record<FormacaoT4, Partial<Record<PosicaoT4, number>>>;
for (let rodada = 1; rodada <= RODADAS; rodada++) {
  const soma = new Map<string, { s: number; n: number }>();
  const rng = criarRng(1000 + rodada);
  for (let seed = 1; seed <= N; seed++) {
    const a = 55 + rng.int(26), b = 55 + rng.int(26);
    const fm = FORMACOES_T5[seed % FORMACOES_T5.length]!, fv = FORMACOES_T5[(seed * 7 + rodada) % FORMACOES_T5.length]!;
    const r = jogar(seed + rodada * 100_000, fm, fv, a, b);
    for (const dsp of r.desempenhos) {
      if (dsp.substituicao === 'ENTROU') continue; // titulares, inclusive quem saiu (senão só sobra quem ia bem)
      const f = dsp.jogadorId?.startsWith('R') ? fv : fm;
      const k = `${f}|${dsp.posicao}`;
      const x = soma.get(k) ?? { s: 0, n: 0 };
      x.s += dsp.nota; x.n++;
      soma.set(k, x);
    }
  }
  const media = (f: FormacaoT4, p: PosicaoT4) => { const x = soma.get(`${f}|${p}`); return x && x.n ? x.s / x.n : null; };
  const alvo = (p: PosicaoT4) => { const ms = FORMACOES_T4.map((f) => media(f, p)).filter((m): m is number => m !== null); return ms.reduce((s, m) => s + m, 0) / ms.length; };
  console.log(`\nRodada ${rodada}: diferença da Nota média para a das 6 da T4`);
  for (const f of FORMACOES_NOVAS_T5) {
    const partes: string[] = [];
    for (const p of Object.keys(exp[f]) as PosicaoT4[]) {
      const m = media(f, p);
      if (m === null) continue;
      const dif = m - alvo(p);
      partes.push(`${p} ${dif >= 0 ? '+' : ''}${dif.toFixed(2)}`);
      exp[f][p] = Math.round(((exp[f][p] ?? 0) + PASSO * dif) * 100) / 100;
    }
    console.log(`  ${f.padEnd(10)} ${partes.join('  ')}`);
  }
}
console.log('\nPara colar em EXPECTATIVA_DA_FORMACAO:');
for (const f of FORMACOES_NOVAS_T5) console.log(`  '${f}': { ${Object.entries(exp[f]).map(([p, v]) => `${p}: ${v}`).join(', ')} },`);
