import { describe, expect, it } from 'vitest';
import { estatisticasDaPartida, favoritoQueNaoVenceu, habilidadesDoPerfil, temEstatisticasDaPartida, type Escalacao, type Posicao, type TimeId } from '@liga/shared';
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

  it('favorito que não venceu: empatou ou perdeu; chances iguais não têm favorito', () => {
    const c = { mandante: 57, empate: 24, visitante: 19 };
    expect(favoritoQueNaoVenceu(c, { mandante: 0, visitante: 0 })).toBe('mandante');
    expect(favoritoQueNaoVenceu(c, { mandante: 0, visitante: 1 })).toBe('mandante');
    expect(favoritoQueNaoVenceu(c, { mandante: 2, visitante: 1 })).toBeNull();
    expect(favoritoQueNaoVenceu({ mandante: 38, visitante: 38 }, { mandante: 0, visitante: 0 })).toBeNull();
    expect(favoritoQueNaoVenceu(null, { mandante: 0, visitante: 0 })).toBeNull();
  });

  it('a cartela NUMEROS entra antes do FIM só com a opção', () => {
    const e = { mandante: esc('JAC', 70), visitante: esc('PRE', 66) };
    const r = simularPartida({ ...e, seed: 7, fase: 'LIGA' });
    const sem = new Roteiro(new Timeline(r, e));
    const com = new Roteiro(new Timeline(r, e), { numeros: true });
    expect(sem.segmentos.some((s) => s.tipo === 'NUMEROS')).toBe(false);
    expect(com.segmentos.map((s) => s.tipo).slice(-2)).toEqual(['NUMEROS', 'FIM']);
  });

  it('o Narrador explica com os números quando o favorito não vence, e fica quieto quando vence', () => {
    const e = { mandante: esc('JAC', 70), visitante: esc('PRE', 66) };
    let explicou = 0;
    let calado = 0;
    let iguais = 0;
    for (let seed = 1; seed < 40; seed++) {
      const r = simularPartida({ ...e, seed, fase: 'LIGA' });
      const chance = { mandante: 57, empate: 24, visitante: 19 };
      const falas = montarNarracao(new Roteiro(new Timeline(r, e), { numeros: true }), undefined, { chance });
      const fala = falas.find((f) => f.id === 'numeros');
      const n = estatisticasDaPartida(r.lances);
      if (r.gols.mandante > r.gols.visitante) {
        expect(fala).toBeUndefined();
        calado++;
      } else {
        expect(fala!.texto).toContain('O Jacaré era o favorito, com 57 por cento');
        expect(fala!.texto).toContain(String(n.mandante.chutes));
        // "Criou mais" só quando criou mesmo; com chutes iguais, diz que foi igual (ADR-0191).
        expect(fala!.texto.includes('quem criou mais')).toBe(n.visitante.chutes > n.mandante.chutes);
        if (n.mandante.chutes === n.visitante.chutes) {
          expect(fala!.texto).toContain('chutaram igual');
          iguais++;
        }
        explicou++;
      }
      // Sem a cartela, nunca há essa fala (o Narrador só comenta o que aparece na tela).
      expect(montarNarracao(new Roteiro(new Timeline(r, e)), undefined, { chance }).some((f) => f.id === 'numeros')).toBe(false);
    }
    expect(explicou).toBeGreaterThan(0);
    expect(calado).toBeGreaterThan(0);
    expect(iguais).toBeGreaterThan(0);
  });
});
