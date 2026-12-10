import { describe, expect, it } from 'vitest';
import { duracaoAoVivoMs } from '@liga/shared';
import { HORA_DAS_NOVIDADES, ID_DAS_NOVIDADES, NARRADOR_DAS_NOVIDADES, REELS_DE_NOVIDADES, SERIE_DE_NOVIDADES, cenasDasNovidades } from '../src/novidades.js';

const dados = { reels: 'T4_PARTIDA_LONGA' as const, estreia: '2026-12-13', publicadoEm: '2026-12-12T15:00:00Z', partidas: [], clipes: {} };

describe('Reels da Partida longa (ADR-0161)', () => {
  it('existe, mas ainda fica fora da série até o dono aprovar a hora e o lugar', () => {
    expect(REELS_DE_NOVIDADES).toContain('T4_PARTIDA_LONGA');
    expect(SERIE_DE_NOVIDADES[4]).toEqual(['T4_UNIFORME', 'T4_LOJA', 'T4_LOJA2', 'T4_TREINO']);
    expect(ID_DAS_NOVIDADES.T4_PARTIDA_LONGA).toBe('novidades-t4-partida-longa');
    expect(NARRADOR_DAS_NOVIDADES.T4_PARTIDA_LONGA).toBe('BETO');
    expect(HORA_DAS_NOVIDADES.T4_PARTIDA_LONGA).toBeGreaterThanOrEqual(10);
  });
  it('não chama outro Reels e termina no convite', () => {
    const cenas = cenasDasNovidades(dados);
    expect(cenas[0]!.fala).toContain('temporada quatro');
    expect(cenas.at(-1)!.fala).not.toContain('tem mais');
    expect(cenas.at(-1)!.visual).toEqual({ cartela: 'CHAMADA' });
  });
  it('os minutos falados batem com a duração do Ao Vivo na T4', () => {
    const min = (fase: Parameters<typeof duracaoAoVivoMs>[0], temporada: number) => duracaoAoVivoMs(fase, temporada) / 60000;
    expect(min('LIGA', 3)).toBe(5);
    expect(min('LIGA', 4)).toBe(8);
    expect(min('MATA_MATA', 3)).toBe(7);
    expect(min('MATA_MATA', 4)).toBe(10);
    const fala = cenasDasNovidades(dados).find((c) => c.id === 'duracao')!.fala;
    for (const frase of ['oito minutos', 'em vez de cinco', 'dez minutos', 'sete pra dez', 'pênaltis', 'supercopa']) expect(fala).toContain(frase);
  });
});
