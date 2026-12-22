import { describe, expect, it } from 'vitest';
import { ITENS_DA_T5, PRECO_DO_ITEM } from '@liga/shared';
import { COR_DO_EFEITO } from '../src/comemoracoesT4.js';
import { CAIXA_DA_T5, QUADROS_DA_T5, type ComemoracaoDaT5 } from '../src/comemoracoesT5.js';
import { gradeDoBoneco, quadroDaComemoracao, vestir, type Pose, type Visual } from '../src/sprites.js';
import { DESENHO_DA_BEIRA } from '../src/tecnico.js';

const base: Visual = { camisa: '#111111', detalhe: '#222222', calcao: '#333333', meiao: '#444444', pele: '#555555', cabelo: '#666666' };
const COMEMORA = Object.keys(QUADROS_DA_T5) as ComemoracaoDaT5[];

describe('Loja da T5 (ADR-0194)', () => {
  it('preços: verão, Faixa e cooler básicos; guarda-sol, surfe e selfie raros; frio, meditação e Coroa épicos', () => {
    const de = (p: number) => ITENS_DA_T5.filter((i) => PRECO_DO_ITEM[i.raridade] === p).map((i) => i.codigo);
    expect(de(20)).toEqual(['ROSTO_OCULOS', 'ROSTO_PROTETOR', 'CHAPEU_PESCADOR', 'FAIXA_T5', 'BEIRA_COOLER']);
    expect(de(100)).toEqual(['BEIRA_GUARDA_SOL', 'COMEMORACAO_BOXE', 'COMEMORACAO_PEIXINHO', 'COMEMORACAO_SURFE', 'COMEMORACAO_SELFIE']);
    expect(de(200)).toEqual(['COMEMORACAO_FRIO', 'COMEMORACAO_MEDITACAO', 'COMEMORACAO_TROVAO', 'COMEMORACAO_ROBO', 'CHAPEU_COROA']);
  });

  it('cada comemoração anda por 6 quadros e o último segura', () => {
    for (const c of COMEMORA) {
      expect([0, 0.2, 0.35, 0.55, 0.7, 0.9, 1].map((f) => quadroDaComemoracao(c, f).pose)).toEqual([0, 1, 2, 3, 4, 5, 5].map((i) => `T4_${c}_${i}`));
    }
    expect(quadroDaComemoracao('MEDITACAO', 1).pulo).toBeGreaterThan(quadroDaComemoracao('MEDITACAO', 0).pulo);
  });

  it('as grades têm 12 × 16 nos dois Bonecos, com cores conhecidas e tudo dentro da área da Loja', () => {
    for (const c of COMEMORA) {
      const b = CAIXA_DA_T5[c];
      QUADROS_DA_T5[c].forEach((q, i) => {
        for (const boneco of ['MASCULINO', 'FEMININO'] as const) {
          const g = gradeDoBoneco(`T4_${c}_${i}`, { ...base, boneco });
          expect(g, `${c} ${i}`).toHaveLength(16);
          expect(g.every((l) => l.length === 12), `${c} ${i}: ${g.join('/')}`).toBe(true);
          // No Peixinho, o 4º quadro é só a água: o boneco está no fundo.
          if (`${c}_${i}` !== 'PEIXINHO_3') expect(g.join('')).toContain('C');
        }
        for (const [x, y, cor] of [...q.atras, ...q.frente]) {
          expect(COR_DO_EFEITO[cor], cor).toBeDefined();
          const yy = y - (q.pulo ?? 0);
          expect(x >= b.x && x < b.x + b.w && yy >= b.y && yy < b.y + b.h, `${c} ${i}: ${x},${yy}`).toBe(true);
        }
      });
    }
  });

  it('gestos reais (ADR-0212): cabelo, barba e chapéu acompanham a cabeça e somem na lata e na água', () => {
    const vestido = { ...base, corte: 'BLACK_POWER', barba: 'CHEIA', chapeu: 'PESCADOR', rosto: 'OCULOS', itens: { FAIXA: '#777777' } } as Visual;
    const semNada = (pose: Pose) => gradeDoBoneco(pose, base).join('/');
    for (const pose of ['T4_ROBO_2', 'T4_ROBO_5', 'T4_PEIXINHO_1', 'T4_PEIXINHO_2', 'T4_PEIXINHO_3'] as const) expect(gradeDoBoneco(pose, vestido).join('/'), pose).toBe(semNada(pose));
    // Agachado (2), sentado (5) e na água (4): o chapéu desce junto.
    for (const [pose, desce] of [['T4_TROVAO_0', 2], ['T4_BOXE_5', 5], ['T4_PEIXINHO_4', 4]] as const) {
      const g = gradeDoBoneco(pose, vestido);
      expect(g.slice(0, desce).every((l) => l === '............'), pose).toBe(true);
      expect(g.slice(desce, desce + 3).join(''), pose).toContain('xxxx');
    }
    expect(gradeDoBoneco('T4_TROVAO_2', vestido).join('')).not.toContain('j');
  });

  it('óculos, protetor, chapéu de pescador e Coroa aparecem de frente e de lado; de costas, só os da cabeça', () => {
    const com = (encaixe: 'ROSTO' | 'CHAPEU', codigo: string, pose: Pose) => gradeDoBoneco(pose, { ...base, ...vestir({ [encaixe]: codigo }, false) }).join('');
    const sem = (pose: Pose) => gradeDoBoneco(pose, base).join('');
    for (const pose of ['FRENTE_PARADO', 'FRENTE_COMEMORA', 'LADO_CORRE_A'] as const) {
      expect(com('ROSTO', 'ROSTO_OCULOS', pose)).toContain('j');
      expect(com('ROSTO', 'ROSTO_PROTETOR', pose)).toContain('w');
      expect(com('CHAPEU', 'CHAPEU_PESCADOR', pose)).toContain('xxxx');
      expect(com('CHAPEU', 'CHAPEU_COROA', pose)).toContain('OR');
    }
    expect(com('ROSTO', 'ROSTO_OCULOS', 'COSTAS_PARADO')).toBe(sem('COSTAS_PARADO'));
    expect(com('CHAPEU', 'CHAPEU_PESCADOR', 'COSTAS_PARADO')).toContain('xxxx');
  });

  it('o guarda-sol e o cooler têm linhas do mesmo tamanho', () => {
    for (const d of Object.values(DESENHO_DA_BEIRA)) expect(new Set(d.map((l) => l.length)).size).toBe(1);
  });
});
