import { describe, expect, it } from 'vitest';
import { MOEDAS, PONTOS_DO_TITULO } from '@liga/shared';
import { RoteiroExplicacaoDoMundial, diaDoMundial, fasesDoMundial, narracaoDaExplicacaoDoMundial, type DadosDaExplicacaoDoMundial } from '../src/explicacaoDoMundial.js';

const dados: DadosDaExplicacaoDoMundial = {
  edicao: 1,
  temporada: 4,
  garantidos: [
    { time: 'JAC', pontos: 7, titulos: ['COPA', 'SUPERCOPA'] },
    { time: 'PRE', pontos: 3, titulos: ['COPA'] },
    { time: 'TUC', pontos: 2, titulos: ['B'] },
  ],
  emAberto: ['A', 'B'],
  vagas: 8,
  comeca: '2027-01-01',
  decisao: '2026-12-30',
};
const falas = (d = dados) => narracaoDaExplicacaoDoMundial(new RoteiroExplicacaoDoMundial(d)).map((f) => f.texto);

describe('Reels que explica o Mundial da Mata (ADR-0211)', () => {
  it('uma fala por cartela, dentro do trecho dela, sem @, até 1 min no tempo base', () => {
    const r = new RoteiroExplicacaoDoMundial(dados);
    const fs = narracaoDaExplicacaoDoMundial(r);
    expect(r.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'QUEM', 'TIMES', 'CHAVE', 'ELENCO', 'PREMIOS', 'CHAMADA']);
    fs.forEach((f, i) => {
      expect(f.inicio).toBeGreaterThan(r.segmentos[i]!.inicio);
      expect(f.limite).toBe(r.segmentos[i]!.fim);
      expect(f.texto).not.toMatch(/@|undefined|NaN/);
    });
    expect(r.duracao).toBeLessThanOrEqual(60);
  });

  it('as fases saem da chave, uma por dia, com o dia certo da semana', () => {
    expect(fasesDoMundial(dados).map((f) => `${f.nome} ${f.dia}`)).toEqual(['Quartas sexta, 01/01', 'Semifinais sábado, 02/01', 'Final domingo, 03/01']);
    expect(fasesDoMundial({ vagas: 4, comeca: '2027-01-01' }).map((f) => f.nome)).toEqual(['Semifinais', 'Final']);
    expect(diaDoMundial('2026-12-31', 1).falado).toBe('sexta-feira, primeiro de janeiro');
  });

  it('conta quem está garantido e as vagas em aberto; sem vaga em aberto, não promete nenhuma', () => {
    expect(falas()[2]).toBe('Três times já estão garantidos: o Jacaré, a Preguiça e o Tucano. Falta definir os campeões das Séries A e B desta temporada, na quarta-feira, 30 de dezembro.');
    expect(falas({ ...dados, emAberto: [] })[2]).not.toContain('Falta definir');
  });

  it('os números falados são os das regras', () => {
    expect(PONTOS_DO_TITULO).toEqual({ SUPERCOPA: 4, A: 3, COPA: 3, B: 2 });
    expect(MOEDAS.TITULO_MUNDIAL).toBe(60);
    expect(falas()[1]).toContain('Supercopa vale quatro, Série A e Copa valem três, e Série B vale dois');
    expect(falas()[5]).toContain('sessenta moedas');
  });

  it('a cartela estica para caber a fala', () => {
    const longa = new RoteiroExplicacaoDoMundial(dados, { 2: { antes: 14 } });
    expect(longa.segmentos[2]!.fim - longa.segmentos[2]!.inicio).toBeCloseTo(14.6);
  });
});
