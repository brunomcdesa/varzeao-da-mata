import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type TimeId } from '@liga/shared';
import { simularPartidaT4, type ResultadoPartida, type SlotRef } from '@liga/sim';
import { Timeline, VELOCIDADE_AO_VIVO } from '../src/timeline.js';
import { Gestos } from '../src/visao3d/gestos.js';
import { mundoX, mundoZ } from '../src/visao3d/medidas.js';

const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })) });
const jogos = Array.from({ length: 40 }, (_, i) => {
  const e = { mandante: esc('ONC'), visitante: esc('CAP') };
  const r = simularPartidaT4({ ...e, seed: i + 1, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true });
  return new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
});
const rebotes = jogos.flatMap((tl) => tl.janelas.flatMap((j, i) => (j.lance.rebote ? [{ tl, j, i, antes: tl.janelas[i - 1]! }] : [])));

describe('Rebote no onze em campo (ADR-0225)', () => {
  it('a sobra se resolve logo: no máximo 3,5 s de Ao Vivo depois da defesa', () => {
    expect(rebotes.length).toBeGreaterThan(30);
    for (const { j, antes } of rebotes) expect((j.resolucao - antes.resolucao) / VELOCIDADE_AO_VIVO).toBeLessThan(3.5);
  });

  const longe = (tl: Timeline, t: number, s: SlotRef) => {
    const [b, p] = [tl.bolaNoInstante(t).pos, tl.posicaoNoInstante(s, t)];
    return Math.hypot(mundoX(b) - mundoX(p), mundoZ(b) - mundoZ(p));
  };

  it('o goleiro espalma: a bola sai da mão dele na hora e cai longe, sem parar', () => {
    for (const { tl, antes } of rebotes) {
      const g = antes.lance.defensor;
      expect(longe(tl, antes.resolucao + 0.4 * VELOCIDADE_AO_VIVO, g)).toBeGreaterThan(1.5);
      expect(longe(tl, antes.fim, g)).toBeGreaterThan(5);
      // O goleiro ainda pode estar caindo na direção dela no primeiro instante.
      let ontem = -1;
      for (let s = 0.2; s < 0.75; s += 0.1) {
        const d = longe(tl, antes.resolucao + s * VELOCIDADE_AO_VIVO, g);
        expect(d).toBeGreaterThan(ontem);
        ontem = d;
      }
    }
  });

  it('a bola cai perto do atacante, e quem ganha a sobra está nela', () => {
    // Quem acabou de cruzar da ponta ainda vem correndo de longe: é a exceção.
    const perto = rebotes.filter(({ tl, j, antes }) => longe(tl, antes.fim, j.lance.finalizador!) < 4);
    expect(perto.length / rebotes.length).toBeGreaterThan(0.9);
    for (const { tl, j } of rebotes) {
      const quem = j.lance.tipo === 'DESARME' ? j.lance.defensor : j.lance.finalizador!;
      expect(longe(tl, j.inicio + 0.12 * (j.fim - j.inicio), quem)).toBeLessThan(2);
    }
  });

  it('na Visão 3D, a defesa do Rebote nunca segura a bola', () => {
    let vistas = 0;
    for (const { tl, antes } of rebotes) {
      const g = antes.lance.defensor;
      const gesto = new Gestos(tl).em(antes.resolucao).get(`${g.lado}${g.indice}`);
      if (!gesto?.defesa) continue;
      vistas++;
      expect(gesto.defesa.segura).toBeNull();
    }
    expect(vistas).toBeGreaterThan(rebotes.length * 0.8);
  });
});
