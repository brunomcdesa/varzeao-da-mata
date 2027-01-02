/**
 * Nota esperada nas variações das vagas flexíveis da T5 (ADR-0238), só o motor (sem voz). Joga cada
 * variação contra as 16 Formações nas regras da T5 (com a Jogada em passos), Times de 55 a 80, e
 * acerta a expectativa até a Nota média de cada Posição ser a média dela nas 16 sem variação.
 * Grava `src/expectativaDasVariacoes.ts`.
 *
 *   N=3000 RODADAS=4 pnpm --filter @liga/sim exec tsx scripts/calibrar-variacoes-t5.ts
 */
import { writeFileSync } from 'node:fs';
import { FORMACOES_T5, POSICOES_T4, chaveDaVariacaoT5, posicoesDaFormacaoT4, variacoesDaFormacaoT5, type FormacaoT4, type PosicaoT4 } from '@liga/shared';
import { EXPECTATIVA_DA_VARIACAO_T5 } from '../src/expectativaDasVariacoes.js';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { criarRng } from '../src/rng.js';
import { escalacaoT4, jogadorT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 3000);
const RODADAS = Number(process.env.RODADAS ?? 4);
type Medias = Partial<Record<PosicaoT4, number>>;

function medir(f: FormacaoT4, posicoes: readonly PosicaoT4[], semente: number): { nota: Medias; vitorias: number } {
  const soma = new Map<PosicaoT4, { s: number; n: number }>();
  const rng = criarRng(semente);
  let vitorias = 0;
  for (let i = 1; i <= N; i++) {
    const ovr = 55 + rng.int(26);
    const rival = FORMACOES_T5[i % FORMACOES_T5.length]!;
    const base = escalacaoT4('CAP', ovr, f);
    const r = simularPartidaT4({
      mandante: { ...base, jogadores: posicoes.map((p, k) => jogadorT4(`CAP${k}`, p, ovr)) },
      visitante: escalacaoT4('LOB', ovr, rival, 'R'),
      seed: semente * 100_000 + i, fase: 'LIGA', formacao: { mandante: f, visitante: rival },
      postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true,
    });
    if (r.gols.mandante > r.gols.visitante) vitorias++;
    for (const d of r.desempenhos) {
      if (d.slot.lado !== 'mandante' || d.substituicao === 'ENTROU') continue;
      const x = soma.get(d.posicao) ?? { s: 0, n: 0 };
      x.s += d.nota; x.n++;
      soma.set(d.posicao, x);
    }
  }
  return { nota: Object.fromEntries([...soma].map(([p, x]) => [p, x.s / x.n])), vitorias: vitorias / N };
}

const padroes = FORMACOES_T5.map((f) => ({ f, ...medir(f, posicoesDaFormacaoT4(f), 5) }));
for (const p of padroes) console.log(`${p.f.padEnd(11)} vence ${(100 * p.vitorias).toFixed(1)}%  ${POSICOES_T4.map((x) => `${x} ${p.nota[x]?.toFixed(2) ?? '-'}`).join('  ')}`);
const alvo = Object.fromEntries(POSICOES_T4.map((p) => {
  const ms = padroes.flatMap((x) => x.nota[p] ?? []);
  return [p, ms.reduce((a, b) => a + b, 0) / ms.length];
})) as Record<PosicaoT4, number>;
console.log(`Alvo: ${POSICOES_T4.map((p) => `${p} ${alvo[p].toFixed(2)}`).join('  ')}`);

const tabela = EXPECTATIVA_DA_VARIACAO_T5 as Record<string, Medias>;
for (const f of FORMACOES_T5) {
  for (const posicoes of variacoesDaFormacaoT5(f)) {
    const chave = chaveDaVariacaoT5(f, posicoes);
    const e = (tabela[chave] ??= {});
    for (const p of posicoes) e[p] ??= 0;
    let maior = 0, vitorias = 0;
    for (let rodada = 1; rodada <= RODADAS; rodada++) {
      const m = medir(f, posicoes, 10 + rodada);
      vitorias = m.vitorias;
      maior = Math.max(...Object.entries(m.nota).map(([p, x]) => Math.abs(x - alvo[p as PosicaoT4])));
      for (const [p, x] of Object.entries(m.nota) as [PosicaoT4, number][]) e[p] = Math.round((e[p]! + 0.9 * (x - alvo[p])) * 100) / 100;
    }
    console.log(`${chave.padEnd(24)} vence ${(100 * vitorias).toFixed(1)}%  maior diferença na última rodada ${maior.toFixed(2)}`);
  }
}
writeFileSync(
  new URL('../src/expectativaDasVariacoes.ts', import.meta.url),
  `import type { PosicaoT4 } from '@liga/shared';

/**
 * A Nota esperada de cada Posição nas variações das vagas flexíveis da T5 (ADR-0238), no lugar de
 * EXPECTATIVA_DA_FORMACAO_T5 + AJUSTE_DA_EXPECTATIVA_T5. Chave: \`chaveDaVariacaoT5\`.
 * Gerado por \`scripts/calibrar-variacoes-t5.ts\`: não edite à mão. Mudar exige subir VERSAO_SIM_T5.
 */
export const EXPECTATIVA_DA_VARIACAO_T5: Readonly<Record<string, Partial<Record<PosicaoT4, number>>>> = {
${Object.entries(tabela).map(([k, e]) => `  '${k}': { ${POSICOES_T4.filter((p) => e[p] !== undefined).map((p) => `${p}: ${e[p]}`).join(', ')} },`).join('\n')}
};
`,
);
