import { describe, expect, it } from 'vitest';
import { chaveDoMundial, cicloDoMundial, diasDoMundial, horariosDaFaseDoMundial, mataMataDaPartida, nomeDaEtapa, nomeDaRodada, ordemDaChave, premiosDoMundial, rankingDoMundial, rodadaDoMundial, temMundial, timesDoMundial, type NumerosNoMundial, type TimeId, type TituloConquistado } from '@liga/shared';

describe('Mundial da Mata: regras (ADR-0211)', () => {
  it('abre a T5, a T9, a T13…; o ciclo são as 4 Temporadas anteriores', () => {
    expect([4, 5, 6, 8, 9, 13].filter(temMundial)).toEqual([5, 9, 13]);
    expect(cicloDoMundial(5)).toEqual([1, 2, 3, 4]);
    expect(cicloDoMundial(9)).toEqual([5, 6, 7, 8]);
  });

  it('ranking: pontos (Supercopa 4, A 3, Copa 3, B 2), depois mais Títulos, depois o mais recente', () => {
    const t: TituloConquistado[] = [
      { time: 'CAP', tipo: 'A', temporada: 1 },
      { time: 'ONC', tipo: 'SUPERCOPA', temporada: 4 },
      { time: 'TAT', tipo: 'B', temporada: 3 },
      { time: 'TAT', tipo: 'B', temporada: 4 },
      { time: 'SAG', tipo: 'COPA', temporada: 3 },
      { time: 'JAC', tipo: 'A', temporada: 4 },
    ];
    // TAT 4 (2 Títulos), ONC 4 (1), JAC 3 (T4), SAG 3 (Copa da T3), CAP 3 (T1)
    expect(rankingDoMundial(t, 1).map((l) => l.time)).toEqual(['TAT', 'ONC', 'JAC', 'SAG', 'CAP']);
  });

  it('com menos de 4 campeões, completa pelos vices (o mais recente primeiro no empate)', () => {
    const campeoes: TituloConquistado[] = [
      { time: 'CAP', tipo: 'A', temporada: 1 },
      { time: 'CAP', tipo: 'A', temporada: 2 },
      { time: 'ONC', tipo: 'COPA', temporada: 3 },
    ];
    const vices: TituloConquistado[] = [
      { time: 'ONC', tipo: 'A', temporada: 1 },
      { time: 'TAT', tipo: 'A', temporada: 2 },
      { time: 'SAG', tipo: 'COPA', temporada: 3 },
    ];
    expect(timesDoMundial(campeoes, vices, 1)).toEqual(['CAP', 'ONC', 'SAG', 'TAT']);
  });

  it('chave: 1 e 2 só na Final; folga para os primeiros; o melhor pega o pior', () => {
    expect(ordemDaChave(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    const seis = ['CAP', 'ONC', 'TAT', 'TAM', 'PRE', 'SAG'] as TimeId[];
    expect(chaveDoMundial(seis)).toEqual([
      ['CAP', null],
      ['TAM', 'PRE'],
      ['ONC', null],
      ['TAT', 'SAG'],
    ]);
    expect(diasDoMundial(6)).toBe(3);
    expect(diasDoMundial(4)).toBe(2);
    expect(horariosDaFaseDoMundial(2)).toEqual([17, 18]);
    expect(horariosDaFaseDoMundial(1)).toEqual([18]);
  });

  it('nomes: Rodada 93 Quartas, 92 Semifinal, 91 Final', () => {
    expect(rodadaDoMundial(8)).toBe(93);
    expect(nomeDaRodada('MATA_MATA', 93)).toBe('Mundial · Quartas');
    expect(nomeDaEtapa('MATA_MATA', 91, 'MUNDIAL')).toBe('Mundial · Final');
    expect(mataMataDaPartida({ fase: 'MATA_MATA', rodada: 92, temporada: 5, serie: 'A', comSeries: true, copa: 'MUNDIAL' })).toEqual({ etapa: 'SEMIFINAL', temporada: 5, serie: null, mundial: 'Semifinal' });
    expect(mataMataDaPartida({ fase: 'MATA_MATA', rodada: 91, temporada: 5, serie: 'A', comSeries: true, copa: 'MUNDIAL' })?.etapa).toBe('FINAL');
  });

  it('prêmios: desempate por menos jogos e Nota; Luva com mínimo de 2 jogos', () => {
    const n = (jogadorId: string, o: Partial<NumerosNoMundial>): NumerosNoMundial => ({ jogadorId, time: 'CAP', jogos: 3, notaMedia: 7, gols: 0, assistencias: 0, desarmes: 0, jogosNoGol: 0, golsSofridos: 0, defesas: 0, ...o });
    const p = premiosDoMundial([
      n('a', { gols: 3, jogos: 3 }),
      n('b', { gols: 3, jogos: 2 }),
      n('c', { assistencias: 2, notaMedia: 8 }),
      n('d', { assistencias: 2, notaMedia: 7 }),
      n('e', { desarmes: 5 }),
      n('g1', { jogosNoGol: 1, golsSofridos: 0, jogos: 1 }),
      n('g2', { jogosNoGol: 3, golsSofridos: 2, defesas: 9 }),
      n('g3', { jogosNoGol: 2, golsSofridos: 2, defesas: 4 }),
    ]);
    expect(p.CHUTEIRA.map((x) => x.jogadorId)).toEqual(['b']);
    expect(p.GARCOM.map((x) => x.jogadorId)).toEqual(['c']);
    expect(p.MURALHA.map((x) => x.jogadorId)).toEqual(['e']);
    expect(p.LUVA.map((x) => x.jogadorId)).toEqual(['g2']);
  });
});
