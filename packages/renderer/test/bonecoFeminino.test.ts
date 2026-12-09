import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfil, type Escalacao, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida, type Lado } from '@liga/sim';
import { Timeline } from '../src/timeline.js';
import { Roteiro } from '../src/roteiro.js';
import { aPosicao, comPreposicao, falaDaTroca, montarNarracao, resolverApelidos } from '../src/narracao.js';
import { ALTURA_SPRITE, LARGURA_SPRITE, TODAS_AS_POSES, gradeDaPose, gradeDoBoneco, type Visual } from '../src/sprites.js';

const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const esc = (time: TimeId): Escalacao => ({
  time,
  jogadores: ORDEM.map((posicao, i) => ({ jogadorId: `${time}-${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfil(posicao, 70) })),
});
const e = { mandante: esc('CAP'), visitante: esc('ONC') };
const timeline = (seed: number) => new Timeline(simularPartida({ ...e, seed, fase: 'LIGA' }), e);
const todasFemininas: Record<Lado, boolean[]> = { mandante: ORDEM.map(() => true), visitante: ORDEM.map(() => true) };

describe('Boneco feminino na narração (ADR-0156)', () => {
  it('Posição no feminino: "a goleira", "a zagueira", "a meia", "a atacante"', () => {
    expect(aPosicao('GOL', true)).toBe('a goleira');
    expect(aPosicao('ZAG', true)).toBe('a zagueira');
    expect(aPosicao('MEI', true)).toBe('a meia');
    expect(aPosicao('ATA', true)).toBe('a atacante');
    expect(aPosicao('GOL')).toBe('o goleiro');
  });

  it('preposição concorda com o artigo: da, na, pra', () => {
    expect(comPreposicao('a goleira', 'do')).toBe('da goleira');
    expect(comPreposicao('a zagueira da Onça', 'no')).toBe('na zagueira da Onça');
    expect(comPreposicao('a atacante', 'pro')).toBe('pra atacante');
    expect(comPreposicao('o goleiro', 'do')).toBe('do goleiro');
  });

  it('com todas as Jogadoras femininas, nenhuma fala usa a Posição no masculino', () => {
    let femininas = 0;
    for (let seed = 1; seed <= 25; seed++) {
      for (const f of montarNarracao(new Roteiro(timeline(seed)), undefined, { femininas: todasFemininas })) {
        expect(f.texto, `seed ${seed}`).not.toMatch(/\b(goleiro|zagueiro)\b|\b[oO] (meia|atacante)\b|\b(do|no|pro) (meia|atacante)\b/);
        if (/\b(a goleira|a zagueira|a meia|a atacante)\b/i.test(f.texto)) femininas++;
      }
    }
    expect(femininas).toBeGreaterThan(10);
  });

  it('sem femininas, a narração fica igual à de antes', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const r = new Roteiro(timeline(seed));
      const antes = montarNarracao(r).map((f) => f.texto);
      const vazio = montarNarracao(r, undefined, { femininas: { mandante: [], visitante: [] } }).map((f) => f.texto);
      expect(vazio).toEqual(antes);
    }
  });

  it('apelido: "Bia, a zagueira," na primeira vez quando o Time já foi dito', () => {
    const texto = resolverApelidos('Cortou \u0001mandante.1.P.\u0002!', new Set(), () => ({ nome: 'Bia', posicao: 'zagueira', time: 'do Capivara', feminina: true }));
    expect(texto).toBe('Cortou Bia, a zagueira!');
  });

  it('troca: "entra a meia, pra jogar de zagueira"', () => {
    const texto = falaDaTroca(
      [{ lado: 'mandante', lugar: 1, saiu: 1, ocupante: 7, foraDePosicao: true } as never],
      { mandante: { ...e.mandante, banco: [{ jogadorId: 'b', posicao: 'MEI', ovr: 70, habilidades: habilidadesDoPerfil('MEI', 70) }] }, visitante: e.visitante },
      () => 'CAP',
      (_l, o, pos) => aPosicao(pos, o === 7),
      (_l, o) => o === 7,
    );
    expect(texto).toMatch(/entra a meia, pra jogar de zagueira/);
  });
});

describe('Boneco feminino no desenho (ADR-0156)', () => {
  const base: Visual = { camisa: '#E8A820', detalhe: '#1E5A28', calcao: '#1E5A28', meiao: '#E8A820', pele: '#C68B59', cabelo: '#4A2E19' };

  it('toda pose continua 12×16, com ou sem os penteados novos', () => {
    for (const boneco of ['MASCULINO', 'FEMININO'] as const)
      for (const penteado of ['CURTO', 'RABO', 'SOLTO', 'TRANCADO'] as const)
        for (const pose of TODAS_AS_POSES) {
          const g = gradeDoBoneco(pose, { ...base, boneco, penteado });
          expect(g, `${boneco} ${penteado} ${pose}`).toHaveLength(ALTURA_SPRITE);
          for (const l of g) expect(l, `${boneco} ${penteado} ${pose}`).toHaveLength(LARGURA_SPRITE);
        }
  });

  it('o feminino tem silhueta própria de frente, de costas e de lado; o mergulho é o mesmo', () => {
    for (const pose of ['FRENTE_PARADO', 'COSTAS_PARADO', 'LADO_PARADO', 'FRENTE_COMEMORA'] as const) expect(gradeDaPose(pose, 'FEMININO')).not.toEqual(gradeDaPose(pose, 'MASCULINO'));
    expect(gradeDaPose('MERGULHO', 'FEMININO')).toEqual(gradeDaPose('MERGULHO', 'MASCULINO'));
    expect(gradeDaPose('FRENTE_PARADO', undefined)).toEqual(gradeDaPose('FRENTE_PARADO', 'MASCULINO'));
  });

  it('o rosto feminino tem boca e cílios; a Barba não aparece no feminino', () => {
    const f = gradeDoBoneco('FRENTE_PARADO', { ...base, boneco: 'FEMININO', barba: 'CHEIA' });
    expect(f.join('')).toContain('u');
    expect(f[3]).toBe('..KHKSSKHK..');
    const m = gradeDoBoneco('FRENTE_PARADO', { ...base, barba: 'CHEIA' });
    expect(m.join('')).not.toContain('u');
    expect(m).not.toEqual(gradeDoBoneco('FRENTE_PARADO', base));
  });

  it('penteados compridos mudam o cabelo de frente, de costas e de lado', () => {
    for (const penteado of ['RABO', 'SOLTO', 'TRANCADO'] as const)
      for (const pose of ['FRENTE_PARADO', 'COSTAS_PARADO', 'LADO_PARADO'] as const)
        expect(gradeDoBoneco(pose, { ...base, penteado }), `${penteado} ${pose}`).not.toEqual(gradeDoBoneco(pose, base));
  });

  it('o Coque grátis saiu (ADR-0156): quem gravou desenha como o Curto; o Coque da Loja continua', () => {
    for (const pose of ['FRENTE_PARADO', 'COSTAS_PARADO', 'LADO_PARADO'] as const) {
      expect(gradeDoBoneco(pose, { ...base, penteado: 'COQUE' as never })).toEqual(gradeDoBoneco(pose, base));
      expect(gradeDoBoneco(pose, { ...base, corte: 'COQUE' })).not.toEqual(gradeDoBoneco(pose, base));
    }
  });
});
