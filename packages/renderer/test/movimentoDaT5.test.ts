import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, VERSAO_SIM_T4, VERSAO_SIM_T5, type EscalacaoT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { Timeline, temMovimentoDaT5 } from '../src/timeline.js';

/** Quem fica fora do lance também joga: pressão, apoio e cobertura, só no onze da T5 (ADR-0202). */
const esc = (time: TimeId): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4('4-3-3').map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr: 70, habilidades: habilidadesDoPerfilT4(p, 70) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: 67, habilidades: habilidadesDoPerfilT4(p, 67) })),
});
const e = { mandante: esc('ONC'), visitante: esc('CAP') };
const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
const jogo = (seed: number, t5: boolean) =>
  simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: '4-3-3' as FormacaoT4, visitante: '4-3-3' as FormacaoT4 }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', ...(t5 ? { escalaDoGanho: 0.5 } : {}) }) as unknown as ResultadoPartida;

describe('Movimento de quem está fora do lance (T5)', () => {
  it('só vale na T5 com onze em campo (versão ímpar)', () => {
    expect(temMovimentoDaT5({ versaoSim: VERSAO_SIM_T5 }, escalacoes)).toBe(true);
    expect(temMovimentoDaT5({ versaoSim: VERSAO_SIM_T4 }, escalacoes)).toBe(false);
    expect(temMovimentoDaT5({ versaoSim: 29 }, escalacoes)).toBe(true);
    expect(temMovimentoDaT5({ versaoSim: 27 }, escalacoes)).toBe(false);
    const de7 = { mandante: { ...escalacoes.mandante, jogadores: escalacoes.mandante.jogadores.slice(0, 7) }, visitante: escalacoes.visitante };
    expect(temMovimentoDaT5({ versaoSim: VERSAO_SIM_T5 }, de7)).toBe(false);
  });

  it('na T5 os jogadores de fora se mexem mais do que na T4, no mesmo jogo', () => {
    let somaT5 = 0; // soma das diferenças de posição entre a T5 e a T4
    for (let seed = 1; seed <= 6; seed++) {
      const r5 = jogo(seed, true);
      const r4 = { ...r5, versaoSim: VERSAO_SIM_T4 } as ResultadoPartida;
      expect(r5.versaoSim).toBe(VERSAO_SIM_T5);
      const t5 = new Timeline(r5, escalacoes);
      const t4 = new Timeline(r4, escalacoes);
      const fim = Math.min(t5.duracao, 2000);
      for (let t = 5; t < fim; t += 5) {
        const a = t5.estado(t).jogadores;
        const b = t4.estado(t).jogadores;
        for (let i = 0; i < a.length; i++) {
          somaT5 += Math.hypot(a[i]!.pos.x - b[i]!.pos.x, a[i]!.pos.y - b[i]!.pos.y);
        }
      }
    }
    // O mesmo jogo, o mesmo resultado: só a posição de quem está fora do lance muda.
    expect(somaT5).toBeGreaterThan(0);
  });

  it('na tabela do Meio, o volante da criação entra na jogada só na T5 (ADR-0203)', () => {
    let vistos = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const r5 = jogo(seed, true);
      const r4 = { ...r5, versaoSim: VERSAO_SIM_T4 } as ResultadoPartida;
      const t5 = new Timeline(r5, escalacoes);
      const t4 = new Timeline(r4, escalacoes);
      r5.lances.forEach((l, i) => {
        const volante = (l as LanceT4).volante;
        if (!volante || (l as LanceT4).rota !== 'MEIO' || t5.planos[i]!.estilo !== 'TABELA' || l.tipo === 'DESARME') return;
        vistos++;
        const tem = (tl: Timeline) => tl.planos[i]!.atores.some((a) => a.slot.lado === volante.lado && a.slot.indice === volante.indice);
        expect(tem(t5)).toBe(true);
        expect(tem(t4)).toBe(false);
      });
    }
    expect(vistos).toBeGreaterThan(0);
  });

  it('quando o volante vence o duelo do Meio, ele corta a bola no meio da tabela, só na T5', () => {
    let vistos = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const r5 = jogo(seed, true);
      const r4 = { ...r5, versaoSim: VERSAO_SIM_T4 } as ResultadoPartida;
      const t5 = new Timeline(r5, escalacoes);
      const t4 = new Timeline(r4, escalacoes);
      r5.lances.forEach((l, i) => {
        const t = l as LanceT4;
        if (t.rota !== 'MEIO' || !t.volante || l.tipo !== 'DESARME' || l.finalizador || l.drible) return;
        vistos++;
        expect(t5.planos[i]!.atores.length).toBe(3);
        expect(t4.planos[i]!.atores.length).toBe(2);
        // A bola sai do criador direto para o ponto do corte, e só depois fica com o volante.
        const voos = t5.planos[i]!.bola.filter((b) => b.tipo === 'VOO');
        expect(voos.some((b) => 'ator' in b.origem && b.origem.ator.indice === l.criador.indice && 'ponto' in b.destino)).toBe(true);
      });
    }
    expect(vistos).toBeGreaterThan(0);
  });
});
