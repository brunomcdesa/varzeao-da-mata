/**
 * Página da prévia do visual da T5 (ADR-0211): a mesma Partida desenhada como hoje e com a corrida
 * no ritmo da velocidade, o chute em 3 tempos, a bola girando e as sombras novas, na câmera do Reels.
 */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type ResultadoPartida } from '@liga/sim';
import { desenharQuadro } from '../../src/desenho.js';
import { Timeline, VELOCIDADE_AO_VIVO } from '../../src/timeline.js';
import { cameraQueSegue, definirCampoDoOnze } from '../../src/video.js';

const esc = (time: TimeId, f: FormacaoT4, ovr: number): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr, habilidades: habilidadesDoPerfilT4(p, ovr) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: ovr - 3, habilidades: habilidadesDoPerfilT4(p, ovr - 3) })),
});
const SEED = Number((globalThis as unknown as { SEED?: number }).SEED ?? 3);
const e = { mandante: esc('ONC', '4-3-3', 72), visitante: esc('CAP', '4-4-2', 70) };
const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
const r = simularPartidaT4({ ...e, seed: SEED, fase: 'LIGA', formacao: { mandante: '4-3-3', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', escalaDoGanho: 0.5 }) as unknown as ResultadoPartida;
const tlDepois = new Timeline(r, escalacoes);
const tlAntes = new Timeline(r, escalacoes);
(tlAntes as unknown as { visualT5: boolean }).visualT5 = false;
const nomes = { mandante: e.mandante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_onca`), visitante: e.visitante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_capi`) };

const ROTULO: Record<string, string> = { CHUTE_DE_LONGE: 'Chute de longe', TABELA: 'Tabela', CRUZAMENTO: 'Cruzamento', LANCAMENTO: 'Lançamento' };
const g = globalThis as unknown as Record<string, unknown>;
const escolhidos: { estilo: string; de: number; ate: number }[] = [];
for (const estilo of Object.keys(ROTULO)) {
  const i = tlDepois.planos.findIndex((p, k) => p.estilo === estilo && tlDepois.janelas[k]!.lance.tipo !== 'FALTA');
  if (i < 0) continue;
  const j = tlDepois.janelas[i]!;
  escolhidos.push({ estilo, de: j.inicio / VELOCIDADE_AO_VIVO, ate: j.fim / VELOCIDADE_AO_VIVO });
}
g.INFO = escolhidos;
g.desenhar = (c: HTMLCanvasElement, segundos: number, estilo: string, novo: boolean) => {
  definirCampoDoOnze(1.5);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  const tl = novo ? tlDepois : tlAntes;
  const t = Math.min(tl.duracao, segundos * VELOCIDADE_AO_VIVO);
  const camera = cameraQueSegue(tl, (d) => t + d * VELOCIDADE_AO_VIVO);
  desenharQuadro(ctx, tl.estado(t), { times: tl.resultado.times, nomes, camera });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, c.height - 64, c.width, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${ROTULO[estilo]} · ${novo ? 'T5: visual novo' : 'antes'}`, c.width / 2, c.height - 24);
};
