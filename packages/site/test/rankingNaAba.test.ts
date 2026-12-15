import { describe, expect, it, vi } from 'vitest';
import { faseDoClassico, type LigaPublica, type PartidaNoCalendario } from '@liga/shared';

// Escudos e taças são desenhados em canvas, que não existe aqui.
vi.mock('../src/ui.js', async (original) => ({ ...(await original<typeof import('../src/ui.js')>()), escudoImg: () => '', taca: () => '' }));
// A página lê o <meta> do documento ao carregar.
vi.stubGlobal('document', { querySelector: () => null, documentElement: { dataset: {} } });
vi.stubGlobal('location', { hash: '#/jogos/copa' });
const { chaveDaCopa } = await import('../src/paginas/chave.js');

const ligaCom = (numero: number): LigaPublica =>
  ({
    temporada: { numero, status: 'EM_ANDAMENTO' },
    temporadas: [{ numero: numero - 1, tabela: faseDoClassico(numero).map(([a]) => ({ time: a })), serieB: { tabela: [] } }],
    calendario: faseDoClassico(numero).map(([a, b], k) => ({ id: k + 1, rodada: 101, fase: 'MATA_MATA', copa: 'CLASSICO', serie: 'A', apito: `2030-01-03T${12 + k}:00:00Z`, mandante: a, visitante: b, situacao: 'AGENDADA' }) as unknown as PartidaNoCalendario),
  }) as unknown as LigaPublica;

describe('Ranking da Copa em aba própria (ADR-0186)', () => {
  it.each([4, 5])('na T%i, a Chave abre primeiro e o Ranking fica fora dela, com atalho na Repescagem', (numero) => {
    const tela = String(chaveDaCopa(ligaCom(numero)));
    const [chave, ranking] = tela.split('data-painel="ranking"') as [string, string];
    expect(chave).toContain('subaba-painel ativa" role="tabpanel" id="painel-copa-chave"');
    expect(chave).not.toContain('id="ranking-da-copa"');
    expect(chave).toContain('data-abre-aba="ranking"');
    expect(chave).toContain('Semifinais');
    expect(ranking).toContain('id="ranking-da-copa"');
    expect(ranking).toContain(numero === 5 ? 'saldo de gols' : 'Fase de Liga da T3');
  });
});
