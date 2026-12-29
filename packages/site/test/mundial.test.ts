import { describe, expect, it, vi } from 'vitest';
import type { LigaPublica, MundialPublico, PartidaNoCalendario, TimeId } from '@liga/shared';
import { abaDosJogos } from '../src/abaDosJogos.js';
import { contaDosPontos, desempate, fasesDoMundial } from '../src/mundial.js';

vi.mock('../src/ui.js', async (original) => ({ ...(await original<typeof import('../src/ui.js')>()), escudoImg: () => '', taca: () => '' }));
vi.stubGlobal('document', { querySelector: () => null, documentElement: { dataset: {} } });
vi.stubGlobal('location', { hash: '#/jogos/mundial' });
const { chaveDoMundialDaMata } = await import('../src/paginas/mundial.js');

/** O ciclo da T1 à T4 com o 1º ao 6º já definidos. */
const ranking: MundialPublico['ranking'] = [
  { time: 'JAC', pontos: 6, recente: 42, titulos: [{ tipo: 'COPA', temporada: 3 }, { tipo: 'COPA', temporada: 4 }] },
  { time: 'PRE', pontos: 4, recente: 41, titulos: [{ tipo: 'SUPERCOPA', temporada: 4 }] },
  { time: 'BOT', pontos: 3, recente: 33, titulos: [{ tipo: 'A', temporada: 3 }] },
  { time: 'ARA', pontos: 3, recente: 23, titulos: [{ tipo: 'A', temporada: 2 }] },
  { time: 'ONC', pontos: 3, recente: 13, titulos: [{ tipo: 'A', temporada: 1 }] },
  { time: 'TUC', pontos: 2, recente: 33, titulos: [{ tipo: 'B', temporada: 3 }] },
];
const completo: MundialPublico = { edicao: 1, temporada: 5, ranking, emAberto: [], porVir: [] };
const parcial: MundialPublico = { ...completo, emAberto: [{ tipo: 'A', temporada: 4 }, { tipo: 'B', temporada: 4 }] };
const jogo = (id: number, rodada: number, mandante: TimeId, visitante: TimeId, vence?: TimeId): PartidaNoCalendario =>
  ({ id, rodada, fase: 'MATA_MATA', apito: '2020-01-01T21:00:00Z', mandante, visitante, situacao: vence ? 'ENCERRADA' : 'AGENDADA', ...(vence ? { classificado: vence, placar: { mandante: 1, visitante: 0 } } : {}) }) as PartidaNoCalendario;
const liga = (mundial: MundialPublico | undefined, calendario: PartidaNoCalendario[] = []) => ({ temporada: { numero: 5 }, rodadas: [], calendario, ...(mundial ? { mundial } : {}) }) as unknown as LigaPublica;
const lados = (m: MundialPublico, c: PartidaNoCalendario[] = []) => fasesDoMundial(liga(m, c), m).map((f) => f.jogos.map((j) => [j.a, j.b].map((x) => (x.tipo === 'TIME' ? x.time : x.tipo))));

describe('Chave do Mundial da Mata no site (ADR-0232)', () => {
  it('com 6 Times, os 2 primeiros têm folga e já aparecem na Semifinal', () => {
    expect(lados(completo)).toEqual([
      [['JAC', 'FOLGA'], ['ARA', 'ONC'], ['PRE', 'FOLGA'], ['BOT', 'TUC']],
      [['JAC', 'VENCEDOR'], ['PRE', 'VENCEDOR']],
      [['VENCEDOR', 'VENCEDOR']],
    ]);
  });

  it('com Título em aberto, a vaga aparece no lugar da folga e ninguém avança', () => {
    expect(lados(parcial)[0]).toEqual([['JAC', 'EM_ABERTO'], ['ARA', 'ONC'], ['PRE', 'EM_ABERTO'], ['BOT', 'TUC']]);
    expect(lados(parcial)[1]).toEqual([['VENCEDOR', 'VENCEDOR'], ['VENCEDOR', 'VENCEDOR']]);
  });

  it('no meio do ciclo, a corrida para o próximo: vaga em aberto em vez de folga, sem jogos do Mundial que passou', () => {
    const corrida: MundialPublico = { edicao: 2, temporada: 9, ranking: ranking.slice(0, 5), emAberto: [], porVir: [7, 8] };
    expect(lados(corrida)[0]).toEqual([['JAC', 'EM_ABERTO'], ['ARA', 'ONC'], ['PRE', 'EM_ABERTO'], ['BOT', 'EM_ABERTO']]);
    expect(lados({ ...corrida, ranking: ranking.slice(0, 1) })[0]).toEqual([['JAC', 'EM_ABERTO'], ['EM_ABERTO', 'EM_ABERTO']]);
    expect(fasesDoMundial(liga(corrida, [jogo(1, 93, 'ARA', 'ONC', 'ONC')]), corrida)[0]!.jogos[1]!.vencedor).toBeNull();
    const tela = String(chaveDoMundialDaMata({ ...liga(completo), proximoMundial: corrida } as LigaPublica));
    expect(tela).toContain('data-aba="proximo"');
    expect(tela).toContain('Ainda faltam os Títulos da T7 e da T8.');
    expect(tela).toContain('Campeões da T7 e da T8');
    expect(String(chaveDoMundialDaMata(liga(completo)))).not.toContain('data-aba="proximo"');
  });

  it('os vencedores sobem até o campeão', () => {
    const c = [jogo(1, 93, 'ARA', 'ONC', 'ONC'), jogo(2, 93, 'BOT', 'TUC', 'BOT'), jogo(3, 92, 'JAC', 'ONC', 'ONC'), jogo(4, 92, 'PRE', 'BOT', 'PRE'), jogo(5, 91, 'PRE', 'ONC', 'ONC')];
    const fases = fasesDoMundial(liga(completo, c), completo);
    expect(fases.at(-1)!.jogos[0]).toMatchObject({ partida: { id: 5 }, vencedor: { time: 'ONC', posicao: 5 } });
  });

  it('o jogo ao vivo não conta quem passou', () => {
    const vivo = { ...jogo(1, 93, 'ARA', 'ONC', 'ONC'), apito: new Date(Date.now() - 60_000).toISOString() };
    expect(fasesDoMundial(liga(completo, [vivo]), completo)[0]!.jogos[1]!.vencedor).toBeNull();
  });

  it('explica os pontos e o desempate', () => {
    expect(contaDosPontos(ranking[0]!)).toBe('Copa da T3 (3) + Copa da T4 (3)');
    expect(contaDosPontos(ranking[4]!)).toBe('Liga da T1 (3)');
    expect(desempate(completo, 0)).toBeNull();
    expect(desempate(completo, 2)).toBe('RECENTE');
    const tela = String(chaveDoMundialDaMata(liga(parcial)));
    expect(tela).toContain('Chave parcial');
    expect(tela).toContain('Faltam os campeões da Série A e da Série B da T4');
    expect(tela).toContain('Por que está assim?');
    expect(tela).toContain('tem o Título mais recente');
    expect(String(chaveDoMundialDaMata(liga(completo)))).toContain('Os 2 primeiros têm folga');
  });

  it('a sub-aba só existe com Mundial e abre sozinha nos dias dele', () => {
    expect(abaDosJogos(liga(undefined), 'mundial')).toBe('LIGA');
    expect(abaDosJogos(liga(parcial), 'mundial')).toBe('MUNDIAL');
    expect(abaDosJogos(liga(parcial), undefined)).toBe('LIGA');
    expect(abaDosJogos(liga(completo, [jogo(1, 93, 'ARA', 'ONC')]), undefined)).toBe('MUNDIAL');
  });
});
