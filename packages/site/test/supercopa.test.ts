import { describe, expect, it, vi } from 'vitest';
import type { LigaPublica } from '@liga/shared';
import { abaDosJogos } from '../src/abaDosJogos.js';
import { vagasDaProximaSupercopa } from '../src/supercopa.js';

vi.mock('../src/ui.js', async (original) => ({ ...(await original<typeof import('../src/ui.js')>()), escudoImg: () => '', taca: () => '' }));
vi.stubGlobal('document', { querySelector: () => null, documentElement: { dataset: {} } });
vi.stubGlobal('location', { hash: '#/jogos/supercopa' });
const { telaDaSupercopa } = await import('../src/paginas/supercopa.js');

const liga = (apito: string, t4: object = {}, numero = 4): LigaPublica =>
  ({
    temporada: { numero },
    rodadas: [],
    temporadas: [{ numero: 4, campeao: null, vice: null, copa: { campeao: 'PRE' }, ...t4 }, { numero: 3, campeao: 'BOT', vice: 'ONC', copa: { campeao: 'JAC' } }],
    calendario: [{ id: 213, rodada: 100, fase: 'MATA_MATA', apito, mandante: 'BOT', visitante: 'JAC', classificado: 'JAC', placar: { mandante: 3, visitante: 3, penaltis: { mandante: 0, visitante: 3 } } }],
  }) as unknown as LigaPublica;

describe('Supercopa em Jogos (ADR-0233)', () => {
  it('mostra o jogo da Temporada, por que cada Time está nele e quem já está na próxima', () => {
    const tela = String(telaDaSupercopa(liga('2020-01-01T21:00:00Z')));
    expect(tela).toContain('Boto, campeão da Série A da T3, contra Jacaré, campeão da Copa da T3.');
    expect(tela).toContain('Jacaré nos pênaltis');
    expect(tela).toContain('abre a T5');
    expect(tela).toContain('Campeão da Série A');
    expect(tela).toContain('Preguiça');
  });

  it('durante o Ao Vivo não conta o campeão nem mostra a próxima', () => {
    const tela = String(telaDaSupercopa(liga(new Date(Date.now() - 60_000).toISOString())));
    expect(tela).not.toContain('nos pênaltis');
    expect(tela).not.toContain('tem-campeao');
    expect(tela).not.toContain('Próxima Supercopa');
  });

  it('o mesmo Time campeão da Série A e da Copa: entra o vice da Série A', () => {
    expect(vagasDaProximaSupercopa(liga('2020-01-01T21:00:00Z', { campeao: 'PRE', vice: 'ONC' })).map((v) => v.time)).toEqual(['PRE', 'ONC']);
    expect(vagasDaProximaSupercopa(liga('2020-01-01T21:00:00Z', { campeao: 'ONC', vice: 'COR' })).map((v) => v.time)).toEqual(['ONC', 'PRE']);
  });

  it('a sub-aba abre sozinha no dia do jogo', () => {
    expect(abaDosJogos(liga('2030-01-01T21:00:00Z'), undefined)).toBe('SUPERCOPA');
    expect(abaDosJogos(liga('2020-01-01T21:00:00Z'), 'supercopa')).toBe('SUPERCOPA');
  });
});
