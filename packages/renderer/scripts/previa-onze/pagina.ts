/**
 * Página da prévia do onze em campo (ADR-0148/0160): uma Partida da T4 simulada no motor novo e
 * desenhada como no Ao Vivo do site (câmera seguindo a bola), sem voz.
 */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { desenharQuadroDoSite } from '../../src/efeitosDoSite.js';
import { Timeline, VELOCIDADE_AO_VIVO, definirLinhasDoOnze } from '../../src/timeline.js';
import { definirCampoDoOnze } from '../../src/video.js';

const esc = (time: TimeId, f: FormacaoT4, ovr: number): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr, habilidades: habilidadesDoPerfilT4(p, ovr) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: ovr - 3, habilidades: habilidadesDoPerfilT4(p, ovr - 3) })),
});
const SEED = Number((globalThis as unknown as { SEED?: number }).SEED ?? 21);
const linhas = (globalThis as unknown as { LINHAS?: [number, number] }).LINHAS;
if (linhas) definirLinhasDoOnze(linhas[0], linhas[1]);
const e = { mandante: esc('ONC', '4-3-3', 72), visitante: esc('CAP', '4-4-2', 70) };
const r = simularPartidaT4({ ...e, seed: SEED, fase: 'LIGA', formacao: { mandante: '4-3-3', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL' });
const tl = new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
const nomes = { mandante: e.mandante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_onca`), visitante: e.visitante.jogadores.map((j) => `@${j.posicao.toLowerCase()}_capi`) };

const rotulo = (l: LanceT4): string => {
  if (l.bolaParada === 'ESCANTEIO') return 'Escanteio';
  if (l.rota === 'LADO') return l.cruzamento ? `Lado: corrida e cruzamento (${l.flanco?.toLowerCase()})` : l.corte ? `Lado: corrida e corte para dentro` : 'Lado: o lateral segura a corrida';
  if (l.rota === 'LANCAMENTO') return 'Lançamento nas costas da zaga';
  if (l.rota === 'MEIO') return l.volante && l.tipo === 'DESARME' && !l.finalizador ? 'Meio: o volante desarma o criador' : 'Meio: criador × volante';
  return l.bolaParada ?? l.tipo;
};
const g = globalThis as unknown as Record<string, unknown>;
// Um exemplo de cada rota (de preferência que termine em chute ou gol), para o compilado.
const escolhidos: { i: number; nome: string }[] = [];
const quer: [string, (l: LanceT4) => boolean][] = [
  ['Lado: corte', (l) => l.rota === 'LADO' && !!l.corte && !!l.finalizador && l.tipo !== 'DESARME'],
  ['Lado: cruzamento', (l) => l.rota === 'LADO' && !!l.cruzamento && l.tipo !== 'DESARME' && l.tipo !== 'BLOQUEIO'],
  ['Lado: cruzamento cortado', (l) => l.rota === 'LADO' && !!l.cruzamento && (l.tipo === 'DESARME' || l.tipo === 'BLOQUEIO')],
  ['Lançamento', (l) => l.rota === 'LANCAMENTO' && l.tipo !== 'DESARME'],
  ['Meio', (l) => l.rota === 'MEIO' && l.tipo !== 'DESARME'],
  ['Gol', (l) => l.tipo === 'GOL'],
];
for (const [nome, f] of quer) {
  const i = (r.lances as LanceT4[]).findIndex((l, k) => f(l) && !escolhidos.some((x) => x.i === k));
  if (i >= 0) escolhidos.push({ i, nome });
}
g.INFO = { gols: r.gols, lances: r.lances.length, duracao: tl.duracao / VELOCIDADE_AO_VIVO, escolhidos: escolhidos.map((x) => ({ ...x, de: tl.janelas[x.i]!.inicio / VELOCIDADE_AO_VIVO, ate: tl.janelas[x.i]!.fim / VELOCIDADE_AO_VIVO })) };
g.desenhar = (c: HTMLCanvasElement, s: number, texto: string, campo = 1.5) => {
  definirCampoDoOnze(campo);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  const t = Math.min(tl.duracao, s * VELOCIDADE_AO_VIVO);
  desenharQuadroDoSite(ctx, tl, t, { times: tl.resultado.times, nomes });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const j = tl.janelas.find((x) => t >= x.inicio && t <= x.fim);
  const legenda = texto + (j ? rotulo(j.lance as LanceT4) : 'toque de bola');
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, c.height - 64, c.width, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(legenda, c.width / 2, c.height - 24);
};
