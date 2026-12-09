import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfil, type EscalacaoPublica, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida } from '@liga/sim';
import { duracaoAoVivo, roteiroAoVivo } from '../src/aoVivo.js';
import { momentosDoAoVivo, timelineDaPartida } from '../src/partidaPublica.js';
import { DURACAO_JOGADA, DURACAO_JOGO, DURACAO_JOGO_LONGA, VELOCIDADE_AO_VIVO } from '../src/timeline.js';

const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const pub = (time: TimeId, ovr: number): EscalacaoPublica =>
  ({ time, jogadores: ORDEM.map((posicao, i) => ({ lugar: i, jogadorId: `${time}-${i}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) })) }) as unknown as EscalacaoPublica;

function partida(seed: number, longa: boolean, fase: 'LIGA' | 'MATA_MATA' = 'LIGA') {
  const escalacoes = { mandante: pub('CAP', 72), visitante: pub('ONC', 68) };
  const resultado = simularPartida({
    mandante: { time: 'CAP', jogadores: escalacoes.mandante.jogadores as never },
    visitante: { time: 'ONC', jogadores: escalacoes.visitante.jogadores as never },
    seed,
    fase,
    t2: { postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } },
    t3: { juiz: 'NORMAL' },
    ...(longa ? { t4: {} } : {}),
  });
  return { resultado, escalacoes, fase };
}

describe('Partida longa no Ao Vivo (ADR-0161)', () => {
  it('os 90 minutos ocupam 7 min 30 s de Ao Vivo, com a jogada do mesmo tamanho na tela', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const tl = timelineDaPartida(partida(seed, true))!;
      expect(tl.duracaoDoJogo).toBe(DURACAO_JOGO_LONGA);
      expect(DURACAO_JOGO_LONGA / VELOCIDADE_AO_VIVO).toBe(450);
      expect(duracaoAoVivo(tl)).toBeLessThanOrEqual(450);
      for (const j of tl.janelas) {
        expect(j.fim).toBeLessThanOrEqual(DURACAO_JOGO_LONGA + 1e-6);
        expect(j.fim - j.inicio).toBeLessThanOrEqual(DURACAO_JOGADA + 1e-6);
      }
      // O relógio acompanha a Timeline longa: na metade, perto dos 45' (os Acréscimos puxam um pouco).
      expect(tl.estado(DURACAO_JOGO_LONGA / 2).minuto).toBeGreaterThanOrEqual(45);
      expect(tl.estado(DURACAO_JOGO_LONGA / 2).minuto).toBeLessThanOrEqual(50);
    }
  });

  it('a T3 continua igual: 90 minutos em 4 min 30 s', () => {
    const tl = timelineDaPartida(partida(3, false))!;
    expect(tl.duracaoDoJogo).toBe(DURACAO_JOGO);
    expect(tl.estado(DURACAO_JOGO / 2).minuto).toBeGreaterThanOrEqual(45);
    expect(tl.estado(DURACAO_JOGO / 2).minuto).toBeLessThanOrEqual(50);
  });

  it('os Avisos acabam em 8 min (10 no Mata-mata) e o Narrador fala até o fim', () => {
    expect(momentosDoAoVivo(partida(3, true))!.fimMs).toBe(8 * 60_000);
    expect(momentosDoAoVivo(partida(3, true, 'MATA_MATA'))!.fimMs).toBe(10 * 60_000);
    expect(momentosDoAoVivo(partida(3, false))!.fimMs).toBe(5 * 60_000);
    const tl = timelineDaPartida(partida(5, true))!;
    const falas = roteiroAoVivo(tl);
    expect(falas.find((f) => f.id === 'meio')!.em).toBeCloseTo(225, 0);
    expect(Math.max(...falas.map((f) => f.em ?? 0))).toBeGreaterThan(400);
  });
});
