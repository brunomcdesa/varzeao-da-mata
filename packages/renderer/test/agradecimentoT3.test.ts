import { describe, expect, it } from 'vitest';
import { TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import { NARRADOR_DO_AGRADECIMENTO, RoteiroAgradecimentoT3, narracaoDoAgradecimentoT3, type DadosDoAgradecimentoT3 } from '../src/agradecimentoT3.js';
import { NARRADORES } from '../src/narradores.js';

const dados: DadosDoAgradecimentoT3 = {
  jogadores: 184,
  jogos: 59,
  gols: 231,
  times: [...TIMES_FUNDADORES, ...TIMES_NOVOS],
};

describe('Reels de Fim da Temporada 3 (ADR-0163)', () => {
  it('agradece e chama para a T4, sem repetir o campeão que já aparece no Resumo', () => {
    const roteiro = new RoteiroAgradecimentoT3(dados);
    expect(roteiro.segmentos.map((s) => s.cartela)).toEqual(['ABERTURA', 'NUMEROS', 'OBRIGADO', 'T4']);
    const falas = narracaoDoAgradecimentoT3(roteiro).map((f) => f.texto);
    expect(falas.join(' ')).toContain('temporada três');
    expect(falas.join(' ')).toContain('onze em campo');
    expect(falas.join(' ')).not.toMatch(/campeão|@/i);
  });

  it('usa os números da temporada e menciona as mudanças confirmadas para a T4', () => {
    const textos = narracaoDoAgradecimentoT3(new RoteiroAgradecimentoT3(dados)).map((f) => f.texto);
    expect(textos[1]).toContain('184 jogadores em campo, 59 jogos e 231 gols');
    expect(textos[3]).toContain('novas posições e formações');
  });

  it('uma fala por cartela, dentro do trecho dela; estica quando a fala é longa', () => {
    const roteiro = new RoteiroAgradecimentoT3(dados);
    const falas = narracaoDoAgradecimentoT3(roteiro);
    expect(falas).toHaveLength(roteiro.segmentos.length);
    falas.forEach((f, i) => {
      expect(f.inicio).toBeGreaterThanOrEqual(roteiro.segmentos[i]!.inicio);
      expect(f.limite).toBe(roteiro.segmentos[i]!.fim);
    });
    const longo = new RoteiroAgradecimentoT3(dados, { 3: { antes: 15 } });
    expect(longo.segmentos[3]!.fim - longo.segmentos[3]!.inicio).toBeCloseTo(15.6);
  });

  it('é narrado pelo Seu Dito, como os agradecimentos anteriores', () => {
    expect(NARRADORES.find((n) => n.id === NARRADOR_DO_AGRADECIMENTO)?.nome).toBe('Seu Dito');
  });
});
