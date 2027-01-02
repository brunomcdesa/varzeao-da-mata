import { describe, expect, it } from 'vitest';
import { limiteDoProximoJogo, type LigaPublica } from '@liga/shared';
import { avisoDoJogadorForaDoMundial, avisoForaDoMundial, seloForaDoMundial } from '../src/foraDoMundial.js';

const trava = { times: ['CAP', 'ONC', 'TAT'], daSupercopa: ['CAP', 'TAT'], noMundial: ['CAP', 'ONC'], inscritosAte: '2026-12-29T20:30:00.000Z', apito: '2027-01-03T21:00:00.000Z' } satisfies LigaPublica['travaDaSupercopa'];
const l = { calendario: [], travaDaSupercopa: trava };
const depois = '2026-12-30T12:00:00.000Z';

describe('Quem não joga o Mundial (ADR-0241)', () => {
  it('o limite do Time travado é o do fim da Temporada anterior, mesmo sem jogo marcado (folga)', () => {
    expect(limiteDoProximoJogo([], 'ONC', trava)).toEqual({ ate: trava.inscritosAte, estreia: 'COPA', fora: 'MUNDIAL' });
    expect(limiteDoProximoJogo([], 'TAT', trava)?.fora).toBe('SUPERCOPA');
    expect(limiteDoProximoJogo([], 'CAP', trava)?.fora).toBe('MUNDIAL_E_SUPERCOPA');
    expect(limiteDoProximoJogo([], 'PRE', trava)).toBeNull();
  });

  it('a página do Jogador avisa só quem chegou depois, num Time travado', () => {
    expect(String(avisoDoJogadorForaDoMundial({ time: 'ONC', inscritoEm: depois }, l))).toContain('Não joga o Mundial:');
    expect(avisoDoJogadorForaDoMundial({ time: 'ONC', inscritoEm: '2026-12-01T12:00:00.000Z' }, l)).toBe('');
    expect(avisoDoJogadorForaDoMundial({ time: 'PRE', inscritoEm: depois }, l)).toBe('');
  });

  it('o Elenco tem o selo e a provável diz os nomes', () => {
    expect(String(seloForaDoMundial('MUNDIAL'))).toContain('Não joga o Mundial');
    const um = String(avisoForaDoMundial([{ username: 'zeca', apelido: null }] as never, 'MUNDIAL'));
    expect(um).toContain('Não joga o Mundial:</strong> @zeca. Chegou');
    const dois = String(avisoForaDoMundial([{ username: 'zeca', apelido: null }, { username: 'tico', apelido: 'Tico' }] as never, 'MUNDIAL_E_SUPERCOPA'));
    expect(dois).toContain('Não jogam o Mundial nem a Supercopa:</strong> @zeca e Tico. Chegaram');
  });
});
