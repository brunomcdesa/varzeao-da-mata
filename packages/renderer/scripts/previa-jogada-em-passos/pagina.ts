/**
 * Página da prévia da Jogada em passos (ADR-0212): o Ao Vivo em tempo real, a T5 sem os passos
 * (antes) e com eles (depois), com a legenda do que está na tela.
 */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type LanceT4, type ResultadoPartida, type SlotRef } from '@liga/sim';
import { desenharQuadro } from '../../src/desenho.js';
import { definirBolaBuscada } from '../../src/construcao.js';
import { Timeline, VELOCIDADE_AO_VIVO } from '../../src/timeline.js';
import { cameraQueSegue, definirCampoDoOnze } from '../../src/video.js';

const esc = (time: TimeId, f: FormacaoT4, ovr: number): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr, habilidades: habilidadesDoPerfilT4(p, ovr) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: ovr - 3, habilidades: habilidadesDoPerfilT4(p, ovr - 3) })),
});
const g = globalThis as unknown as Record<string, unknown>;
const SEED = Number(g.SEED ?? 3);
const DURACAO = Number(g.DURACAO ?? 40);
const e = { mandante: esc('ONC', '4-3-3', 72), visitante: esc('CAP', '4-4-2', 70) };
const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
const entrada = { ...e, seed: SEED, fase: 'LIGA' as const, formacao: { mandante: '4-3-3' as FormacaoT4, visitante: '4-4-2' as FormacaoT4 }, postura: { mandante: 'OFENSIVA' as const, visitante: 'EQUILIBRADA' as const }, juiz: 'NORMAL' as const, escalaDoGanho: 0.5 };
// BUSCA=1: os dois lados na T5; o antes sem a bola buscada (ela voa sozinha até o pé), o depois com.
const BUSCA = Boolean(g.BUSCA);
if (BUSCA) definirBolaBuscada(false);
const tlAntes = new Timeline(simularPartidaT4(BUSCA ? { ...entrada, t5: true } : entrada) as unknown as ResultadoPartida, escalacoes);
definirBolaBuscada(true);
const tlDepois = new Timeline(simularPartidaT4({ ...entrada, t5: true }) as unknown as ResultadoPartida, escalacoes);
const nome = (s: SlotRef | undefined) => (s ? `${e[s.lado].jogadores[s.indice]!.posicao.toLowerCase()}_${s.lado === 'mandante' ? 'onça' : 'capi'}` : '');
const nomes = { mandante: e.mandante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_onca`), visitante: e.visitante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_capi`) };

// O trecho do depois com mais passos em DURACAO segundos (o antes mostra o mesmo minuto do jogo).
// Com BUSCA, o trecho com mais bolas soltas buscadas.
const buscadas = (t0: number) => (tlDepois as unknown as { faixas: { inicio: number; fim: number; plano: { bola: { tipo: string; buscada?: true }[] } }[] }).faixas.filter((f) => f.inicio >= t0 && f.fim <= t0 + DURACAO * VELOCIDADE_AO_VIVO).reduce((s, f) => s + f.plano.bola.filter((b) => b.tipo === 'POSSE' && b.buscada).length, 0);
const passosAte = (t0: number) => (BUSCA ? buscadas(t0) : tlDepois.janelas.filter((j) => j.inicio >= t0 && j.fim <= t0 + DURACAO * VELOCIDADE_AO_VIVO).reduce((s, j) => s + ((j.lance as LanceT4).passos?.length ?? 0), 0));
let melhor = 600;
for (let t0 = 600; t0 < tlDepois.duracaoDoJogo - DURACAO * VELOCIDADE_AO_VIVO; t0 += 100) if (passosAte(t0) > passosAte(melhor)) melhor = t0;
g.INFO = { de: melhor / VELOCIDADE_AO_VIVO, ate: melhor / VELOCIDADE_AO_VIVO + DURACAO };

const legenda = (tl: Timeline, t: number): string => {
  const i = tl.janelas.findIndex((j) => j.inicio <= t && t < j.fim);
  if (i < 0) return 'toque de bola';
  const j = tl.janelas[i]!;
  const p = tl.passoDaConstrucao(i, t);
  if (p) return p.tipo === 'TOQUE' ? `${nome(p.de)} toca para ${nome(p.para)}` : p.tipo === 'CONDUCAO' ? `${nome(p.de)} conduz` : `${nome(p.de)} parte para cima de ${nome(p.marcador)}`;
  return t < j.resolucao ? `jogada: ${(j.lance as LanceT4).rota ?? j.lance.bolaParada ?? ''}` : j.lance.tipo.toLowerCase();
};

g.desenhar = (c: HTMLCanvasElement, segundos: number, novo: boolean) => {
  definirCampoDoOnze(1.5);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  const tl = novo ? tlDepois : tlAntes;
  const t = Math.min(tl.duracao, segundos * VELOCIDADE_AO_VIVO);
  const camera = cameraQueSegue(tl, (d) => t + d * VELOCIDADE_AO_VIVO);
  desenharQuadro(ctx, tl.estado(t), { times: tl.resultado.times, nomes, camera });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, c.height - 92, c.width, 92);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(BUSCA ? (novo ? 'DEPOIS · jogador corre até a bola' : 'ANTES · bola volta sozinha ao pé') : novo ? 'DEPOIS · Jogada em passos' : 'ANTES · toque de bola + jogada', c.width / 2, c.height - 56);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#ffd84a';
  ctx.fillText(legenda(tl, t), c.width / 2, c.height - 22);
};
