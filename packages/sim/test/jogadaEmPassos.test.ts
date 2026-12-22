import { describe, expect, it } from 'vitest';
import { temJogadaEmPassos, type FormacaoT4, type Postura } from '@liga/shared';
import { simularPartidaT4 } from '../src/partidaT4.js';
import { PARAMETROS_PASSOS } from '../src/parametrosOnze.js';
import { VERSAO_SIM_T4, VERSAO_SIM_T5 } from '../src/parametros.js';
import type { EntradaPartidaT4, LanceT4 } from '../src/tiposT4.js';
import { escalacaoT4 } from './fabricasT4.js';

const neutra = { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const;
const entrada = (seed: number, extra: Partial<EntradaPartidaT4> = {}, f: FormacaoT4 = '4-4-2'): EntradaPartidaT4 => ({
  mandante: escalacaoT4('CAP', 70, f),
  visitante: escalacaoT4('ONC', 70, f, 'R'),
  seed,
  fase: 'LIGA',
  formacao: { mandante: f, visitante: f },
  postura: neutra,
  juiz: 'NORMAL',
  ...extra,
});
const lances = (n: number, extra: Partial<EntradaPartidaT4> = {}): LanceT4[] => {
  const l: LanceT4[] = [];
  for (let s = 1; s <= n; s++) l.push(...simularPartidaT4(entrada(s, extra)).lances);
  return l;
};

describe('Jogada em passos (T5, ADR-0212)', () => {
  it('vale da T5 em diante', () => {
    expect(temJogadaEmPassos(4)).toBe(false);
    expect(temJogadaEmPassos(5)).toBe(true);
    expect(temJogadaEmPassos(6)).toBe(true);
  });

  it('sem `t5` o jogo é o da T4, igual ao de antes (sem passos, mesma versão)', () => {
    const r = simularPartidaT4(entrada(7));
    expect(r.versaoSim).toBe(VERSAO_SIM_T4);
    expect(r.lances.some((l) => l.passos)).toBe(false);
  });

  it('com `t5` sai a versão da T5, também na Copa e no Amistoso (sem pontos corridos)', () => {
    expect(simularPartidaT4(entrada(7, { t5: true })).versaoSim).toBe(VERSAO_SIM_T5);
    expect(simularPartidaT4(entrada(7, { t5: true, fase: 'MATA_MATA' })).versaoSim).toBe(VERSAO_SIM_T5);
    expect(simularPartidaT4(entrada(7, { t5: true, amistoso: true })).versaoSim).toBe(VERSAO_SIM_T5);
    expect(VERSAO_SIM_T5 % 2).toBe(1);
    expect(VERSAO_SIM_T5).toBeGreaterThan(VERSAO_SIM_T4);
  });

  it('é determinística pela seed', () => {
    expect(simularPartidaT4(entrada(11, { t5: true }))).toEqual(simularPartidaT4(entrada(11, { t5: true })));
  });

  it('cada lance tem no máximo `maxPassos`; só o último pode ter dado errado, e aí o lance acaba ali', () => {
    const ls = lances(60, { t5: true });
    const comPassos = ls.filter((l) => l.passos);
    expect(comPassos.length).toBeGreaterThan(ls.length * 0.5);
    for (const l of comPassos) {
      const p = l.passos!;
      expect(p.length).toBeGreaterThan(0);
      expect(p.length).toBeLessThanOrEqual(PARAMETROS_PASSOS.maxPassos);
      expect(p.slice(0, -1).every((x) => x.ok)).toBe(true);
      for (const x of p) {
        expect(x.de.lado).toBe(l.ataque);
        expect(x.marcador.lado).not.toBe(l.ataque);
        if (x.tipo === 'TOQUE') expect(x.para?.lado).toBe(l.ataque);
      }
      // Passos seguidos: quem recebe o toque é quem faz o passo seguinte.
      for (let i = 1; i < p.length; i++) {
        const antes = p[i - 1]!;
        expect(p[i]!.de).toEqual(antes.tipo === 'TOQUE' ? antes.para : antes.de);
      }
      if (!p.at(-1)!.ok) {
        expect(['DESARME', 'FALTA']).toContain(l.tipo);
        expect(l.rota).toBeUndefined();
      }
    }
    // Roubar a bola na construção acontece, mas é a minoria.
    const perdidos = comPassos.filter((l) => !l.passos!.at(-1)!.ok).length;
    expect(perdidos).toBeGreaterThan(0);
    expect(perdidos).toBeLessThan(comPassos.length * 0.5);
  });

  it('as três escolhas aparecem, e o toque é a mais comum', () => {
    const conta = { TOQUE: 0, CONDUCAO: 0, DRIBLE: 0 };
    for (const l of lances(60, { t5: true })) for (const p of l.passos ?? []) conta[p.tipo]++;
    expect(conta.CONDUCAO).toBeGreaterThan(0);
    expect(conta.DRIBLE).toBeGreaterThan(0);
    expect(conta.TOQUE).toBeGreaterThan(conta.CONDUCAO);
    expect(conta.TOQUE).toBeGreaterThan(conta.DRIBLE);
  });

  it('quem tem mais Drible dribla mais', () => {
    const driblesDe = (dri: number) => {
      const m = escalacaoT4('CAP', 70);
      m.jogadores = m.jogadores.map((j) => ({ ...j, habilidades: { ...j.habilidades, DRI: dri } }));
      let d = 0, t = 0;
      for (let s = 1; s <= 60; s++)
        for (const l of simularPartidaT4({ ...entrada(s, { t5: true }), mandante: m }).lances)
          for (const p of l.passos ?? []) if (p.de.lado === 'mandante') (t++, p.tipo === 'DRIBLE' && d++);
      return d / t;
    };
    expect(driblesDe(90)).toBeGreaterThan(driblesDe(50) * 1.3);
  });

  it('a Postura puxa a escolha: a Ofensiva arrisca mais que a Defensiva', () => {
    const arrisca = (p: Postura) => {
      let a = 0, t = 0;
      for (const l of lances(60, { t5: true, postura: { mandante: p, visitante: 'EQUILIBRADA' } }))
        for (const x of l.passos ?? []) if (x.de.lado === 'mandante') (t++, x.tipo !== 'TOQUE' && a++);
      return a / t;
    };
    expect(arrisca('OFENSIVA')).toBeGreaterThan(arrisca('DEFENSIVA'));
  });

  it('a média de gols e de faltas continua a da T4 (±10%)', () => {
    const media = (t5: boolean) => {
      let g = 0, f = 0;
      for (let s = 1; s <= 300; s++) {
        const r = simularPartidaT4(entrada(s, t5 ? { t5: true } : {}));
        g += r.gols.mandante + r.gols.visitante;
        f += r.lances.filter((l) => l.tipo === 'FALTA').length;
      }
      return { g: g / 300, f: f / 300 };
    };
    const t4 = media(false), t5 = media(true);
    expect(t5.g).toBeGreaterThan(t4.g * 0.9);
    expect(t5.g).toBeLessThan(t4.g * 1.1);
    expect(t5.f).toBeGreaterThan(t4.f * 0.85);
    expect(t5.f).toBeLessThan(t4.f * 1.15);
  });

  it('tem mais lances que a T4: a bola roubada na construção também é jogada', () => {
    let a = 0, b = 0;
    for (let s = 1; s <= 50; s++) {
      a += simularPartidaT4(entrada(s)).lances.length;
      b += simularPartidaT4(entrada(s, { t5: true })).lances.length;
    }
    expect(b).toBeGreaterThan(a * 1.08);
  });
});
