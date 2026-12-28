import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type TimeId } from '@liga/shared';
import { simularPartidaT4, type ResultadoPartida, type SlotRef } from '@liga/sim';
import { Timeline, VELOCIDADE_AO_VIVO } from '../src/timeline.js';
import { mundoX, mundoZ } from '../src/visao3d/medidas.js';

const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })) });
const jogos = Array.from({ length: 40 }, (_, i) => {
  const e = { mandante: esc('ONC'), visitante: esc('CAP') };
  const r = simularPartidaT4({ ...e, seed: i + 1, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true });
  return new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
});
const rebotes = jogos.flatMap((tl) => tl.janelas.flatMap((j, i) => (j.lance.rebote ? [{ tl, j, i, antes: tl.janelas[i - 1]! }] : [])));

describe('Rebote no onze em campo (ADR-0225)', () => {
  it('a sobra se resolve logo: no máximo 4,5 s de Ao Vivo depois da defesa', () => {
    expect(rebotes.length).toBeGreaterThan(30);
    for (const { j, antes } of rebotes) expect((j.resolucao - antes.resolucao) / VELOCIDADE_AO_VIVO).toBeLessThan(4.5);
  });

  it('a bola fica na área e alguém chega nela: quem chuta ou o zagueiro que afasta', () => {
    for (const { tl, j, i } of rebotes) {
      expect(tl.planos[i]!.estilo).toBe('REBOTE');
      const quem: SlotRef = j.lance.tipo === 'DESARME' ? j.lance.defensor : j.lance.finalizador!;
      const f = tl.planos[i]!.bola.find((b) => b.tipo === 'POSSE')!.de;
      const t = j.inicio + f * (j.fim - j.inicio);
      const [b, p] = [tl.bolaNoInstante(t).pos, tl.posicaoNoInstante(quem, t)];
      expect(Math.hypot(mundoX(b) - mundoX(p), mundoZ(b) - mundoZ(p))).toBeLessThan(2.5);
    }
  });
});
