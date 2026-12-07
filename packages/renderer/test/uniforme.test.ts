import { describe, expect, it } from 'vitest';
import { IDENTIDADE, uniformePadrao, type UniformeDoTime } from '@liga/shared';
import { visualDoJogador } from '../src/desenho.js';
import { comModelo } from '../src/sprites.js';

const FRENTE = [
  '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHSSSSHK..', '..KSKSSKSK..', '..KSSSSSSK..', '...KSSSSK...',
  '..KCCCCCCK..', '.KCCCccCCCK.', '.KSCCccCCSK.', '.KSKCCCCKSK.', '..KKBBBBKK..', '...KBBBBK...',
  '...KMKKMK...', '...KMKKMK...', '...KKKKKK...',
];
const COSTAS = FRENTE;

describe('Uniforme montado no boneco (ADR-0153)', () => {
  it('cada modelo repinta só a camisa; a Clássica é a de sempre', () => {
    expect(comModelo(FRENTE, 'CLASSICA', 'FRENTE_PARADO')).toBe(FRENTE);
    expect(comModelo(FRENTE, 'LISA', 'FRENTE_PARADO')[8]).toBe('.KCCCCCCCCK.');
    expect(comModelo(FRENTE, 'LISTRAS_VERTICAIS', 'FRENTE_PARADO')[8]).toBe('.KcCcCcCcCK.');
    expect(comModelo(FRENTE, 'MEIO_A_MEIO', 'FRENTE_PARADO')[8]).toBe('.KCCCCccccK.');
    expect(comModelo(FRENTE, 'LISTRAS_HORIZONTAIS', 'FRENTE_PARADO').slice(7, 9)).toEqual(['..KCCCCCCK..', '.KccccccccK.']);
    for (const m of ['LISA', 'LISTRAS_VERTICAIS', 'FAIXA_DIAGONAL', 'MANGAS'] as const) {
      const g = comModelo(FRENTE, m, 'FRENTE_PARADO');
      expect([...g.slice(0, 7), ...g.slice(11)]).toEqual([...FRENTE.slice(0, 7), ...FRENTE.slice(11)]);
    }
  });
  it('de costas com número, o miolo fica liso e o desenho só nas mangas', () => {
    const g = comModelo(COSTAS, 'LISTRAS_VERTICAIS', 'COSTAS_PARADO', true);
    expect(g[8]).toBe('.KcCCCCCCCK.');
  });
  it('a linha veste o Uniforme 1; o goleiro, a cor dele lisa com a luva na principal', () => {
    const u: UniformeDoTime = {
      uniforme1: { modelo: 'FAIXA_DIAGONAL', camisa: IDENTIDADE.ONC.primaria, detalhe: '#1A1A1A', calcao: '#1A1A1A', meiao: '#F2C705' },
      uniforme2: null,
      goleiro: '#2E8B57',
    };
    expect(visualDoJogador('ONC', 'ATA', '@x', u)).toMatchObject({ camisa: IDENTIDADE.ONC.primaria, detalhe: '#1A1A1A', modelo: 'FAIXA_DIAGONAL' });
    expect(visualDoJogador('ONC', 'GOL', '@x', u)).toMatchObject({ camisa: '#2E8B57', detalhe: IDENTIDADE.ONC.primaria, modelo: 'LISA' });
    // Sem uniforme montado, igual a antes.
    const antes = visualDoJogador('ONC', 'ATA', '@x');
    expect(visualDoJogador('ONC', 'ATA', '@x', null)).toEqual(antes);
    expect(visualDoJogador('ONC', 'ATA', '@x', uniformePadrao('ONC'))).toMatchObject({ camisa: antes.camisa, detalhe: antes.detalhe, calcao: antes.calcao, meiao: antes.meiao });
  });
});
