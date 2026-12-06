import { describe, expect, it } from 'vitest';
import { ehDiaDaCopa, separaPorSerie } from '../src/calendario.js';

const comB = { series: { A: ['ONC'], B: ['SAG'] } } as never;
const semB = { series: { A: ['ONC'], B: [] } } as never;

describe('Jogos do dia separados por Série', () => {
  it('separa na fase de Liga quando há Série B', () => {
    expect(separaPorSerie(comB, [{}, {}])).toBe(true);
  });
  it('não separa nos jogos da Copa', () => {
    expect(separaPorSerie(comB, [{ copa: 'OITAVAS' }, { copa: 'OITAVAS' }])).toBe(false);
  });
  it('não separa sem Série B', () => {
    expect(separaPorSerie(semB, [{}])).toBe(false);
  });
});

describe('Dia da Copa na Rodada', () => {
  it('reconhece os jogos da Copa', () => {
    expect(ehDiaDaCopa([{ copa: 'OITAVAS' }])).toBe(true);
    expect(ehDiaDaCopa([{}, {}])).toBe(false);
  });
});
