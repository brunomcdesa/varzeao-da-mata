import { describe, expect, it } from 'vitest';
import type { LigaPublica, PartidaNoCalendario, TemporadaNaHistoria } from '@liga/shared';
import { legendaDosTitulos, tacasDaTemporada, titulosPorTime, vencedorDa } from '../src/temporada.js';

const jogo = (id: number, extra: Partial<PartidaNoCalendario>): PartidaNoCalendario => ({
  id, rodada: 101, fase: 'MATA_MATA', apito: '2026-12-01T21:00:00Z', mandante: 'CAP', visitante: 'ONC', situacao: 'AGENDADA', classico: false, escalada: true, ...extra,
});
const liga = (calendario: PartidaNoCalendario[]) => ({ calendario }) as unknown as LigaPublica;
const temporada = (numero: number, x: Partial<TemporadaNaHistoria>) => ({ numero, campeao: null, ...x }) as TemporadaNaHistoria;
const final = (campeao: string) => ({ campeao, vice: null, final: null }) as unknown as TemporadaNaHistoria['copa'];

describe('Copa e Supercopa na Temporada (ADR-0146)', () => {
  it('vencedor: placar, depois pênaltis; empate seco não tem vencedor', () => {
    expect(vencedorDa(jogo(1, { placar: { mandante: 2, visitante: 1 } }))).toBe('CAP');
    expect(vencedorDa(jogo(1, { placar: { mandante: 1, visitante: 1, penaltis: { mandante: 3, visitante: 4 } } }))).toBe('ONC');
    expect(vencedorDa(jogo(1, { placar: { mandante: 1, visitante: 1 } }))).toBeNull();
  });

  it('em andamento: mostra a etapa da próxima Partida, sem campeão', () => {
    const l = liga([
      jogo(1, { copa: 'OITAVAS', apito: '2026-12-01T12:00:00Z', placar: { mandante: 1, visitante: 0 } }),
      jogo(2, { copa: 'QUARTAS', apito: '2026-12-02T12:00:00Z' }),
      jogo(3, { copa: 'FINAL', apito: '2026-12-03T21:00:00Z' }),
    ]);
    const [copa] = tacasDaTemporada(l, Date.parse('2026-12-01T18:00:00Z'));
    expect(copa).toMatchObject({ competicao: 'COPA', etapa: 'Quartas de final', campeao: null });
  });

  it('o campeão só aparece depois do fim do Ao Vivo da Final', () => {
    const l = liga([jogo(3, { copa: 'FINAL', apito: '2026-12-03T21:00:00Z', placar: { mandante: 0, visitante: 2 } })]);
    expect(tacasDaTemporada(l, Date.parse('2026-12-03T21:05:00Z'))[0]!.campeao).toBeNull();
    expect(tacasDaTemporada(l, Date.parse('2026-12-04T12:00:00Z'))[0]).toMatchObject({ campeao: 'ONC', vice: 'CAP', etapa: null });
  });

  it('sem jogos da Copa nem da Supercopa, nenhum card; com os dois, Copa antes da Supercopa', () => {
    expect(tacasDaTemporada(liga([jogo(1, { rodada: 1, fase: 'LIGA' })]))).toEqual([]);
    const l = liga([jogo(9, { rodada: 100 }), jogo(3, { copa: 'FINAL' })]);
    expect(tacasDaTemporada(l, Date.parse('2026-11-01T00:00:00Z')).map((x) => x.competicao)).toEqual(['COPA', 'SUPERCOPA']);
  });
});

describe('Mundial da Mata na Temporada', () => {
  const quartas = jogo(1, { rodada: 93, apito: '2027-01-01T18:00:00Z', placar: { mandante: 4, visitante: 2 }, classificado: 'CAP' });
  const decisao = jogo(2, { rodada: 91, apito: '2027-01-03T21:00:00Z', placar: { mandante: 1, visitante: 1, penaltis: { mandante: 3, visitante: 4 } }, classificado: 'ONC' });

  it('vem antes da Copa e da Supercopa, com a fase da vez', () => {
    const l = liga([jogo(9, { rodada: 100 }), jogo(3, { copa: 'FINAL' }), quartas]);
    const r = tacasDaTemporada(l, Date.parse('2027-01-01T17:00:00Z'));
    expect(r.map((x) => x.competicao)).toEqual(['MUNDIAL', 'COPA', 'SUPERCOPA']);
    expect(r[0]).toMatchObject({ etapa: 'Quartas', campeao: null });
  });
  it('entre uma fase e outra, mostra a fase seguinte', () => {
    expect(tacasDaTemporada(liga([quartas]), Date.parse('2027-01-02T00:00:00Z'))[0]).toMatchObject({ etapa: 'Semifinal', campeao: null });
  });
  it('o campeão só aparece depois do fim do Ao Vivo da Final', () => {
    const l = liga([quartas, decisao]);
    expect(tacasDaTemporada(l, Date.parse('2027-01-03T21:05:00Z'))[0]).toMatchObject({ etapa: 'Final', campeao: null });
    expect(tacasDaTemporada(l, Date.parse('2027-01-04T12:00:00Z'))[0]).toMatchObject({ campeao: 'ONC', vice: 'CAP', etapa: null });
  });
});

describe('Títulos por Time na História (ADR-0146)', () => {
  it('soma Liga, Copa e Supercopa; ordena por Liga, depois Copa, depois Supercopa', () => {
    const ts = [
      temporada(1, { campeao: 'ONC' }),
      temporada(3, { copa: final('CAP') }),
      temporada(4, { campeao: 'CAP', supercopa: { campeao: 'TAT' } as TemporadaNaHistoria['supercopa'] }),
      temporada(5, { copa: final('TAT') }),
    ];
    const r = titulosPorTime(ts);
    expect(r.map((x) => x.time)).toEqual(['CAP', 'ONC', 'TAT']);
    expect(legendaDosTitulos(r[0]!.titulos)).toBe('T4 · Copa T3');
    expect(legendaDosTitulos(r[2]!.titulos)).toBe('Copa T5 · Supercopa T4');
  });
  it('o Mundial conta e vem primeiro', () => {
    const r = titulosPorTime([temporada(4, { campeao: 'ONC' }), temporada(5, { campeao: 'ONC', mundial: { campeao: 'TAT' } as TemporadaNaHistoria['mundial'], copa: final('TAT') })]);
    expect(r.map((x) => x.time)).toEqual(['TAT', 'ONC']);
    expect(legendaDosTitulos(r[0]!.titulos)).toBe('Mundial T5 · Copa T5');
  });
  it('Copa sem campeão não conta', () => {
    expect(titulosPorTime([temporada(3, { copa: { campeao: null, vice: null, final: null } })])).toEqual([]);
  });
});
