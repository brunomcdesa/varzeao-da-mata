import { describe, expect, it } from 'vitest';
import { NOME_DA_JOGADA_T5, habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { Timeline } from '../src/timeline.js';
import { Roteiro } from '../src/roteiro.js';
import { montarNarracao } from '../src/narracao.js';

/** Jogadas da T5 (ADR-0212): o nome aparece embaixo do placar e o Narrador diz o nome. */
const esc = (time: TimeId, f: FormacaoT4): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr: 70, habilidades: habilidadesDoPerfilT4(p, 70) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: 67, habilidades: habilidadesDoPerfilT4(p, 67) })),
});
const jogo = (seed: number, fa: FormacaoT4, fb: FormacaoT4, t5: boolean) => {
  const e = { mandante: esc('ONC', fa), visitante: esc('CAP', fb) };
  const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: fa, visitante: fb }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', ...(t5 ? { regrasT5: true as const } : {}) });
  return { r, tl: new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>) };
};

describe('Jogadas da T5 no vídeo e na Narração (ADR-0212)', () => {
  it('o quadro traz a Jogada só durante o lance dela', () => {
    const { r, tl } = jogo(3, '4-1-2-1-2', '4-2-4', true);
    const comJogada = (r.lances as LanceT4[]).map((l, i) => [i, l.jogada] as const).filter(([, j]) => j);
    expect(comJogada.length).toBeGreaterThan(0);
    const vistos = new Set<number>();
    for (let t = 0; t < tl.duracao; t += 0.5) {
      const q = tl.estado(t);
      const l = q.lanceAtual >= 0 ? (r.lances[q.lanceAtual] as LanceT4) : null;
      expect(q.jogada).toEqual(l?.jogada);
      if (q.jogada) vistos.add(q.lanceAtual);
    }
    expect(vistos.size).toBeGreaterThan(0);
  });

  it('na T4 não aparece nenhuma Jogada', () => {
    const { tl } = jogo(3, '4-1-2-1-2', '4-3-3', false);
    for (let t = 0; t < tl.duracao; t += 1) expect(tl.estado(t).jogada).toBeUndefined();
  });

  it('o Narrador diz o nome da Jogada', () => {
    let ditas = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { tl } = jogo(seed, '4-4-2 (T5)', '3-4-3', true);
      const texto = montarNarracao(new Roteiro(tl)).map((f) => f.texto.toLowerCase()).join(' | ');
      // Qualquer Formação faz qualquer Jogada: vale o nome de qualquer uma.
      const nomes = Object.values(NOME_DA_JOGADA_T5).filter((n) => texto.includes(n.toLowerCase()));
      expect(nomes.length).toBeGreaterThan(0);
      ditas += nomes.length;
    }
    expect(ditas).toBeGreaterThan(10);
  });
});
