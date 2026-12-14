import { describe, expect, it } from 'vitest';
import { ITENS_DA_T4 } from '@liga/shared';
import { comBarba, comChapeu, comCorte, comItens, comVestuario, vestir } from '../src/sprites.js';
import { GRADES_DO_TECNICO, vestirTecnico } from '../src/tecnico.js';

const FRENTE = [
  '....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHSSSSHK..', '..KSKSSKSK..', '..KSSSSSSK..', '...KSSSSK...',
  '..KCCCCCCK..', '.KCCCccCCCK.', '.KSCCccCCSK.', '.KSKCCCCKSK.', '..KKBBBBKK..', '...KBBBBK...',
  '...KMKKMK...', '...KMKKMK...', '...KKKKKK...',
];

describe('Itens da abertura da T4 no boneco (ADR-0154)', () => {
  it('cortes e barbas novos mexem só na cabeça', () => {
    for (const c of ['MOICANO', 'BLACK_POWER', 'COQUE', 'MULLET', 'DREADS'] as const) {
      const g = comCorte(FRENTE, c, 'FRENTE_PARADO');
      expect(g.slice(8), c).toEqual(FRENTE.slice(8));
      expect(g.join(''), c).not.toBe(FRENTE.join(''));
    }
    expect(comCorte(FRENTE, 'MOICANO', 'FRENTE_PARADO')[0]).toBe('....KHHK....');
    expect(comBarba(FRENTE, 'COSTELETA', 'FRENTE_PARADO')[4]).toBe('..KHKSSKHK..');
    expect(comBarba(FRENTE, 'POR_FAZER', 'FRENTE_PARADO')[6]).toBe('...KhhhhK...');
  });
  it('cabelo pintado troca a cor do cabelo; segunda pele pinta os braços', () => {
    expect(vestir({ TINTA: 'TINTA_ROSA' }, false).cabelo).toBe('#F06AB0');
    const g = comItens(FRENTE, { MANGA: '#1E1E1E' }, 'FRENTE_PARADO');
    expect(g[9]).toBe('.KVCCccCCVK.');
    expect(g.slice(0, 7)).toEqual(FRENTE.slice(0, 7));
  });
  it('meião arriado, calça e cordão', () => {
    expect(comVestuario(FRENTE, { meiaoArriado: true }, 'FRENTE_PARADO')[13]).toBe('...KSKKSK...');
    expect(comVestuario(FRENTE, { calca: true }, 'FRENTE_PARADO').slice(13, 15)).toEqual(['...KBKKBK...', '...KBKKBK...']);
    expect(comVestuario(FRENTE, { cordao: true }, 'FRENTE_PARADO')[8]).toBe('.KCCCOOCCCK.');
  });
  it('chuteira bicolor alterna as cores; boné de goleiro e calça só no goleiro', () => {
    const g = comItens(FRENTE, { CHUTEIRA: '#F06AB0' }, 'FRENTE_PARADO', { CHUTEIRA: '#1E1E1E' });
    expect(g[15]).toMatch(/P.*Q/);
    expect(comChapeu(FRENTE, 'BONE_GOLEIRO', 'FRENTE_PARADO')[2]).toBe('.KzzzzzzzzK.');
    expect(vestir({ CHAPEU: 'CHAPEU_BONE_GOLEIRO', CALCA: 'CALCA_COMPRIDA' }, false)).not.toHaveProperty('chapeu');
    expect(vestir({ CHAPEU: 'CHAPEU_BONE_GOLEIRO', CALCA: 'CALCA_COMPRIDA' }, true)).toMatchObject({ chapeu: 'BONE_GOLEIRO', calca: true });
  });
  it('o Técnico usa chapéu de palha, viseira, agasalho retrô e o que leva na mão', () => {
    const p = vestirTecnico(GRADES_DO_TECNICO.PARADO, 'PARADO', { BONE: 'BONE_PALHA', ROUPA: 'ROUPA_RETRO', MAO: 'MAO_CAFE' });
    expect(p[2]).toBe('KKXXxxxXXXKK');
    expect(p[8]).toContain('r');
    expect(p[9]![11]).toBe('R');
    // Com prancheta, o café vai para a outra mão.
    expect(vestirTecnico(GRADES_DO_TECNICO.PARADO, 'PARADO', { MAO: 'MAO_CAFE', PRANCHETA: 'PRANCHETA_TATICA' })[9]![0]).toBe('R');
  });
  it('o catálogo da abertura da T4 entra na fase 3', () => {
    expect(ITENS_DA_T4.every((i) => i.fase === 3)).toBe(true);
    expect(ITENS_DA_T4.find((i) => i.codigo === 'FAIXA_T4')?.ateFase).toBe(4);
  });
});
