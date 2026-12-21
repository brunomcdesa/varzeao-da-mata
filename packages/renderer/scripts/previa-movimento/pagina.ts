/**
 * Página da prévia do movimento de quem está fora do lance (T5): a mesma Partida desenhada como
 * hoje (T4) e com a pressão, o apoio e a cobertura (T5), lado a lado, no meio de cada tipo de jogada.
 */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, VERSAO_SIM_T4, type EscalacaoT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { desenharQuadroDoSite } from '../../src/efeitosDoSite.js';
import { Timeline, VELOCIDADE_AO_VIVO } from '../../src/timeline.js';
import { definirCampoDoOnze } from '../../src/video.js';

const esc = (time: TimeId, f: FormacaoT4, ovr: number): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr, habilidades: habilidadesDoPerfilT4(p, ovr) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: ovr - 3, habilidades: habilidadesDoPerfilT4(p, ovr - 3) })),
});
const SEED = Number((globalThis as unknown as { SEED?: number }).SEED ?? 21);
const e = { mandante: esc('ONC', '4-3-3', 72), visitante: esc('CAP', '4-3-3', 70) };
const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
const depois = simularPartidaT4({ ...e, seed: SEED, fase: 'LIGA', formacao: { mandante: '4-3-3', visitante: '4-3-3' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', escalaDoGanho: 0.5 }) as unknown as ResultadoPartida;
const antes = { ...depois, versaoSim: VERSAO_SIM_T4 } as ResultadoPartida;
const tlDepois = new Timeline(depois, escalacoes);
const tlAntes = new Timeline(antes, escalacoes);
const nomes = { mandante: e.mandante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_onca`), visitante: e.visitante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_capi`) };

const ROTULO: Record<string, string> = { TABELA: 'Tabela', INDIVIDUAL: 'Drible', CHUTE_DE_LONGE: 'Chute de longe', LANCAMENTO: 'Lançamento', DESARME: 'Volante corta a tabela' };
const g = globalThis as unknown as Record<string, unknown>;
const escolhidos: { estilo: string; segundos: number; de: number; ate: number }[] = [];
for (const estilo of Object.keys(ROTULO)) {
  // Na tabela, de preferência uma criação do Meio com volante: é o duelo de Passe × Marcação que a sim já faz (ADR-0203).
  const doMeio = (k: number) => (estilo !== 'TABELA' && estilo !== 'DESARME') || ((tlDepois.janelas[k]!.lance as LanceT4).rota === 'MEIO' && !!(tlDepois.janelas[k]!.lance as LanceT4).volante && (tlDepois.janelas[k]!.lance.tipo === 'DESARME') === (estilo === 'DESARME'));
  const i = tlDepois.planos.findIndex((p, k) => p.estilo === estilo && tlDepois.janelas[k]!.lance.tipo !== 'FALTA' && doMeio(k));
  if (i < 0) continue;
  const j = tlDepois.janelas[i]!;
  escolhidos.push({ estilo, segundos: (j.inicio + 0.55 * (j.fim - j.inicio)) / VELOCIDADE_AO_VIVO, de: j.inicio / VELOCIDADE_AO_VIVO, ate: j.fim / VELOCIDADE_AO_VIVO });
}
g.INFO = escolhidos;
g.desenhar = (c: HTMLCanvasElement, segundos: number, estilo: string, novo: boolean) => {
  definirCampoDoOnze(1.5);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  const tl = novo ? tlDepois : tlAntes;
  desenharQuadroDoSite(ctx, tl, Math.min(tl.duracao, segundos * VELOCIDADE_AO_VIVO), { times: tl.resultado.times, nomes });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, c.height - 64, c.width, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${ROTULO[estilo]} · ${novo ? 'T5: com movimento' : 'antes'}`, c.width / 2, c.height - 24);
};
