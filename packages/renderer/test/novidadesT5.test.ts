import { describe, expect, it } from 'vitest';
import { FORMACOES_NOVAS_T5, JOGADA_DA_FORMACAO_T5, REELS_PROGRAMADOS } from '@liga/shared';
import { dadosDasNovidadesT5 } from '../scripts/exemplosDaT5.js';
import { REELS_DA_T5, RoteiroNovidadesT5, narracaoDasNovidadesT5 } from '../src/novidadesT5.js';

const QUANDO = { ligaEm: '2027-01-11', mundialAs: 15 };
/** Limite da aba Reels e a fala mais lenta que a voz já entregou, em letras por segundo. */
const [MAXIMO, LETRAS_POR_S] = [90, 13];

describe('Reels de novidades da T5 (ADR-0227)', () => {
  it.each(REELS_DA_T5)('%s cabe em 90 s mesmo com a fala lenta, e cada fala tem voz própria', (reels) => {
    const dados = dadosDasNovidadesT5(reels, QUANDO);
    const falas = narracaoDasNovidadesT5(new RoteiroNovidadesT5(dados));
    const minimos = Object.fromEntries(falas.map((f) => [f.segmento, { antes: 0.35 + f.texto.length / LETRAS_POR_S }]));
    const roteiro = new RoteiroNovidadesT5(dados, minimos);
    expect(roteiro.duracao).toBeLessThan(MAXIMO);
    expect(falas).toHaveLength(roteiro.segmentos.length);
    expect(new Set(falas.map((f) => f.id)).size).toBe(falas.length);
  });

  it('as datas ditas são as do calendário', () => {
    const textos = (r: (typeof REELS_DA_T5)[number], q = QUANDO) => narracaoDasNovidadesT5(new RoteiroNovidadesT5(dadosDasNovidadesT5(r, q))).map((f) => f.texto).join(' ');
    expect(textos('LIGA')).toContain('A Liga começa segunda, dia 11!');
    expect(textos('ASSISTIR')).toContain('às três da tarde');
    expect(textos('ASSISTIR', { ...QUANDO, mundialAs: 16 })).toContain('às quatro da tarde');
  });

  it('os lances de exemplo são de Formações novas, com a Jogada delas', () => {
    const novas = FORMACOES_NOVAS_T5.map((f) => JOGADA_DA_FORMACAO_T5[f]);
    const { lances } = dadosDasNovidadesT5('CAMPO', QUANDO);
    expect(lances).toHaveLength(3);
    for (const l of lances!) expect(novas).toContain(l.jogada);
  });

  it('os quatro saem depois da Abertura e antes do primeiro jogo do Mundial', () => {
    const datas = REELS_PROGRAMADOS.filter((p) => p.id.startsWith('novidades-t5-'));
    expect(datas.map((p) => p.id)).toEqual(REELS_DA_T5.map((r) => `novidades-t5-${r.toLowerCase()}`));
    for (const p of datas) {
      expect(Date.parse(p.publicarEm)).toBeGreaterThan(Date.parse('2027-01-01T00:00:00Z'));
      expect(Date.parse(p.publicarEm)).toBeLessThan(Date.parse('2027-01-01T18:00:00Z'));
    }
  });
});
