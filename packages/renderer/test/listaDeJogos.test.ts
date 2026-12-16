import { describe, expect, it } from 'vitest';
import { blocosDaLista, passoDaLista, type JogoDoDia } from '../src/storiesDoDia.js';

const j = (hora: number, fase: string, amistoso = false): JogoDoDia => ({ hora, mandante: 'CAP', visitante: 'ONC', fase, amistoso });

describe('lista de Jogos de hoje', () => {
  it('separa cada competição e deixa os Amistosos por último', () => {
    const b = blocosDaLista([j(9, 'Amistoso', true), j(10, 'Copa · Repescagem'), j(11, 'Mata-mata'), j(12, 'Amistoso', true)]);
    expect(b.map((x) => [x.titulo, x.jogos.length])).toEqual([['COPA · REPESCAGEM', 1], ['MATA-MATA', 1], ['AMISTOSOS', 2]]);
  });
  it('dia só com jogo oficial tem um bloco só', () => {
    expect(blocosDaLista([j(9, 'Rodada 3'), j(10, 'Rodada 3')])).toHaveLength(1);
  });
  it('até 8 jogos mantém a altura de sempre e 10 jogos com 2 títulos cabem', () => {
    expect(passoDaLista(8)).toBe(29);
    expect(passoDaLista(10, 2) * 10 + 2 * 16).toBeLessThanOrEqual(236);
  });
});
