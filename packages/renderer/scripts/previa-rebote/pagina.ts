/** Página da prévia do Rebote no onze (ADR-0225): 2D e 3D, da defesa que solta a bola até o fim da sobra. */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type TimeId } from '@liga/shared';
import { simularPartidaT4, type ResultadoPartida } from '@liga/sim';
import { Timeline, VELOCIDADE_AO_VIVO, coresPara3D, desenharQuadro, efeitosDoSite, visualDoJogador, type OpcoesDesenho } from '../../src/index.js';
import { Visao3D } from '../../src/visao3d/index.js';

const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })) });
const jogos = Array.from({ length: 20 }, (_, i) => {
  const e = { mandante: esc('ONC'), visitante: esc('CAP') };
  const r = simularPartidaT4({ ...e, seed: i + 1, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true }) as unknown as ResultadoPartida;
  return new Timeline(r, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
});
type J = Timeline['janelas'][number];
const casos: [string, (j: J) => boolean][] = [
  ['Gol de rebote', (j) => j.lance.rebote === true && j.lance.tipo === 'GOL'],
  ['A zaga afasta', (j) => j.lance.rebote === true && j.lance.tipo === 'DESARME'],
  ['Defende de novo', (j) => j.lance.rebote === true && j.lance.tipo === 'DEFESA'],
];
const momentos = casos.map(([nome, serve]) => {
  for (const tl of jogos) for (const [i, j] of tl.janelas.entries()) if (serve(j)) return { nome, tl, j, de: tl.janelas[i - 1]!.resolucao };
  throw new Error(nome);
});
const nomes = Array.from({ length: 18 }, (_, i) => `@jogador${i}`);
const opcoes = (tl: Timeline) => ({ times: tl.resultado.times, nomes: { mandante: nomes, visitante: nomes } }) as OpcoesDesenho;
const visoes = new Map<Timeline, Visao3D>();
const visao = (tl: Timeline) => {
  if (!visoes.has(tl)) {
    const c = document.createElement('canvas');
    const { times } = tl.resultado;
    const v = new Visao3D(c, { timeline: tl, times, ...coresPara3D(tl, opcoes(tl)), visualDoTorcedor: (time, nome) => visualDoJogador(time, 'MEI', nome) });
    v.ajustar(540);
    visoes.set(tl, v);
  }
  return visoes.get(tl)!;
};
const g = globalThis as unknown as Record<string, unknown>;
g.DURACOES = momentos.map((m) => (m.j.resolucao - m.de) / VELOCIDADE_AO_VIVO);
/** Quadro em `s` segundos de tela contados da defesa que soltou a bola. */
g.desenhar = (i: number, s: number) => {
  const { nome, tl, de } = momentos[i]!;
  const t = de + s * VELOCIDADE_AO_VIVO;
  const ctx = (document.getElementById('c') as HTMLCanvasElement).getContext('2d')!;
  const folha = document.createElement('canvas');
  folha.width = 540;
  folha.height = 960;
  const e = tl.estado(t);
  desenharQuadro(folha.getContext('2d')!, e, { ...opcoes(tl), ...efeitosDoSite(tl, t) });
  ctx.drawImage(folha, 0, 0);
  const v = visao(tl);
  v.desenhar(e, t);
  ctx.drawImage(v.canvas, 540, 0, 540, 960);
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(0, 900, 1080, 60);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(nome, 540, 938);
};
