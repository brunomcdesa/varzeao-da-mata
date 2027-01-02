import { describe, expect, it } from 'vitest';
import { FORMACOES_T5, POSICOES_T4, chaveDaVariacaoT5, lugaresDoOnzeT4, posicoesDaFormacaoT4, preencherVagasT4, variacoesDaFormacaoT5, type FormacaoT4, type PosicaoT4 } from '@liga/shared';
import { EXPECTATIVA_DA_VARIACAO_T5 } from '../src/expectativaDasVariacoes.js';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { escalacaoT4, jogadorT4 } from './fabricasT4.js';

/** Preenche com um Elenco de tantos por Posição: "VOL" na própria, "VOL>MEI" fora de posição. */
function escalar(f: FormacaoT4, elenco: Partial<Record<PosicaoT4, number>>, flexivel = true) {
  const sobra = { GOL: 1, ZAG: 3, LAT: 2, VOL: 0, MEI: 0, PON: 0, ATA: 2, ...elenco } as Record<PosicaoT4, number>;
  return preencherVagasT4(f, (p) => (sobra[p] > 0 ? (sobra[p]--, p) : undefined), flexivel).map((l) => (l.origem ? `${l.origem}>${l.posicao}` : l.posicao));
}
const quantos = (ls: string[], p: string) => ls.filter((x) => x === p).length;

