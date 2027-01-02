/**
 * Nota esperada nas variações das vagas flexíveis da T5 (ADR-0240), só o motor (sem voz). Joga cada
 * variação contra as Formações nas regras da T5 (com a Jogada em passos), Times de 55 a 80, e
 * acerta a expectativa até a Nota média de cada Posição ser a média dela nas sem variação.
 * Grava `src/expectativaDasVariacoes.ts`. Roda 4 Formações por vez, cada uma num processo.
 *
 * `FORMACOES="4-3-3,3-5-2"` refaz só essas e mantém as outras.
 *
 *   N=3000 RODADAS=4 pnpm --filter @liga/sim exec tsx scripts/calibrar-variacoes-t5.ts
 */
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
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

/** Um processo só: acerta as variações de uma Formação e imprime o resultado em JSON. */
function calibrar(f: FormacaoT4, alvo: Record<PosicaoT4, number>): { tabela: Record<string, Medias>; linhas: string[] } {
  const tabela: Record<string, Medias> = {};
  const linhas: string[] = [];
  for (const posicoes of variacoesDaFormacaoT5(f)) {
    const chave = chaveDaVariacaoT5(f, posicoes);
    const e = ((EXPECTATIVA_DA_VARIACAO_T5 as Record<string, Medias>)[chave] ??= {});
    tabela[chave] = e;
    for (const p of posicoes) e[p] ??= 0;
    let maior = 0, vitorias = 0;
    for (let rodada = 1; rodada <= RODADAS; rodada++) {
      const m = medir(f, posicoes, 10 + rodada);
      vitorias = m.vitorias;
      maior = Math.max(...Object.entries(m.nota).map(([p, x]) => Math.abs(x - alvo[p as PosicaoT4])));
      for (const [p, x] of Object.entries(m.nota) as [PosicaoT4, number][]) e[p] = Math.round((e[p]! + 0.9 * (x - alvo[p])) * 100) / 100;
    }
    linhas.push(`${chave.padEnd(24)} vence ${(100 * vitorias).toFixed(1)}%  maior diferença na última rodada ${maior.toFixed(2)}`);
  }
  return { tabela, linhas };
}

if (process.env.SO) {
  console.log(JSON.stringify(calibrar(process.env.SO as FormacaoT4, JSON.parse(process.env.ALVO!))));
  process.exit(0);
}

const padroes = FORMACOES_T5.map((f) => medir(f, posicoesDaFormacaoT4(f), 5));
const alvo = Object.fromEntries(POSICOES_T4.map((p) => {
  const ms = padroes.flatMap((x) => x.nota[p] ?? []);
  return [p, ms.reduce((a, b) => a + b, 0) / ms.length];
})) as Record<PosicaoT4, number>;
console.log(`Alvo: ${POSICOES_T4.map((p) => `${p} ${alvo[p].toFixed(2)}`).join('  ')}`);

const tabela: Record<string, Medias> = {};
const porFormacao = new Map<FormacaoT4, Record<string, Medias>>();
// As com mais variações primeiro, para os 4 processos acabarem juntos.
const so = process.env.FORMACOES?.split(',');
const fila = FORMACOES_T5.filter((f) => (!so || so.includes(f)) && variacoesDaFormacaoT5(f).length).sort((a, b) => variacoesDaFormacaoT5(b).length - variacoesDaFormacaoT5(a).length);
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let f = fila.shift(); f; f = fila.shift()) {
    const { stdout } = await promisify(execFile)(process.execPath, [...process.execArgv, process.argv[1]!], { env: { ...process.env, SO: f, ALVO: JSON.stringify(alvo) }, maxBuffer: 1e7 });
    const r = JSON.parse(stdout) as ReturnType<typeof calibrar>;
    porFormacao.set(f, r.tabela);
    console.log(r.linhas.join('\n'));
  }
}));
for (const f of FORMACOES_T5) {
  for (const ps of variacoesDaFormacaoT5(f)) {
    const k = chaveDaVariacaoT5(f, ps);
    const e = porFormacao.get(f)?.[k] ?? EXPECTATIVA_DA_VARIACAO_T5[k];
    if (e) tabela[k] = e;
  }
}
writeFileSync(
  new URL('../src/expectativaDasVariacoes.ts', import.meta.url),
  `import type { PosicaoT4 } from '@liga/shared';

/**
 * A Nota esperada de cada Posição nas variações das vagas flexíveis da T5 (ADR-0240), no lugar de
 * EXPECTATIVA_DA_FORMACAO_T5 + AJUSTE_DA_EXPECTATIVA_T5. Chave: \`chaveDaVariacaoT5\`.
 * Gerado por \`scripts/calibrar-variacoes-t5.ts\`: não edite à mão. Mudar exige subir VERSAO_SIM_T5.
 */
export const EXPECTATIVA_DA_VARIACAO_T5: Readonly<Record<string, Partial<Record<PosicaoT4, number>>>> = {
${Object.entries(tabela).map(([k, e]) => `  '${k}': { ${POSICOES_T4.filter((p) => e[p] !== undefined).map((p) => `${p}: ${e[p]}`).join(', ')} },`).join('\n')}
};
`,
);
