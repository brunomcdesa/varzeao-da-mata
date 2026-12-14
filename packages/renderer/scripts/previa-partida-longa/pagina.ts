/**
 * Página da prévia da Partida longa (ADR-0161): a mesma Partida simulada na T3 (5 min) e na T4
 * (8 min), desenhada como no Ao Vivo do site, sem voz.
 */
import { habilidadesDoPerfil, type Escalacao, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida } from '@liga/sim';
import { desenharQuadroDoSite } from '../../src/efeitosDoSite.js';
import { Timeline, VELOCIDADE_AO_VIVO } from '../../src/timeline.js';

const FORMACAO: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const esc = (time: TimeId, ovr: number): Escalacao => ({ time, jogadores: FORMACAO.map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) })) });
const SEED = 11;
const e = { mandante: esc('ONC', 72), visitante: esc('CAP', 69) };
const base = { ...e, seed: SEED, fase: 'LIGA' as const, t2: { postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const }, t3: { juiz: 'NORMAL' as const } };
const tls = { T3: new Timeline(simularPartida(base), e), T4: new Timeline(simularPartida({ ...base, t4: {} }), e) };
const nomes = { mandante: FORMACAO.map(() => null), visitante: FORMACAO.map(() => null) };

const g = globalThis as unknown as Record<string, unknown>;
g.INFO = Object.fromEntries(Object.entries(tls).map(([k, tl]) => [k, { duracao: tl.duracao / VELOCIDADE_AO_VIVO, lances: tl.resultado.lances.length, gols: tl.resultado.gols }]));
/** Desenha o quadro do Ao Vivo `s` segundos depois do Apito, com uma faixa de rótulo em cima. */
g.desenhar = (c: HTMLCanvasElement, qual: 'T3' | 'T4', s: number, rotulo: string) => {
  const tl = tls[qual];
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  desenharQuadroDoSite(ctx, tl, Math.min(tl.duracao, s * VELOCIDADE_AO_VIVO), { times: tl.resultado.times, nomes });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, c.height - 70, c.width, 70);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  const m = Math.floor(s / 60), ss = String(Math.floor(s % 60)).padStart(2, '0');
  ctx.fillText(`${rotulo} · ${m}:${ss} de Ao Vivo`, c.width / 2, c.height - 24);
};
