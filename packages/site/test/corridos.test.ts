import { describe, expect, it } from 'vitest';
import type { LinhaTabelaPublica, PartidaNoCalendario, TimeId } from '@liga/shared';
import { brigamNaOutra, brigamPeloTitulo, corridosDaSerie, nomeDoTurno, turnoDasTransferencias, valeNoJogo } from '../src/corridos.js';

const linha = (time: TimeId, pontos: number, vitorias = Math.floor(pontos / 3)): LinhaTabelaPublica => ({ time, pontos, vitorias, jogos: 5, empates: 0, derrotas: 0, golsPro: 0, golsContra: 0, saldo: 0 });
const jogo = (rodada: number, mandante: TimeId, visitante: TimeId, placar?: [number, number], apito = '2027-01-10T17:00:00.000Z'): PartidaNoCalendario =>
  ({ id: rodada * 10, rodada, fase: 'LIGA', apito, mandante, visitante, situacao: placar ? 'ENCERRADA' : 'AGENDADA', escalada: false, ...(placar ? { placar: { mandante: placar[0], visitante: placar[1] } } : {}) }) as PartidaNoCalendario;
const pc = { rodadas: 6, sobem: 1, campeao: null, campeaoB: null };

describe('pontos corridos no site (ADR-0187)', () => {
  it('sem pontos corridos (até a T4), nada muda', () => {
    const l = { calendario: [jogo(6, 'ONC', 'CAP')], tabela: [linha('ONC', 9), linha('CAP', 3)] };
    expect(corridosDaSerie(l, 'A')).toBeNull();
    expect(valeNoJogo(l, l.calendario[0]!)).toBeNull();
    expect(turnoDasTransferencias(l)).toBeNull();
  });

  it('última Rodada: quem briga pelo título, quem pode cair e o que vale em cada jogo', () => {
    const l = { pontosCorridos: pc, caem: 1, tabela: [linha('ONC', 12), linha('CAP', 10), linha('TAT', 4), linha('TAM', 3)], calendario: [jogo(5, 'ONC', 'CAP', [1, 0]), jogo(6, 'ONC', 'PRE'), jogo(6, 'CAP', 'SAG'), jogo(6, 'TAT', 'TAM')] };
    const c = corridosDaSerie(l, 'A')!;
    expect([c.faltam, c.acabou, c.campeao]).toEqual([1, false, null]);
    expect(brigamPeloTitulo(c)).toEqual(['ONC', 'CAP']);
    expect(brigamNaOutra(c)).toEqual(['TAT', 'TAM']);
    expect(l.calendario.map((p) => valeNoJogo(l, p))).toEqual([null, 'Vale o título', 'Vale o título', 'Vale a permanência']);
  });

  it('título garantido antes do fim: campeão certo e nenhum jogo vale o título', () => {
    const l = { pontosCorridos: pc, caem: 1, tabela: [linha('ONC', 15), linha('CAP', 8), linha('TAT', 7), linha('TAM', 1)], calendario: [jogo(5, 'ONC', 'CAP'), jogo(5, 'TAT', 'TAM'), jogo(6, 'ONC', 'TAT'), jogo(6, 'CAP', 'TAM')] };
    const c = corridosDaSerie(l, 'A')!;
    expect([c.faltam, c.campeao]).toEqual([2, 'ONC']);
    expect(l.calendario.map((p) => valeNoJogo(l, p))).toEqual([null, null, null, null]);
  });

  it('tudo jogado: o campeão é o 1º da tabela, em cada Série', () => {
    const l = { pontosCorridos: pc, caem: 1, tabela: [linha('ONC', 15), linha('CAP', 8)], tabelaB: [linha('LEA', 9), linha('BOT', 9)], calendario: [jogo(6, 'ONC', 'CAP', [0, 0]), { ...jogo(6, 'LEA', 'BOT', [0, 0]), serie: 'B' as const }] };
    expect(corridosDaSerie(l, 'A')).toMatchObject({ acabou: true, campeao: 'ONC' });
    expect(corridosDaSerie(l, 'B')).toMatchObject({ acabou: true, campeao: 'LEA' });
  });

  it('Transferência: o returno começa no Corte do último jogo do 1º turno', () => {
    const l = { pontosCorridos: pc, calendario: [jogo(3, 'ONC', 'CAP'), jogo(4, 'CAP', 'ONC', undefined, '2027-01-11T17:00:00.000Z')] };
    expect(turnoDasTransferencias(l, Date.parse('2027-01-10T16:29:59Z'))).toBe(1);
    expect(turnoDasTransferencias(l, Date.parse('2027-01-10T16:30:00Z'))).toBe(2);
    expect([nomeDoTurno(9, 18), nomeDoTurno(10, 18)]).toEqual(['1º turno', 'Returno']);
  });
});
