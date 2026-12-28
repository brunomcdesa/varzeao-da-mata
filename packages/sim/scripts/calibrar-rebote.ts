/**
 * Rebote no onze (ADR-0225): gols, defesas, escanteios e Nota por Posição sem e com o Rebote, nas regras
 * da T5 (Times de 55 a 80, todas as Formações), para achar o `desconto` que mantém a média de gols.
 *
 *   N=3000 DESCONTOS=0,0.02,0.03 pnpm --filter @liga/sim exec tsx scripts/calibrar-rebote.ts
 */
import { FORMACOES_T5 } from '@liga/shared';
import { PARAMETROS_ONZE } from '../src/parametrosOnze.js';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { criarRng } from '../src/rng.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 3000);
const rebote = PARAMETROS_ONZE.rebote as { chance: number; desconto: number };
const chance = rebote.chance;
const medir = (nome: string, c: number, desconto: number) => {
  rebote.chance = c;
  rebote.desconto = desconto;
  const r = criarRng(99);
  const x: Record<string, number> = { gols: 0, rebotes: 0, golsDeRebote: 0, defesas: 0, escanteios: 0, lances: 0, jogosComRebote: 0 };
  let quadrado = 0;
  const nota = new Map<string, [number, number]>();
  for (let seed = 1; seed <= N; seed++) {
    const [a, b] = [55 + r.int(26), 55 + r.int(26)];
    const [fm, fv] = [FORMACOES_T5[seed % FORMACOES_T5.length]!, FORMACOES_T5[(seed >> 1) % FORMACOES_T5.length]!];
    const p = simularPartidaT4({ mandante: escalacaoT4('CAP', a, fm), visitante: escalacaoT4('ONC', b, fv, 'R'), seed, fase: 'LIGA', formacao: { mandante: fm, visitante: fv }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true });
    const conta = (f: (l: (typeof p.lances)[number]) => unknown) => p.lances.filter(f).length;
    const g = conta((l) => l.tipo === 'GOL');
    x.gols! += g;
    quadrado += g * g;
    x.rebotes! += conta((l) => l.rebote);
    x.golsDeRebote! += conta((l) => l.rebote && l.tipo === 'GOL');
    x.jogosComRebote! += p.lances.some((l) => l.rebote) ? 1 : 0;
    x.defesas! += conta((l) => l.tipo === 'DEFESA');
    x.escanteios! += conta((l) => l.bolaParada === 'ESCANTEIO');
    x.lances! += p.lances.length;
    for (const d of p.desempenhos) {
      const n = nota.get(d.posicao) ?? [0, 0];
      nota.set(d.posicao, [n[0] + d.nota, n[1] + 1]);
    }
  }
  const erro = Math.sqrt((quadrado / N - (x.gols! / N) ** 2) / N);
  console.log(nome.padEnd(16), Object.entries(x).map(([k, v]) => `${k} ${(v / N).toFixed(3)}`).join(' | '), `| erro do gol ±${erro.toFixed(3)}`);
  console.log(' '.repeat(16), 'Nota:', [...nota].map(([k, [s, n]]) => `${k} ${(s / n).toFixed(2)}`).join(' '));
};
medir('sem Rebote', 0, 0);
for (const d of (process.env.DESCONTOS ?? String(rebote.desconto)).split(',').map(Number)) medir(`desconto ${d}`, chance, d);
