import { describe, expect, it } from 'vitest';
import { COR_DO_EFEITO } from '../src/comemoracoesT4.js';
import { CAIXA_DO_PRESENTE, QUADROS_DO_PRESENTE } from '../src/presente.js';
import { GORRO, gradeDaT4, gradeDoBoneco, quadroDaComemoracao, vestir } from '../src/sprites.js';

describe('Abrir presente (ADR-0177)', () => {
  it('anda pelos 4 quadros, com o efeito de cada um, e o último segura', () => {
    const quadros = [0, 0.2, 0.4, 0.8, 1].map((f) => quadroDaComemoracao('PRESENTE', f));
    expect(quadros.map((q) => q.pose)).toEqual([0, 1, 2, 3, 3].map((i) => `T4_PRESENTE_${i}`));
    expect(quadros.map((q) => q.efeito)).toEqual([0, 1, 2, 3, 3].map((i) => QUADROS_DO_PRESENTE[i]));
  });
  it('as grades têm 12 × 16 o efeito usa só cores conhecidas e a taça cabe na área da Loja', () => {
    const b = CAIXA_DO_PRESENTE;
    for (const [i, q] of QUADROS_DO_PRESENTE.entries()) {
      const g = gradeDaT4(`T4_PRESENTE_${i}`)!;
      expect(g).toHaveLength(16);
      expect(g.every((l) => l.length === 12)).toBe(true);
      for (const [x, y, cor] of q.frente) {
        expect(COR_DO_EFEITO[cor], cor).toBeDefined();
        if (i === 3) expect(x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h, `${i}: ${x},${y}`).toBe(true);
      }
    }
  });
  it('o Item liga a comemoração e o Gorro de Natal continua na cabeça nos 4 quadros', () => {
    const v = vestir({ COMEMORACAO: 'COMEMORACAO_PRESENTE', CHAPEU: 'CHAPEU_GORRO_NATAL' }, false);
    expect(v.comemoracao).toBe('PRESENTE');
    const visual = { camisa: '#111111', detalhe: '#222222', calcao: '#333333', meiao: '#444444', pele: '#555555', cabelo: '#666666', ...v };
    for (let i = 0; i < 4; i++) expect(gradeDoBoneco(`T4_PRESENTE_${i}`, visual)[2]).toContain(GORRO.FRENTE[2]!.replaceAll('.', ''));
  });
});
