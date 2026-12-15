import { describe, expect, it } from 'vitest';
import { temPacoteDoReplay } from '@liga/shared';
import { partidaDeTeste } from '../scripts/gravacao.js';
import { Timeline, VELOCIDADE_AO_VIVO } from '../src/timeline.js';
import { ZOOM_DE_SEGUIR, cameraDoSeguido, lugarDoSeguido } from '../src/efeitosDoSite.js';
import { linhaDaPosicao } from '../src/visaoTatica.js';
import { COLUNAS, LINHAS } from '../src/pixel.js';

const casos = [3, 8, 42, 77].map((seed) => {
  const p = partidaDeTeste(seed, 'CAP', 'ONC', undefined, 'LIGA', true);
  return new Timeline(p.resultado, p.escalacoes);
});

describe('Pacote do Replay (ADR-0179)', () => {
  it('liga na Temporada 5', () => {
    expect([0, 4, 5, 6].map(temPacoteDoReplay)).toEqual([false, false, true, true]);
  });

  it('a câmera de Seguir nunca sai do cenário e anda sem saltos', () => {
    for (const tl of casos)
      for (const slot of [{ lado: 'mandante', indice: 5 }, { lado: 'visitante', indice: 0 }] as const) {
        let antes = cameraDoSeguido(tl, 0, slot);
        for (let t = 1; t < tl.duracaoDoJogo; t += VELOCIDADE_AO_VIVO / 30) {
          const c = cameraDoSeguido(tl, t, slot);
          expect(c.cx).toBeGreaterThanOrEqual(COLUNAS / 2 / ZOOM_DE_SEGUIR);
          expect(c.cx).toBeLessThanOrEqual(COLUNAS - COLUNAS / 2 / ZOOM_DE_SEGUIR);
          expect(c.cy).toBeGreaterThanOrEqual(LINHAS / 2 / ZOOM_DE_SEGUIR);
          expect(c.cy).toBeLessThanOrEqual(LINHAS - LINHAS / 2 / ZOOM_DE_SEGUIR);
          if (t > 1.1) expect(Math.hypot(c.cx - antes.cx, c.cy - antes.cy)).toBeLessThan(6);
          antes = c;
        }
      }
  });

  it('segue a pessoa, e não o lugar: o titular sai de cena na troca e o reserva entra', () => {
    let trocas = 0;
    for (const tl of casos)
      for (const x of tl.trocas) {
        trocas++;
        const titular = { lado: x.lado, ocupante: x.saiu };
        const reserva = { lado: x.lado, ocupante: x.ocupante };
        expect(lugarDoSeguido(tl, x.t - 1, titular)).toEqual({ lado: x.lado, indice: x.lugar });
        expect(lugarDoSeguido(tl, x.t - 1, reserva)).toBeNull();
        expect(lugarDoSeguido(tl, x.t + 1, titular)).toBeNull();
        expect(lugarDoSeguido(tl, x.t + 1, reserva)).toEqual({ lado: x.lado, indice: x.lugar });
      }
    expect(trocas).toBeGreaterThan(0);
  });

  it('na Visão tática, os pontas atacam no 4-3-3 e fecham o meio nas outras', () => {
    expect(linhaDaPosicao('PON', '4-3-3')).toBe('ATAQUE');
    expect(linhaDaPosicao('PON', '4-4-2')).toBe('MEIO');
    expect(linhaDaPosicao('VOL', '4-2-3-1')).toBe('VOLANTES');
    expect(linhaDaPosicao('VOL', '3-5-2')).toBe('MEIO');
    expect(linhaDaPosicao('LAT')).toBe('DEFESA');
    expect(linhaDaPosicao('GOL')).toBe('GOL');
  });
});
