import { describe, expect, it } from 'vitest';
import { ITENS_DA_T4_2, PRECO_DO_ITEM, TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import { QUADROS_DO_BICHO } from '../src/comemoracoesT4.js';
import { gradeDaT4, quadroDaComemoracao, vestir } from '../src/sprites.js';

describe('Segunda fase da Loja da T4 (ADR-0155)', () => {
  it('as 4 comemorações novas andam pelos 4 quadros e o último segura', () => {
    for (const c of ['CORACAO', 'SILENCIO', 'CONTINENCIA', 'ARQUEIRO'] as const) {
      const poses = [0, 0.2, 0.5, 0.9, 1].map((f) => quadroDaComemoracao(c, f).pose);
      expect(poses).toEqual([`T4_${c}_0`, `T4_${c}_1`, `T4_${c}_2`, `T4_${c}_3`, `T4_${c}_3`]);
      for (const p of poses) expect(gradeDaT4(p)).toHaveLength(16);
    }
  });
  it('Imitar o bicho: todo Time da Liga tem gesto e efeito; Time sem gesto comemora de braços para cima', () => {
    for (const t of [...TIMES_FUNDADORES, ...TIMES_NOVOS]) {
      const q = quadroDaComemoracao('BICHO', 0.9, t);
      expect(q.pose, t).toBe(`T4_BICHO_${t}_2`);
      expect(q.efeito, t).toBe(QUADROS_DO_BICHO[t]![2]);
      expect(gradeDaT4(q.pose)!.every((l) => l.length === 12)).toBe(true);
    }
    expect(quadroDaComemoracao('BICHO', 0.9, 'QUA').pose).toBe('FRENTE_COMEMORA');
    expect(quadroDaComemoracao('BICHO', 0.9).pose).toBe('FRENTE_COMEMORA');
  });
  it('Rastro de fogo e os Itens de Conquista são épicos (200 Moedas)', () => {
    expect(vestir({ RASTRO: 'RASTRO_FOGO' }, false).rastroDeFogo).toBe(true);
    expect(PRECO_DO_ITEM.EPICO).toBe(200);
    const epicos = ITENS_DA_T4_2.filter((i) => i.raridade === 'EPICO').map((i) => i.codigo);
    expect(epicos).toEqual(['RASTRO_FOGO', 'CHUTEIRA_ARTILHEIRO', 'FAIXA_CAMPEAO', 'LUVA_MURALHA']);
    expect(ITENS_DA_T4_2.every((i) => i.fase === 4)).toBe(true);
  });
});
