import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfil, type Escalacao, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida } from '@liga/sim';
import { Timeline } from '../src/timeline.js';
import { Roteiro } from '../src/roteiro.js';
import { ehZebra, falaDaChance, montarNarracao } from '../src/narracao.js';
import { selosDaCapa } from '../src/video.js';

const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const esc = (time: TimeId, ovr: number): Escalacao => ({
  time,
  jogadores: ORDEM.map((posicao, i) => ({ jogadorId: `${time}-${i}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) })),
});

describe('Chance de vitória na narração (ADR-0142)', () => {
  it('a abertura diz as três porcentagens', () => {
    expect(falaDaChance({ mandante: 52, empate: 23, visitante: 25 }, { mandante: 'ONC', visitante: 'TAT' })).toBe(
      'Na conta da Liga, a Onça tem 52 por cento de chance de vitória, o Tatu 25, e o empate 23.',
    );
    const e = { mandante: esc('ONC', 66), visitante: esc('TAT', 64) };
    const r = simularPartida({ ...e, seed: 3, fase: 'LIGA' });
    const falas = montarNarracao(new Roteiro(new Timeline(r, e)), undefined, { chance: { mandante: 45, empate: 25, visitante: 30 } });
    expect(falas[0]!.texto).toContain('Na conta da Liga');
  });

  it('zebra é o vencedor com 25% ou menos; empate nunca é zebra', () => {
    const c = { mandante: 60, empate: 18, visitante: 22 };
    expect(ehZebra(c, { gols: { mandante: 0, visitante: 1 } })).toBe(true);
    expect(ehZebra(c, { gols: { mandante: 2, visitante: 1 } })).toBe(false);
    expect(ehZebra(c, { gols: { mandante: 1, visitante: 1 } })).toBe(false);
    expect(ehZebra(null, { gols: { mandante: 0, visitante: 1 } })).toBe(false);
  });

  it('a zebra entra na fala do fim', () => {
    const e = { mandante: esc('ONC', 66), visitante: esc('TAT', 64) };
    for (let seed = 1; seed < 40; seed++) {
      const r = simularPartida({ ...e, seed, fase: 'LIGA' });
      if (r.gols.mandante === r.gols.visitante) continue;
      const vencedor = r.gols.mandante > r.gols.visitante ? 'mandante' : 'visitante';
      const chance = vencedor === 'mandante' ? { mandante: 20, empate: 25, visitante: 55 } : { mandante: 55, empate: 25, visitante: 20 };
      const fim = montarNarracao(new Roteiro(new Timeline(r, e)), undefined, { chance }).find((f) => f.id === 'fim')!;
      expect(fim.texto).toContain('Deu zebra!');
      return;
    }
    throw new Error('nenhuma Partida com vencedor');
  });

  it('o selo da capa não muda por causa da Chance', () => {
    const r = simularPartida({ mandante: esc('ONC', 66), visitante: esc('TAT', 64), seed: 3, fase: 'LIGA' });
    expect(selosDaCapa(r, { chance: { mandante: 40, empate: 30, visitante: 30 } } as never)).toEqual([]);
  });
});
