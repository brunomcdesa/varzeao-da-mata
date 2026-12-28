import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type TimeId } from '@liga/shared';
import { simularPartidaT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { noCampo, lugarDoLetreiroDoGol } from '../src/desenho.js';
import { LINHAS } from '../src/pixel.js';
import { FESTA_DO_GOL, Timeline } from '../src/timeline.js';
import { comFestaDoGol } from '../src/video.js';
import { efeitosDoSite } from '../src/efeitosDoSite.js';
import { pecasDaComemoracao } from '../src/visao3d/aderecos.js';
import { comemoraEm } from '../src/visao3d/comemoracoes.js';

/** A comemoração do gol em destaque, só na T5 (ADR-0225). */
const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-3-3').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 72, habilidades: habilidadesDoPerfilT4(posicao, 72) })) });
const e = { mandante: esc('ONC'), visitante: esc('CAP') };
const jogo = (seed: number, t5: boolean) => {
  const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: '4-3-3', visitante: '4-3-3' }, postura: { mandante: 'OFENSIVA', visitante: 'OFENSIVA' }, juiz: 'NORMAL', ...(t5 ? { regrasT5: true } : {}) } as never);
  return new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
};
const T5 = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => jogo(s, true));
const gols = (tl: Timeline) => tl.janelas.map((j, i) => ({ j, i })).filter(({ j }) => j.lance.tipo === 'GOL');

describe('Comemoração do gol em destaque (T5)', () => {
  it('quem marcou fica parado comemorando e a bola só rola depois', () => {
    let n = 0;
    for (const tl of T5) for (const { j, i } of gols(tl)) {
      const prox = tl.janelas[i + 1];
      // Jogo com lances demais: a festa cabe onde der.
      if (!prox || prox.inicio - j.resolucao < FESTA_DO_GOL.saida + 20) continue;
      n++;
      const slot = j.lance.finalizador!;
      const em = (s: number) => tl.posicaoNoInstante(slot, j.resolucao + s);
      const [a, b] = [em(26), em(FESTA_DO_GOL.ate - 2)];
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.02);
      const q = tl.estado(j.resolucao + 40).jogadores.find((x) => !x.saindo && x.slot.lado === slot.lado && x.slot.indice === slot.indice)!;
      expect(q.acao).toBe('COMEMORANDO');
      // Ninguém dá a saída enquanto ele comemora: a bola ou está com o goleiro, ou voltando, ou no meio.
      const toque = tl.bolaNoToque(j.resolucao + FESTA_DO_GOL.ate);
      expect(toque?.tipo === 'PASSE' ? toque.para : toque?.tipo === 'POSSE' ? toque.com?.posicao : null).toSatisfy((x: unknown) => x === null || x === 'GOL');
      expect(tl.estado(j.resolucao + FESTA_DO_GOL.saida + 1).festa).toBeUndefined();
    }
    expect(n).toBeGreaterThan(8);
  });

  it('a Partida não fica mais longa, e os lances seguem em ordem', () => {
    T5.forEach((tl) => {
      expect(tl.duracaoDoJogo).toBe(9000);
      tl.janelas.forEach((j, i) => {
        expect(j.fim).toBeGreaterThan(j.resolucao);
        expect(j.fim).toBeLessThanOrEqual(tl.duracaoDoJogo + 1e-6);
        if (i) expect(j.inicio).toBeGreaterThanOrEqual(tl.janelas[i - 1]!.fim - 1e-6);
      });
      // Gol no último lance: ainda dá tempo de ver a comemoração.
      const u = tl.janelas.at(-1)!;
      if (u.lance.tipo === 'GOL') expect(tl.duracaoDoJogo - u.resolucao).toBeGreaterThan(FESTA_DO_GOL.ate);
    });
  });

  it('até a T4 nada muda: sem festa e com a câmera de sempre', () => {
    const tl = jogo(3, false);
    for (const { j } of gols(tl)) {
      const t = j.resolucao + 30;
      expect(tl.estado(t).festa).toBeUndefined();
      const c = { cx: 100, cy: 200, zoom: 1.2 };
      expect(comFestaDoGol(tl, t, c)).toBe(c);
    }
  });

  it('no 2D, quem marcou fica na metade da tela que o letreiro deixa livre', () => {
    for (const tl of T5) for (const { j } of gols(tl)) {
      const t = j.resolucao + 40;
      const festa = tl.festaEm(t)!;
      const c = comFestaDoGol(tl, t, efeitosDoSite(tl, t).camera!);
      const p = noCampo(tl.posicaoNoInstante(festa.slot, t));
      const y = (p.y - c.cy) * c.zoom + LINHAS / 2;
      const l = lugarDoLetreiroDoGol(festa.golEmCima);
      if (festa.golEmCima) expect(y).toBeLessThan(l.faixa);
      else expect(y - 30).toBeGreaterThan(l.torcida + 40);
      expect(y).toBeGreaterThan(70);
      expect(y).toBeLessThan(LINHAS);
    }
  });

  it('3D: o Pulo do trovão tem dois raios juntos, e o Boxe tem luvas nas duas mãos', () => {
    const q = comemoraEm(true);
    const em = (f: number) => q.de + f * (q.ate - q.de);
    const raios = pecasDaComemoracao('TROVAO', em(0.8), 'ONC', q).filter((x) => x.forma === 'RAIO');
    expect(raios.map((r) => Math.sign(r.p[0])).sort()).toEqual([-1, 1]);
    // Tamanho negativo vira a face do avesso e o raio some.
    for (const r of raios) expect(Math.min(...r.e)).toBeGreaterThan(0);
    const maos = new Set(pecasDaComemoracao('BOXE', em(0.3), 'ONC', q).map((x) => x.em));
    expect(maos.has('MAO_E') && maos.has('MAO_D')).toBe(true);
  });
});
