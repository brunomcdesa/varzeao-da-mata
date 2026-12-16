import { describe, expect, it } from 'vitest';
import type { ResultadoPartida } from '@liga/sim';
import { legendaDaPartida } from '../src/jobs.js';
import type { DadosDoVideo } from '../src/partida.js';

/** 7 titulares por lado (lugares 0–6) e o Banco depois (7 e 8). O lugar 6 é o atacante. */
function dados(lances: ResultadoPartida['lances'], substituicoes?: ResultadoPartida['substituicoes']): DadosDoVideo {
  const desempenhos = (['mandante', 'visitante'] as const).flatMap((lado) => Array.from({ length: 7 }, (_, indice) => ({ slot: { lado, indice } })));
  const resultado = {
    times: { mandante: 'ONC', visitante: 'TAT' },
    gols: { mandante: lances.filter((l) => l.tipo === 'GOL').length, visitante: 0 },
    lances,
    desempenhos,
    ...(substituicoes ? { substituicoes } : {}),
  } as unknown as ResultadoPartida;
  const nomes = (pre: string) => [...Array.from({ length: 7 }, (_, k) => `@${pre}${k}`), `@${pre}reserva7`, `@${pre}reserva8`];
  return { resultado, escalacoes: {} as DadosDoVideo['escalacoes'], nomes: { mandante: nomes('m'), visitante: nomes('v') }, subtitulo: 'Rodada 1' };
}

const gol = (indice: number) => ({ tipo: 'GOL', ataque: 'mandante', finalizador: { lado: 'mandante', indice } }) as unknown as ResultadoPartida['lances'][number];
const chute = { tipo: 'DEFESA', ataque: 'mandante' } as unknown as ResultadoPartida['lances'][number];

describe('legenda do Reels da Partida', () => {
  it('sem troca, o gol é do titular do lugar', () => {
    expect(legendaDaPartida(dados([gol(6)]), 1)).toContain('Gols: @m6');
  });

  it('o reserva que entrou e fez o gol aparece na legenda, não o titular que saiu (ADR-0198)', () => {
    // O titular do lugar 6 faz um gol no 1º tempo e sai no intervalo; o reserva (Banco 1 = índice 8) faz outro.
    const subs = [{ lado: 'mandante', lugar: 6, banco: 1, antesDoLance: 2 }] as unknown as ResultadoPartida['substituicoes'];
    const legenda = legendaDaPartida(dados([gol(6), chute, gol(6)], subs), 1);
    expect(legenda).toContain('Gols: @m6, @mreserva8');
  });
});
