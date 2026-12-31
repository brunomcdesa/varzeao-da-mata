import { describe, expect, it } from 'vitest';
import type { TimeId } from '@liga/shared';
import { RoteiroChaveDoMundial, corteDaFolga, folgasDaChave, narracaoDaChaveDoMundial, type DadosDaChaveDoMundial, type LinhaDaChaveDoMundial } from '../src/chaveDoMundial.js';

const l = (time: TimeId, pontos: number, ...titulos: LinhaDaChaveDoMundial['titulos']): LinhaDaChaveDoMundial => ({ time, pontos, titulos });
const ranking = [
  l('JAC', 7, { tipo: 'COPA', temporada: 3 }, { tipo: 'SUPERCOPA', temporada: 4 }),
  l('ONC', 6, { tipo: 'A', temporada: 1 }, { tipo: 'A', temporada: 4 }),
  l('PRE', 3, { tipo: 'COPA', temporada: 4 }),
  l('BOT', 3, { tipo: 'A', temporada: 3 }),
  l('ARA', 3, { tipo: 'A', temporada: 2 }),
  l('ARN', 2, { tipo: 'B', temporada: 4 }),
  l('TUC', 2, { tipo: 'B', temporada: 3 }),
];
const dados: DadosDaChaveDoMundial = { edicao: 1, comeca: '2027-01-01', ranking };
const fala = (cartela: string, d = dados) => {
  const r = new RoteiroChaveDoMundial(d);
  return narracaoDaChaveDoMundial(r)[r.segmentos.findIndex((s) => s.cartela === cartela)]?.texto;
};

describe('Reels que explica a chave do Mundial (ADR-0211)', () => {
  it('uma fala por cartela, dentro do trecho dela', () => {
    const r = new RoteiroChaveDoMundial(dados);
    const fs = narracaoDaChaveDoMundial(r);
    expect(r.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'PONTOS', 'RANKING', 'REGRA', 'QUANTOS', 'CHAVE', 'PORQUE', 'CHAMADA']);
    fs.forEach((f, i) => {
      expect(f.limite).toBe(r.segmentos[i]!.fim);
      expect(f.texto).not.toMatch(/@|undefined|NaN/);
    });
  });

  it('com 7 Times, só o 1º folga, e os jogos são os da chave de verdade', () => {
    expect(fala('CHAVE')).toBe('Neste Mundial são sete campeões. O Jacaré folga nas Quartas. Os jogos são: Boto contra Arara, Onça contra Tucano e Preguiça contra Aranha.');
    expect(corteDaFolga(ranking)).toMatchObject({ folga: { time: 'JAC' }, joga: { time: 'ONC' }, vantagem: 1 });
    expect(fala('PORQUE')).toBe('E por que o Jacaré? Três da Copa e quatro da Supercopa: sete pontos. A Onça tem dois títulos da Série A, três pontos cada: seis pontos. Por um ponto, a folga ficou com o Jacaré.');
    expect(fala('RANKING')).toContain('a Preguiça ficou na frente do Boto');
  });

  it('par também folga: 8 → 0, 7 → 1, 6 → 2, 5 → 3', () => {
    expect([8, 7, 6, 5].map(folgasDaChave)).toEqual([0, 1, 2, 3]);
    expect(fala('CHAVE', { ...dados, ranking: ranking.slice(0, 6) })).toContain('O Jacaré e a Onça folgam');
  });

  it('com a chave cheia, some a cartela da folga; fora de 5 a 8 Times, recusa', () => {
    const cheia = { ...dados, ranking: [...ranking, l('LEA', 2, { tipo: 'B', temporada: 2 })] };
    expect(fala('PORQUE', cheia)).toBeUndefined();
    expect(fala('CHAVE', cheia)).not.toContain('folga');
    expect(() => new RoteiroChaveDoMundial({ ...dados, ranking: ranking.slice(0, 4) })).toThrow();
  });
});
