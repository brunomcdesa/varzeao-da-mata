import { describe, expect, it } from 'vitest';
import { MARCA_DO_MURAL_DE_IDEIAS } from '@liga/shared';
import { coletarComentarios, type ContextoDoJob } from '../src/jobs.js';
import { legendaDasNovidadesT4 } from '../src/programados.js';
import { bancoDeTeste } from './banco-de-teste.js';

describe('mural de ideias (ADR-0196)', () => {
  it('a coleta não lê os comentários do Reels de ideias', async () => {
    const banco = await bancoDeTeste();
    const lidos: string[] = [];
    const ig = {
      midiasDesde: async () => [
        { id: 'ideias', timestamp: '', caption: legendaDasNovidadesT4('novidades-t4-ideias') },
        { id: 'outro', timestamp: '', caption: 'Resumo' },
      ],
      comentarios: async (id: string) => (lidos.push(id), []),
    };
    await coletarComentarios({ banco, ig, log: () => {} } as unknown as ContextoDoJob);
    expect(legendaDasNovidadesT4('novidades-t4-ideias').startsWith(MARCA_DO_MURAL_DE_IDEIAS)).toBe(true);
    expect(lidos).toEqual(['outro']);
    await banco.fechar();
  });
});
