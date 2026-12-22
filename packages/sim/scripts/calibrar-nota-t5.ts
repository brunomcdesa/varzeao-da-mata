/**
 * Nota na T5 (ADR-0210): com a Jogada em passos, cada Posição faz coisas a mais. Mede a Nota média
 * por Formação e Posição na T4 e na T5 (mesmas seeds, Times de 55 a 80) e imprime a correção
 * `AJUSTE_DA_EXPECTATIVA_T5` que deixa a média da T5 igual à da T4 (rodar de novo até parar de mudar). Mede também o ganho por jogo de
 * cada Posição: a razão T4/T5 multiplica o `AJUSTE_DO_GANHO_T5` atual.
 *
 *   N=3000 pnpm --filter @liga/sim exec tsx scripts/calibrar-nota-t5.ts
 */
import type { FormacaoT4, PosicaoT4 } from '@liga/shared';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { criarRng } from '../src/rng.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 3000);
const FORMS: FormacaoT4[] = ['4-4-2', '4-3-3', '4-2-3-1', '4-1-2-1-2', '3-5-2', '5-3-2'];
const neutra = { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const;
const ganho = { t4: new Map<string, { s: number; n: number }>(), t5: new Map<string, { s: number; n: number }>() };
const soma = { t4: new Map<string, { s: number; n: number }>(), t5: new Map<string, { s: number; n: number }>() };
for (const t of ['t4', 't5'] as const) {
  const r = criarRng(99);
  for (let seed = 1; seed <= N; seed++) {
    const a = 55 + r.int(26), b = 55 + r.int(26);
    const fm = FORMS[seed % FORMS.length]!, fv = FORMS[(seed >> 1) % FORMS.length]!;
    const res = simularPartidaT4({ mandante: escalacaoT4('CAP', a, fm), visitante: escalacaoT4('ONC', b, fv, 'R'), seed, fase: 'LIGA', formacao: { mandante: fm, visitante: fv }, postura: neutra, juiz: 'NORMAL', ...(t === 't5' ? { t5: true as const } : {}) });
    for (const d of res.desempenhos) {
      const k = `${d.slot.lado === 'mandante' ? fm : fv}|${d.posicao}`;
      const x = soma[t].get(k) ?? { s: 0, n: 0 };
      x.s += d.nota; x.n++; soma[t].set(k, x);
      const g = ganho[t].get(d.posicao) ?? { s: 0, n: 0 };
      g.s += Object.values(d.deltaHabilidades).reduce((s, v) => s + v, 0); g.n++; ganho[t].set(d.posicao, g);
    }
  }
}
const ajusteAtual = (await import('../src/parametrosOnze.js')).AJUSTE_DA_EXPECTATIVA_T5;
console.log('AJUSTE_DA_EXPECTATIVA_T5 (atual + diferença):');
for (const f of FORMS) {
  const partes: string[] = [];
  for (const p of ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]) {
    const a = soma.t4.get(`${f}|${p}`), b = soma.t5.get(`${f}|${p}`);
    if (!a || !b) continue;
    partes.push(`${p}: ${((ajusteAtual[f][p] ?? 0) + b.s / b.n - a.s / a.n).toFixed(2)}`);
  }
  console.log(`  '${f}': { ${partes.join(', ')} },`);
}
const atual = (await import('../src/parametrosOnze.js')).AJUSTE_DO_GANHO_T5;
console.log('AJUSTE_DO_GANHO_T5:', [...ganho.t4].map(([p, a]) => { const b = ganho.t5.get(p)!; return `${p}: ${((atual[p as PosicaoT4] * (a.s / a.n)) / (b.s / b.n)).toFixed(2)}`; }).join(', '));
