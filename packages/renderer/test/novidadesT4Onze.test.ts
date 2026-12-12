import { describe, expect, it } from 'vitest';
import { FORMACOES_T4, POSICOES_T4, VAGAS_POR_TIME_T4 } from '@liga/shared';
import { HORA_DAS_NOVIDADES, ID_DAS_NOVIDADES, NARRADOR_DAS_NOVIDADES, REELS_DE_NOVIDADES, SERIE_DE_NOVIDADES, cenasDasNovidades } from '../src/novidades.js';

const dados = { reels: 'T4_ONZE' as const, estreia: '2026-12-13', publicadoEm: '2026-12-13T13:00:00Z', partidas: [], clipes: {} };

describe('Reels do Onze em campo (ADR-0148)', () => {
  it('existe, fora da série, às 11h, entre o Técnico e o Uniforme', () => {
    expect(REELS_DE_NOVIDADES).toContain('T4_ONZE');
    expect(SERIE_DE_NOVIDADES[4]).not.toContain('T4_ONZE');
    expect(ID_DAS_NOVIDADES.T4_ONZE).toBe('novidades-t4-onze');
    expect(NARRADOR_DAS_NOVIDADES.T4_ONZE).toBe('RITA');
    expect(HORA_DAS_NOVIDADES.T4_TECNICO).toBeLessThan(HORA_DAS_NOVIDADES.T4_ONZE);
    expect(HORA_DAS_NOVIDADES.T4_ONZE).toBeLessThan(HORA_DAS_NOVIDADES.T4_UNIFORME);
    expect(HORA_DAS_NOVIDADES.T4_PARTIDA_LONGA).toBeGreaterThan(HORA_DAS_NOVIDADES.T4_UNIFORME);
    expect(HORA_DAS_NOVIDADES.T4_PARTIDA_LONGA).toBeLessThan(HORA_DAS_NOVIDADES.T4_LOJA);
  });
  it('abre na Temporada 4 e chama a Partida longa na hora dela', () => {
    const cenas = cenasDasNovidades(dados);
    expect(cenas[0]!.fala).toContain('temporada quatro');
    expect(cenas[0]!.fala).toContain('onze em campo');
    const fim = cenas.at(-1)!;
    expect(fim.visual).toEqual({ cartela: 'CHAMADA' });
    expect(fim.fala).toContain('à uma da tarde, tem mais: a partida mais longa');
    expect(fim.fala).toContain('supercopa');
  });
  it('as Posições e as 6 Formações faladas batem com o shared', () => {
    for (const p of ['LAT', 'VOL', 'PON']) expect(POSICOES_T4).toContain(p);
    expect(POSICOES_T4).toHaveLength(7);
    expect(FORMACOES_T4).toHaveLength(6);
    const falas = cenasDasNovidades(dados);
    const pos = falas.find((c) => c.id === 'posicoes')!.fala;
    for (const palavra of ['lateral', 'volante', 'ponta', 'cruzamento', 'velocidade', 'marcação']) expect(pos).toContain(palavra);
    const formacoes = falas.find((c) => c.id === 'formacoes')!;
    expect(formacoes.visual).toEqual({ cartela: 'FORMACOES_T4' });
    expect(formacoes.fala).toContain('seis formações');
    expect(falas.find((c) => c.id === 'entrar')!.fala).toContain(`${VAGAS_POR_TIME_T4 === 30 ? 'trinta' : '?'} jogadores por time`);
  });
});
