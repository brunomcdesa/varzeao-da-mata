import { describe, expect, it } from 'vitest';
import type { Lado, ResultadoPartida } from '@liga/sim';
import { textoDoLance } from '../src/textoDoLance.js';

/** Partida com `titulares` por Time: o reserva 0 do visitante entra no lugar 2 antes do lance 1. */
function partida(titulares: number): { r: ResultadoPartida; nomes: Record<Lado, string[]> } {
  const lados = ['mandante', 'visitante'] as const;
  const lance = { minuto: 50, ataque: 'mandante', tipo: 'DESARME', criador: { lado: 'mandante', indice: 4 }, defensor: { lado: 'visitante', indice: 2 } };
  const r = {
    lances: [lance, lance],
    substituicoes: [{ lado: 'visitante', lugar: 2, banco: 0, antesDoLance: 1 }],
    desempenhos: [
      ...lados.flatMap((lado) => Array.from({ length: titulares }, (_, indice) => ({ slot: { lado, indice } }))),
      { slot: { lado: 'visitante', indice: 2 }, substituicao: 'ENTROU' },
    ],
  } as unknown as ResultadoPartida;
  const nomes = (l: string) => [...Array.from({ length: titulares }, (_, k) => `${l}${k}`), `${l}-reserva`];
  return { r, nomes: { mandante: nomes('m'), visitante: nomes('v') } };
}

describe('Lance a lance com Substituição', () => {
  for (const titulares of [7, 11])
    it(`com ${titulares} em campo, o nome é de quem estava no lugar`, () => {
      const { r, nomes } = partida(titulares);
      expect(textoDoLance(r, nomes, 0)).toBe('V2 desarma m4');
      expect(textoDoLance(r, nomes, 1)).toBe('V-reserva desarma m4');
    });
});

describe('Lance a lance do Rebote (ADR-0225)', () => {
  it('gol de rebote não tem passe, e a zaga afasta', () => {
    const { r, nomes } = partida(11);
    const rebote = (tipo: string) => ({ ...r, lances: [{ ...r.lances[0]!, tipo, rebote: true, finalizador: { lado: 'mandante', indice: 9 } }] }) as unknown as ResultadoPartida;
    expect(textoDoLance(rebote('GOL'), nomes, 0)).toBe('Gol de m9 no rebote');
    expect(textoDoLance(rebote('DEFESA'), nomes, 0)).toBe('Rebote: v2 defende o chute de m9');
    expect(textoDoLance(rebote('FORA'), nomes, 0)).toBe('Rebote: m9 manda para fora');
    expect(textoDoLance(rebote('DESARME'), nomes, 0)).toBe('V2 afasta o rebote');
  });
});
