import { describe, expect, it } from 'vitest';
import { NOME_DO_ENCAIXE, habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type TimeId } from '@liga/shared';
import { simularPartidaT4, type ResultadoPartida } from '@liga/sim';
import { Timeline } from '../src/timeline.js';

const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })) });
const jogos = Array.from({ length: 12 }, (_, i) => {
  const e = { mandante: esc('ONC'), visitante: esc('CAP') };
  const r = simularPartidaT4({ ...e, seed: i + 1, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true });
  return new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
});

describe('Rastro de fogo em todo chute (ADR-0224)', () => {
  it('todo lance com chute a gol tem o chute no ar, com quem chutou, e só o gol conta como gol', () => {
    const tipos = new Set<string>();
    let paradas = 0;
    for (const tl of jogos)
      for (const j of tl.janelas) {
        if (!['GOL', 'DEFESA', 'FORA'].includes(j.lance.tipo)) continue;
        const { chute } = tl.estado(j.resolucao - 0.5);
        expect(chute, `${j.lance.tipo} ${j.lance.bolaParada}`).toEqual({ de: j.lance.finalizador ?? j.lance.criador, gol: j.lance.tipo === 'GOL' });
        tipos.add(j.lance.trave ? 'TRAVE' : j.lance.tipo);
        if (j.lance.bolaParada) paradas++;
      }
    expect([...tipos].sort()).toEqual(['DEFESA', 'FORA', 'GOL', 'TRAVE']);
    expect(paradas).toBeGreaterThan(0);
  });

  it('não tem chute no toque de bola, no desarme nem no começo da jogada', () => {
    for (const tl of jogos) {
      for (const j of tl.janelas) {
        expect(tl.estado(j.inicio + 0.1).chute).toBeUndefined();
        if (j.lance.tipo === 'DESARME') expect(tl.chuteEm(j.resolucao)).toBeNull();
      }
      for (let t = 0; t < tl.duracaoDoJogo; t += 5) if (tl.bolaNoToque(t)) expect(tl.chuteEm(t)).toBeNull();
    }
  });

  it('o Encaixe se chama Rastro do chute', () => {
    expect(NOME_DO_ENCAIXE.RASTRO).toBe('Rastro do chute');
  });
});
