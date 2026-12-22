/**
 * Página da prévia das Jogadas da T5 (ADR-0203): para cada Formação, um lance em que ela faz a
 * sua Jogada, no ritmo do Ao Vivo, com o nome embaixo do placar.
 */
import { FORMACOES_T5, JOGADA_DA_FORMACAO_T5, NOME_DA_JOGADA_T5, habilidadesDoPerfilT4, nomeDaFormacaoT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { desenharQuadroDoSite } from '../../src/efeitosDoSite.js';
import { Timeline, VELOCIDADE_AO_VIVO } from '../../src/timeline.js';
import { definirCampoDoOnze } from '../../src/video.js';

const esc = (time: TimeId, f: FormacaoT4, ovr: number): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr, habilidades: habilidadesDoPerfilT4(p, ovr) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: ovr - 3, habilidades: habilidadesDoPerfilT4(p, ovr - 3) })),
});
const g = globalThis as unknown as Record<string, unknown>;
const clipes: { formacao: FormacaoT4; tl: Timeline; nomes: Record<'mandante' | 'visitante', string[]>; de: number; ate: number }[] = [];
for (const f of FORMACOES_T5) {
  const rival: FormacaoT4 = f === '4-4-2 (T5)' ? '4-3-3' : '4-4-2 (T5)';
  const e = { mandante: esc('ONC', f, 70), visitante: esc('CAP', rival, 70) };
  for (let seed = 1; seed < 60; seed++) {
    const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: f, visitante: rival }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true });
    const i = (r.lances as LanceT4[]).findIndex((l) => l.jogada?.lado === 'mandante' && l.tipo !== 'FALTA' && (l.tipo === 'GOL' || l.tipo === 'DEFESA' || l.jogada.tipo === 'COBERTURA' || l.jogada.tipo === 'BLITZ'));
    if (i < 0) continue;
    const tl = new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
    const k = tl.janelas.findIndex((j) => j.lance === r.lances[i]);
    if (k < 0) continue;
    const j = tl.janelas[k]!;
    const nomes = { mandante: e.mandante.jogadores.map((x) => `@${x.posicao.toLowerCase()}_onca`), visitante: e.visitante.jogadores.map((x) => `@${x.posicao.toLowerCase()}_capi`) };
    clipes.push({ formacao: f, tl, nomes, de: j.inicio / VELOCIDADE_AO_VIVO, ate: j.fim / VELOCIDADE_AO_VIVO });
    break;
  }
}
g.INFO = clipes.map((c) => ({ formacao: c.formacao, de: c.de, ate: c.ate }));
g.desenhar = (c: HTMLCanvasElement, indice: number, segundos: number) => {
  const clipe = clipes[indice]!;
  definirCampoDoOnze(1.5);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  desenharQuadroDoSite(ctx, clipe.tl, Math.min(clipe.tl.duracao, segundos * VELOCIDADE_AO_VIVO), { times: clipe.tl.resultado.times, nomes: clipe.nomes });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, c.height - 64, c.width, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Onça no ${nomeDaFormacaoT4(clipe.formacao)} · ${NOME_DA_JOGADA_T5[JOGADA_DA_FORMACAO_T5[clipe.formacao]!]}`, c.width / 2, c.height - 24);
};
