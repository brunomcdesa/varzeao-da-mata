/**
 * Calibração das Formações e Jogadas da T5 (ADR-0203), só o motor (sem voz).
 * 1. Equilíbrio: cada Formação da T5 contra todas as outras, Times iguais (OVR 70), com as Jogadas:
 *    vitórias, empates, gols e quantas Jogadas por jogo.
 * 2. Nota: acerta `EXPECTATIVA_DA_FORMACAO_T5` até a Nota média dos titulares de cada Posição, em
 *    cada Formação, ficar igual à média da T4 (6 Formações, sem Jogadas), como no ADR-0189.
 *    Entram os titulares que saíram: contar só quem terminou esconde as Notas baixas dos trocados.
 *
 *   N=8000 RODADAS=6 pnpm --filter @liga/sim exec tsx scripts/calibrar-formacoes-t5.ts
 *   SO_NOTA=1 ou RODADAS=0 para fazer só uma das partes.
 */
import { FORMACOES_T4, FORMACOES_T5, POSICOES_T4, type FormacaoT4, type PosicaoT4 } from '@liga/shared';
import { EXPECTATIVA_DA_FORMACAO_T5 } from '../src/parametrosOnze.js';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { criarRng } from '../src/rng.js';
import { escalacaoT4 } from '../test/fabricasT4.js';

const N = Number(process.env.N ?? 8000);
const RODADAS = Number(process.env.RODADAS ?? 6);
const PASSO = Number(process.env.PASSO ?? 0.8);
const SO_NOTA = !!process.env.SO_NOTA;
const neutra = { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const;
const jogar = (seed: number, fm: FormacaoT4, fv: FormacaoT4, t5: boolean, a = 70, b = 70) =>
  simularPartidaT4({
    mandante: escalacaoT4('CAP', a, fm),
    visitante: escalacaoT4('ONC', b, fv, 'R'),
    seed,
    fase: 'LIGA',
    formacao: { mandante: fm, visitante: fv },
    postura: neutra,
    juiz: 'NORMAL',
    ...(t5 ? { regrasT5: true as const } : {}),
  });

// 1. Equilíbrio
if (!SO_NOTA) {
  console.log('Formação     V%    E%    D%   pró  contra  Jogadas/jogo');
  for (const f of FORMACOES_T5) {
    let v = 0, e = 0, d = 0, gp = 0, gc = 0, n = 0, jogadas = 0;
    for (const outra of FORMACOES_T5) {
      if (outra === f) continue;
      for (let seed = 1; seed <= N / 10; seed++) {
        const casa = seed % 2 === 0;
        const r = casa ? jogar(seed, f, outra, true) : jogar(seed, outra, f, true);
        const lado = casa ? 'mandante' : 'visitante';
        const pro = r.gols[lado], contra = r.gols[casa ? 'visitante' : 'mandante'];
        gp += pro; gc += contra; n++;
        jogadas += r.lances.filter((l) => l.jogada?.lado === lado).length;
        if (pro > contra) v++; else if (pro === contra) e++; else d++;
      }
    }
    const pc = (x: number) => ((100 * x) / n).toFixed(1).padStart(5);
    console.log(`${f.padEnd(10)} ${pc(v)} ${pc(e)} ${pc(d)}  ${(gp / n).toFixed(2)}  ${(gc / n).toFixed(2)}   ${(jogadas / n).toFixed(1)}`);
  }
}

// 2. Nota
type Soma = Map<string, { s: number; n: number }>;
function medir(forms: readonly FormacaoT4[], t5: boolean, semente: number): Soma {
  const soma: Soma = new Map();
  const rng = criarRng(semente);
  for (let seed = 1; seed <= N; seed++) {
    const a = 55 + rng.int(26), b = 55 + rng.int(26);
    const fm = forms[seed % forms.length]!, fv = forms[(seed * 7 + semente) % forms.length]!;
    const r = jogar(seed + semente * 100_000, fm, fv, t5, a, b);
    for (const dsp of r.desempenhos) {
      if (dsp.substituicao === 'ENTROU') continue;
      const k = `${dsp.jogadorId?.startsWith('R') ? fv : fm}|${dsp.posicao}`;
      const x = soma.get(k) ?? { s: 0, n: 0 };
      x.s += dsp.nota; x.n++;
      soma.set(k, x);
    }
  }
  return soma;
}
const media = (s: Soma, f: FormacaoT4, p: PosicaoT4) => { const x = s.get(`${f}|${p}`); return x && x.n ? x.s / x.n : null; };

if (RODADAS > 0) {
  const t4 = medir(FORMACOES_T4, false, 7);
  const alvo = Object.fromEntries(POSICOES_T4.map((p) => {
    const ms = FORMACOES_T4.map((f) => media(t4, f, p)).filter((m): m is number => m !== null);
    return [p, ms.reduce((x, m) => x + m, 0) / ms.length];
  })) as Record<PosicaoT4, number>;
  console.log(`\nAlvo (T4): ${POSICOES_T4.map((p) => `${p} ${alvo[p].toFixed(2)}`).join('  ')}`);
  const exp = EXPECTATIVA_DA_FORMACAO_T5 as Record<FormacaoT4, Partial<Record<PosicaoT4, number>>>;
  for (let rodada = 1; rodada <= RODADAS; rodada++) {
    const s = medir(FORMACOES_T5, true, 1000 + rodada);
    console.log(`\nRodada ${rodada}: diferença para a T4`);
    for (const f of FORMACOES_T5) {
      const partes: string[] = [];
      for (const p of POSICOES_T4) {
        const m = media(s, f, p);
        if (m === null) continue;
        const dif = m - alvo[p];
        partes.push(`${p} ${dif >= 0 ? '+' : ''}${dif.toFixed(2)}`);
        exp[f][p] = Math.round(((exp[f][p] ?? 0) + PASSO * dif) * 100) / 100;
      }
      console.log(`  ${f.padEnd(10)} ${partes.join('  ')}`);
    }
  }
  console.log('\nPara colar em EXPECTATIVA_DA_FORMACAO_T5:');
  for (const f of FORMACOES_T5) console.log(`  '${f}': { ${POSICOES_T4.filter((p) => exp[f][p] !== undefined).map((p) => `${p}: ${exp[f][p]}`).join(', ')} },`);
}
