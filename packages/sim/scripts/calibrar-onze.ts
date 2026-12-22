/**
 * Calibração da simulação com onze em campo (ADR-0160): média de gols, faltas, cartões e
 * escanteios perto da T3 com a Partida longa (ADR-0161), divisão das rotas e Nota por Posição.
 *
 *   N=4000 pnpm --filter @liga/sim exec tsx scripts/calibrar-onze.ts
 *   T5=1 ...   com a Jogada em passos da T5 (ADR-0214), para comparar com a T4
 */
import type { FormacaoT4, PosicaoT4 } from '@liga/shared';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 4000);
const SO_RETAS = !!process.env.RETAS;
// REGRAS=1: as regras da T5 (Formações e Jogadas, ADR-0212); T5=1: mais a Jogada em passos.
const T5: { regrasT5?: true; t5?: true } = { ...(process.env.REGRAS || process.env.T5 ? { regrasT5: true as const } : {}), ...(process.env.T5 ? { t5: true as const } : {}) };
const neutra = { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const;

function medir(rotulo: string, a: number, b: number, fa: FormacaoT4 = '4-4-2', fb: FormacaoT4 = '4-4-2') {
  let gols = 0, faltas = 0, cartoes = 0, escanteios = 0, vence = 0, empates = 0, goleadas = 0, trocas = 0, zero = 0;
  let comPassos = 0, passos = 0, perdidosNaConstrucao = 0;
  const rotas: Record<string, { n: number; g: number }> = {};
  const nota = new Map<PosicaoT4, { s: number; n: number }>();
  const ganho = new Map<PosicaoT4, { s: number; n: number }>();
  for (let seed = 1; seed <= N; seed++) {
    const r = simularPartidaT4({
      mandante: escalacaoT4('CAP', a, fa),
      visitante: escalacaoT4('ONC', b, fb, 'R'),
      seed,
      fase: 'LIGA',
      formacao: { mandante: fa, visitante: fb },
      postura: neutra,
      juiz: 'NORMAL',
      ...T5,
    });
    const gm = r.gols.mandante, gv = r.gols.visitante;
    gols += gm + gv;
    if (gm + gv === 0) zero++;
    if (gm > gv) vence++;
    if (gm === gv) empates++;
    if (Math.max(gm, gv) >= 4 && Math.abs(gm - gv) >= 3) goleadas++;
    trocas += r.substituicoes.length;
    for (const l of r.lances) {
      if (l.passos) { comPassos++; passos += l.passos.length; if (!l.passos.at(-1)!.ok) perdidosNaConstrucao++; }
      if (l.tipo === 'FALTA') { faltas++; if (l.falta?.cartao) cartoes++; }
      if (l.bolaParada === 'ESCANTEIO') escanteios++;
      const k = l.rota ?? l.bolaParada ?? 'outro';
      rotas[k] ??= { n: 0, g: 0 };
      rotas[k].n++;
      if (l.tipo === 'GOL') rotas[k].g++;
    }
    for (const d of r.desempenhos) {
      const x = nota.get(d.posicao) ?? { s: 0, n: 0 };
      x.s += d.nota; x.n++; nota.set(d.posicao, x);
      const g = ganho.get(d.posicao) ?? { s: 0, n: 0 };
      g.s += Object.values(d.deltaHabilidades).reduce((s, v) => s + v, 0); g.n++; ganho.set(d.posicao, g);
    }
  }
  const m = (x: number) => (x / N).toFixed(2);
  const p = (x: number) => ((100 * x) / N).toFixed(1) + '%';
  const med = (x: Map<PosicaoT4, { s: number; n: number }>) => [...x].map(([k, v]) => `${k} ${(v.s / v.n).toFixed(2)}`).join(' ');
  console.log(`${rotulo.padEnd(22)} gols ${m(gols)} · 0 gols ${p(zero)} · goleadas ${p(goleadas)} · empates ${p(empates)} · mandante vence ${p(vence)} · faltas ${m(faltas)} · cartões ${m(cartoes)} · escanteios ${m(escanteios)} · trocas ${m(trocas)}`);
  console.log(`${''.padEnd(22)} rotas: ${Object.entries(rotas).map(([k, v]) => `${k} ${m(v.n)} (gols ${m(v.g)})`).join(' · ')}`);
  if (comPassos) console.log(`${''.padEnd(22)} passos: lances com passos ${m(comPassos)} · passos ${m(passos)} · perdidos na construção ${m(perdidosNaConstrucao)}`);
  console.log(`${''.padEnd(22)} Nota: ${med(nota)}`);
  console.log(`${''.padEnd(22)} ganho/jogo: ${med(ganho)}`);
}

if (!SO_RETAS) {
  medir('70 × 70 4-4-2', 70, 70);
  medir('80 × 65 4-4-2', 80, 65);
  medir('70 × 70 4-3-3 × 4-4-2', 70, 70, '4-3-3', '4-4-2');
  medir('70 × 70 3-5-2 × 5-3-2', 70, 70, '3-5-2', '5-3-2');
}

// Retas de expectativa da Nota (EXPECTATIVA_ONZE): contribuição por OVR, Times de 55 a 80.
if (process.env.RETAS) {
  const { escalacaoT4: esc } = await import('../test/fabricasT4.js');
  const { criarRng } = await import('../src/rng.js');
  const r = criarRng(99);
  const pts = new Map<PosicaoT4, [number, number][]>();
  for (let seed = 1; seed <= N; seed++) {
    const a = 55 + r.int(26), b = 55 + r.int(26);
    const FORMS: FormacaoT4[] = ['4-4-2', '4-3-3', '4-2-3-1', '4-1-2-1-2', '3-5-2', '5-3-2'];
    const fm = FORMS[seed % FORMS.length]!, fv = FORMS[(seed >> 1) % FORMS.length]!;
    const res = simularPartidaT4({ mandante: esc('CAP', a, fm), visitante: esc('ONC', b, fv, 'R'), seed, fase: 'LIGA', formacao: { mandante: fm, visitante: fv }, postura: neutra, juiz: 'NORMAL', ...T5 });
    for (const d of res.desempenhos) {
      if (d.substituicao) continue;
      const l = pts.get(d.posicao) ?? [];
      l.push([d.ovrAntes - 65, d.nota - 6]);
      pts.set(d.posicao, l);
    }
  }
  for (const [pos, l] of pts) {
    const n = l.length, mx = l.reduce((s, [x]) => s + x, 0) / n, my = l.reduce((s, [, y]) => s + y, 0) / n;
    const b = l.reduce((s, [x, y]) => s + (x - mx) * (y - my), 0) / l.reduce((s, [x]) => s + (x - mx) ** 2, 0);
    console.log(`${pos}: { intercepto: ${(my - b * mx).toFixed(3)}, inclinacao: ${b.toFixed(4)} },`);
  }
}
