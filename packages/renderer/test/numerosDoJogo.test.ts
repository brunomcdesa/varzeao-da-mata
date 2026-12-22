import { describe, expect, it } from 'vitest';
import { estatisticasDaPartida, habilidadesDoPerfil, temEstatisticasDaPartida, type Escalacao, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida } from '@liga/sim';
import { Timeline } from '../src/timeline.js';
import { Roteiro } from '../src/roteiro.js';
import { montarNarracao } from '../src/narracao.js';

const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const esc = (time: TimeId, ovr: number): Escalacao => ({
  time,
  jogadores: ORDEM.map((posicao, i) => ({ jogadorId: `${time}-${i}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) })),
});
const slot = { lado: 'mandante' as const, indice: 5 };

describe('Estatísticas da Partida (ADR-0158)', () => {
  it('só a partir da T4', () => {
    expect(temEstatisticasDaPartida(3)).toBe(false);
    expect(temEstatisticasDaPartida(4)).toBe(true);
  });

  it('chutes contam gol, defesa, fora e bloqueio; no gol só gol e defesa; a defesa vai para o goleiro do rival', () => {
    const e = estatisticasDaPartida([
      { ataque: 'mandante', tipo: 'GOL', finalizador: slot },
      { ataque: 'mandante', tipo: 'DEFESA', finalizador: slot },
      { ataque: 'mandante', tipo: 'FORA', finalizador: slot },
      { ataque: 'mandante', tipo: 'BLOQUEIO', finalizador: slot },
      { ataque: 'mandante', tipo: 'DESARME', finalizador: slot },
      { ataque: 'mandante', tipo: 'DESARME' },
      { ataque: 'visitante', tipo: 'DEFESA', finalizador: slot },
      { ataque: 'visitante', tipo: 'FALTA' },
    ]);
    expect(e.mandante).toEqual({ chutes: 4, noGol: 2, defesas: 1 });
    expect(e.visitante).toEqual({ chutes: 1, noGol: 1, defesas: 1 });
  });

  it('a cartela NUMEROS entra antes do FIM só com a opção', () => {
    const e = { mandante: esc('JAC', 70), visitante: esc('PRE', 66) };
    const r = simularPartida({ ...e, seed: 7, fase: 'LIGA' });
    const sem = new Roteiro(new Timeline(r, e));
    const com = new Roteiro(new Timeline(r, e), { numeros: true });
    expect(sem.segmentos.some((s) => s.tipo === 'NUMEROS')).toBe(false);
    expect(com.segmentos.map((s) => s.tipo).slice(-2)).toEqual(['NUMEROS', 'FIM']);
  });

  it('o Narrador não fala de favorito, porcentagem nem zebra (ADR-0209)', () => {
    const e = { mandante: esc('JAC', 70), visitante: esc('PRE', 66) };
    for (let seed = 1; seed < 40; seed++) {
      const r = simularPartida({ ...e, seed, fase: 'LIGA' });
      // Como num vídeo de Partida antiga, que ainda traz a chance guardada.
      const opcoes = { chance: { mandante: 80, empate: 10, visitante: 10 } } as never;
      const falas = montarNarracao(new Roteiro(new Timeline(r, e), { numeros: true }), undefined, opcoes);
      expect(falas.map((f) => f.texto).join(' ')).not.toMatch(/favorito|por cento|chance de vitória|zebra/i);
    }
  });
});