describe('Vaga flexível (ADR-0240)', () => {
  it('com gente na Posição, fica o padrão da Formação', () => {
    for (const f of FORMACOES_T5) expect(escalar(f, { ZAG: 5, LAT: 4, VOL: 4, MEI: 5, PON: 4, ATA: 4 })).toEqual(posicoesDaFormacaoT4(f));
  });

  it.each([
    ['4-4-2 (T5)', { VOL: 0, MEI: 4 }, { MEI: 4 }],
    ['4-3-3', { VOL: 2, MEI: 1, PON: 2 }, { VOL: 2, MEI: 1 }],
    ['4-3-3', { VOL: 3, PON: 2 }, { VOL: 3, MEI: 0 }],
    ['4-3-3', { MEI: 3, PON: 2 }, { MEI: 3, VOL: 0 }],
    ['3-5-2', { LAT: 0, VOL: 1, MEI: 4 }, { MEI: 4, LAT: 0 }],
    ['4-4-1-1', { LAT: 4, MEI: 3 }, { LAT: 4, PON: 0 }],
    ['3-5-2', { LAT: 0, VOL: 3, PON: 2 }, { PON: 2, VOL: 3 }],
    ['4-2-3-1', { VOL: 2, MEI: 3 }, { MEI: 3, PON: 0 }],
    ['5-3-2', { MEI: 3 }, { MEI: 3, VOL: 0 }],
    ['4-1-2-1-2', { VOL: 3, MEI: 1 }, { VOL: 3, MEI: 1 }],
    ['4-2-3-1', { MEI: 3, PON: 2 }, { MEI: 3, VOL: 0 }],
    ['3-4-3', { LAT: 0, MEI: 3, PON: 3 }, { PON: 3, MEI: 3, LAT: 0 }],
    ['3-4-3', { VOL: 2, PON: 2 }, { VOL: 2, MEI: 0 }],
    ['5-4-1', { VOL: 1, MEI: 1, PON: 2 }, { VOL: 1, MEI: 1 }],
    ['5-4-1', { MEI: 4 }, { MEI: 4, PON: 0 }],
    ['4-3-2-1', { VOL: 3, MEI: 2 }, { VOL: 3, MEI: 2 }],
    ['4-3-2-1', { MEI: 5 }, { MEI: 5 }],
    ['4-2-1-3', { MEI: 3, PON: 2 }, { MEI: 3 }],
    ['3-4-2-1', { LAT: 0, MEI: 5, PON: 1 }, { MEI: 5, PON: 1 }],
    ['4-4-1-1', { VOL: 2, MEI: 1, PON: 2 }, { VOL: 2, MEI: 1 }],
    ['4-4-1-1', { MEI: 5 }, { MEI: 5, PON: 0 }],
    ['4-2-4', { VOL: 2, PON: 2 }, { VOL: 2 }],
    ['4-2-4', { MEI: 2, PON: 2 }, { MEI: 2 }],
    ['4-2-2-2', { MEI: 4 }, { MEI: 4 }],
    ['4-1-4-1', { MEI: 3, PON: 2 }, { MEI: 3 }],
  ] as const)('%s com %o aceita a alternativa na própria Posição', (f, elenco, esperado) => {
    const ls = escalar(f, elenco);
    for (const [p, n] of Object.entries(esperado)) expect(quantos(ls, p)).toBe(n);
    expect(ls.some((x) => x.includes('>'))).toBe(false);
  });

  it('os 2 meias ofensivos do 4-3-2-1 e o meia solto do 4-4-1-1 não viram volante', () => {
    expect(quantos(escalar('4-3-2-1', { VOL: 5, MEI: 0 }), 'VOL>MEI')).toBe(2);
    expect(quantos(escalar('4-4-1-1', { VOL: 3, PON: 2 }), 'VOL>MEI')).toBe(1);
  });

  it('além do máximo, ou sem a regra da T5, é fora de posição', () => {
    expect(quantos(escalar('5-4-1', { VOL: 2, PON: 2 }), 'VOL>MEI')).toBe(1);
    expect(quantos(escalar('4-3-3', { VOL: 2, MEI: 1, PON: 2 }, false), 'VOL>MEI')).toBe(1);
  });

  it('toda variação tem desenho, Nota esperada e joga com as Posições dela', () => {
    for (const f of FORMACOES_T5) {
      for (const ps of variacoesDaFormacaoT5(f)) {
        expect(ps).toHaveLength(11);
        const lugares = lugaresDoOnzeT4(ps, f)!;
        expect(lugares.map((v, i) => v?.posicao ?? ps[i])).toEqual(ps);
        expect(new Set(lugares.filter(Boolean).map((v) => `${v!.x},${v!.y}`)).size).toBe(10);
        const esperada = EXPECTATIVA_DA_VARIACAO_T5[chaveDaVariacaoT5(f, ps)]!;
        for (const p of POSICOES_T4) expect(esperada[p] !== undefined).toBe(ps.includes(p));
        const r = simularPartidaT4({
          mandante: { ...escalacaoT4('CAP', 70, f), jogadores: ps.map((p, i) => jogadorT4(`CAP${i}`, p, 70)) }, visitante: escalacaoT4('LOB', 70, '4-3-3', 'R'),
          seed: 9, fase: 'LIGA', formacao: { mandante: f, visitante: '4-3-3' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true,
        });
        const titulares = r.desempenhos.filter((d) => d.slot.lado === 'mandante' && d.substituicao !== 'ENTROU');
        expect(titulares.map((d) => d.posicao).sort()).toEqual([...ps].sort());
      }
    }
  });

  it('4-4-1-1 com laterais abertos: ataca o da frente, marca o de trás', () => {
    const ps = ['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'LAT', 'LAT', 'MEI', 'MEI', 'MEI', 'ATA'] as PosicaoT4[];
    const ys = lugaresDoOnzeT4(ps, '4-4-1-1')!.map((v) => v?.y ?? 1);
    const esc = (time: 'CAP' | 'LOB') => ({ ...escalacaoT4(time, 70, '4-4-1-1', time, false), jogadores: ps.map((p, i) => jogadorT4(`${time}${i}`, p, 70)) });
    let corridas = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = simularPartidaT4({ mandante: esc('CAP'), visitante: esc('LOB'), seed, fase: 'LIGA', formacao: { mandante: '4-4-1-1', visitante: '4-4-1-1' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true });
      const comTodos = !r.lances.some((l) => l.falta?.cartao === 'VERMELHO');
      for (const l of r.lances) {
        if (!comTodos || l.rota !== 'LADO' || !l.corrida) continue;
        corridas++;
        expect(ys[l.corrida.corredor.indice]).toBeLessThan(0.9);
        expect(ys[l.corrida.marcador.indice]).toBeGreaterThan(0.9);
      }
    }
    expect(corridas).toBeGreaterThan(50);
  });

  it('a Formação da Escalação decide o desenho quando as vagas são iguais', () => {
    const ps = posicoesDaFormacaoT4('4-2-1-3');
    const ponta = ps.indexOf('PON');
    expect(lugaresDoOnzeT4(ps, '4-2-1-3')![ponta]!.y).toBe(0);
    expect(lugaresDoOnzeT4(ps)![ponta]!.y).toBeGreaterThan(0);
  });

  it('o 3-4-3 com volante, de antes, continua desenhado', () => {
    const antigo = ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'MEI', 'PON', 'PON', 'ATA'];
    expect(lugaresDoOnzeT4(antigo, '3-4-3')).toHaveLength(11);
    expect(lugaresDoOnzeT4(antigo)).toEqual(lugaresDoOnzeT4(antigo, '3-4-3'));
  });

  it('com um ponta só no 4-4-2, o outro lado é do lateral', () => {
    const ps: PosicaoT4[] = ['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'MEI', 'PON', 'ATA', 'ATA'];
    for (let seed = 1; seed <= 80; seed++) {
      const r = simularPartidaT4({
        mandante: { ...escalacaoT4('CAP', 70, '4-4-2 (T5)', 'CAP', false), jogadores: ps.map((p, i) => jogadorT4(`CAP${i}`, p, 70)) }, visitante: escalacaoT4('LOB', 70, '4-3-3', 'R'),
        seed, fase: 'LIGA', formacao: { mandante: '4-4-2 (T5)', visitante: '4-3-3' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true,
      });
      for (const l of r.lances) if (l.corrida && l.rota === 'LADO' && l.ataque === 'mandante' && l.flanco === 'DIREITA') expect(ps[l.corrida.corredor.indice]).not.toBe('PON');
    }
  });
});
