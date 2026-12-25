import { describe, expect, it } from 'vitest';
import { MARCA_DO_MURAL_DE_IDEIAS } from '@liga/shared';
import { coletarComentarios, type ContextoDoJob } from '../src/jobs.js';
import { legendaDasNovidadesT4 } from '../src/programados.js';
import { lerMuralDeIdeias, tabelaDoMural } from '../src/muralDeIdeias.js';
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
  }, 30_000);

  it('lê as ideias do Reels de ideias com curtidas, sem a conta da Liga, mais curtidas primeiro', async () => {
    const ig = {
      midiasDesde: async () => [
        { id: 'outro', timestamp: '2026-12-17T10:00:00Z', caption: 'Resumo' },
        { id: 'ideias', timestamp: '2026-12-16T10:00:00Z', permalink: 'https://ig/p/x', caption: legendaDasNovidadesT4('novidades-t4-ideias') },
      ],
      comentariosCrus: async (id: string) => {
        expect(id).toBe('ideias');
        const resposta = { id: 'r1', text: 'Apoio | muito', timestamp: '2026-12-16T12:00:00Z', from: { id: '3', username: 'bia' }, like_count: 1 };
        const daLiga = { id: 'r2', text: 'Boa!', timestamp: '2026-12-16T12:30:00Z', from: { id: '9', username: 'VarzeaoDaMata' } };
        return [
          { id: 'c1', text: 'Pênaltis\nno fim', timestamp: '2026-12-16T11:00:00Z', from: { id: '1', username: 'ana' }, like_count: 2, replies: { data: [resposta, daLiga] } },
          resposta,
          daLiga,
          { id: 'c2', text: 'Copa das Regiões', timestamp: '2026-12-16T11:30:00Z', username: 'caio', like_count: 5 },
          { id: 'c3', text: '  ', timestamp: '2026-12-16T11:40:00Z', username: 'dani' },
        ];
      },
    };
    const mural = await lerMuralDeIdeias(ig, { desde: new Date('2026-12-13T00:00:00Z'), contaDaLiga: 'varzeaodamata' });
    expect(mural?.ideias.map((i) => [i.usuario, i.curtidas, i.resposta])).toEqual([['caio', 5, false], ['ana', 2, false], ['bia', 1, true]]);
    const tabela = tabelaDoMural(mural!);
    expect(tabela).toContain('| Pênaltis no fim | @ana | 2 | nova |');
    expect(tabela).toContain('| Apoio \\| muito (resposta) | @bia | 1 | nova |');
  });

  it('sem o Reels de ideias, não há mural', async () => {
    const ig = { midiasDesde: async () => [{ id: 'outro', timestamp: '', caption: 'Resumo' }], comentariosCrus: async () => [] };
    expect(await lerMuralDeIdeias(ig, { desde: new Date(0) })).toBeNull();
  });
});
