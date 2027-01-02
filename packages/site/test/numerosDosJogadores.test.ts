import { describe, expect, it } from 'vitest';
import { estatisticasDaPartida, type EscalacaoPublica } from '@liga/shared';
import type { Desempenho, Lance, ResultadoPartida } from '@liga/sim';
import { feitosDoJogador, ladoInicial, numerosPorJogador } from '../src/paginas/numerosDosJogadores.js';
import { quandoTrocou, trocaDeEntrada, trocaDeSaida } from '../src/trocaNoJogo.js';

const des = (jogadorId: string | null, indice: number, x: Partial<Desempenho> = {}) =>
  ({ slot: { lado: 'mandante', indice }, jogadorId, posicao: 'ATA', gols: 0, assistencias: 0, desarmes: 0, defesas: 0, golsSofridos: 0, bloqueios: 0, dribles: 0, nota: 6, ...x }) as Desempenho;
const chute = (tipo: Lance['tipo'], indice: number) => ({ ataque: 'mandante', tipo, finalizador: { lado: 'mandante', indice } }) as Lance;

// O lugar 1 troca duas vezes: b sai para x, e x sai para y.
const escalacao = {
  time: 'JAC',
  jogadores: [{ lugar: 0, jogadorId: null }, { lugar: 1, jogadorId: 'b' }],
  banco: [{ lugar: 2, jogadorId: 'x' }, { lugar: 3, jogadorId: 'y' }],
} as unknown as EscalacaoPublica;
const r = {
  lances: [chute('GOL', 1), chute('DESARME', 1), chute('FORA', 1), chute('DEFESA', 1), chute('BLOQUEIO', 0)],
  substituicoes: [{ lado: 'mandante', lugar: 1, banco: 0, antesDoLance: 2 }, { lado: 'mandante', lugar: 1, banco: 1, antesDoLance: 3 }],
  desempenhos: [des(null, 0), des('b', 1, { gols: 1, nota: 8, substituicao: 'SAIU' }), des('x', 1, { nota: 5, substituicao: 'SAIU' }), des('y', 1, { nota: 7, substituicao: 'ENTROU' })],
} as unknown as ResultadoPartida;

describe('Números dos Jogadores', () => {
  it('dá cada chute a quem estava em campo no lance, da maior Nota para a menor', () => {
    const n = numerosPorJogador(r, escalacao, 'mandante');
    expect(n.map((x) => [x.d.jogadorId, x.chutes, x.noGol])).toEqual([['b', 1, 1], ['y', 1, 1], [null, 1, 0], ['x', 1, 0]]);
    expect(n.reduce((s, x) => s + x.chutes, 0)).toBe(estatisticasDaPartida(r.lances).mandante.chutes);
  });

  it('só mostra o que o Jogador fez, no singular ou no plural', () => {
    expect(feitosDoJogador({ d: des('b', 1, { gols: 1, desarmes: 2 }), chutes: 3, noGol: 1 })).toEqual(['1 gol', '3 chutes (1 no gol)', '2 desarmes']);
    expect(feitosDoJogador({ d: des('b', 1), chutes: 0, noGol: 0 })).toEqual([]);
  });

  it('gols sofridos só aparecem para o goleiro', () => {
    expect(feitosDoJogador({ d: des('z', 1, { posicao: 'ZAG', golsSofridos: 2 }), chutes: 0, noGol: 0 })).toEqual([]);
    expect(feitosDoJogador({ d: des('g', 0, { posicao: 'GOL', golsSofridos: 2 }), chutes: 0, noGol: 0 })).toEqual(['2 gols sofridos']);
  });

  it('abre no Time de quem está vinculado; sem Vínculo ou fora do jogo, no mandante', () => {
    const e = { mandante: escalacao, visitante: { time: 'PRE', jogadores: [{ lugar: 0, jogadorId: 'v' }] } as unknown as EscalacaoPublica };
    expect(ladoInicial(e, null)).toBe('mandante');
    expect(ladoInicial(e, 'v')).toBe('visitante');
    expect(ladoInicial(e, 'x', 'PRE')).toBe('mandante');
    expect(ladoInicial(e, 'fora', 'PRE')).toBe('visitante');
    expect(ladoInicial(e, 'fora', 'ARA')).toBe('mandante');
  });

  it('diz o minuto de cada troca, até de quem entrou e depois saiu', () => {
    const t = { substituicoes: [{ lado: 'mandante', lugar: 1, saiu: 'b', entrou: 'x', minuto: 45 }, { lado: 'mandante', lugar: 1, saiu: 'x', entrou: 'y', minuto: 60 }] } as unknown as ResultadoPartida;
    expect(quandoTrocou(trocaDeEntrada(t, 'mandante', 'x'))).toBe('no intervalo');
    expect(quandoTrocou(trocaDeSaida(t, 'mandante', 'x', 1))).toBe("aos 60'");
    expect(quandoTrocou(trocaDeEntrada(t, 'mandante', 'y'))).toBe("aos 60'");
    expect(trocaDeSaida(t, 'mandante', 'y', 1)).toBeUndefined();
    expect(trocaDeEntrada(t, 'mandante', null)).toBeUndefined();
  });
});
