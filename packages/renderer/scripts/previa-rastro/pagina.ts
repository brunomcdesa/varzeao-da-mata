/** Página da prévia do Rastro de fogo em todo chute (ADR-0224): 2D antes, 2D depois e 3D depois. */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type TimeId } from '@liga/shared';
import { simularPartidaT4, type ResultadoPartida } from '@liga/sim';
import { Timeline, VELOCIDADE_AO_VIVO, coresPara3D, desenharQuadro, efeitosDoSite, visualDoJogador, type OpcoesDesenho } from '../../src/index.js';
import { Visao3D } from '../../src/visao3d/index.js';

const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })) });
const jogos = Array.from({ length: 8 }, (_, i) => {
  const e = { mandante: esc('ONC'), visitante: esc('CAP') };
  const r = simularPartidaT4({ ...e, seed: i + 1, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true }) as unknown as ResultadoPartida;
  return new Timeline(r, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
});
type J = Timeline['janelas'][number];
const casos: [string, (j: J) => boolean][] = [
  ['Gol', (j) => j.lance.tipo === 'GOL' && !j.lance.bolaParada],
  ['Defesa', (j) => j.lance.tipo === 'DEFESA' && !j.lance.bolaParada],
  ['Para fora', (j) => j.lance.tipo === 'FORA' && !j.lance.trave && !j.lance.bolaParada],
  ['Trave', (j) => j.lance.trave === true],
];
const momentos = casos.map(([nome, serve]) => {
  for (const tl of jogos) for (const j of tl.janelas) if (serve(j)) return { nome, tl, j };
  throw new Error(nome);
});
const fogo = Array.from({ length: 18 }, () => ({ RASTRO: 'RASTRO_FOGO' }));
const nomes = Array.from({ length: 18 }, (_, i) => `@jogador${i}`);
const opcoes = (tl: Timeline) => ({ times: tl.resultado.times, nomes: { mandante: nomes, visitante: nomes }, itens: { mandante: fogo, visitante: fogo } }) as OpcoesDesenho;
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
g.QUANTOS = momentos.length;
/** Quadro em `s` segundos de tela contados da chegada do chute (negativo = antes). */
g.desenhar = (i: number, s: number, rotulo: string) => {
  const { nome, tl, j } = momentos[i]!;
  const t = j.resolucao + s * VELOCIDADE_AO_VIVO;
  const tela = document.getElementById('c') as HTMLCanvasElement;
  const ctx = tela.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const folha = document.createElement('canvas');
  folha.width = 540;
  folha.height = 960;
  for (const depois of [false, true]) {
    const { chute, ...resto } = tl.estado(t);
    // Antes: só no chute que vira gol, do tamanho comum.
    const e = depois ? tl.estado(t) : { ...resto, ...(chute?.gol ? { chute: { ...chute, gol: false } } : {}) };
    const ef = efeitosDoSite(tl, t);
    desenharQuadro(folha.getContext('2d')!, e, { ...opcoes(tl), ...ef });
    ctx.drawImage(folha, depois ? 540 : 0, 0);
  }
  const v = visao(tl);
  v.desenhar(tl.estado(t), t);
  ctx.drawImage(v.canvas, 1080, 0, 540, 960);
  ['2D ANTES', '2D DEPOIS', '3D DEPOIS'].forEach((x, k) => {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(k * 540, 900, 540, 60);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`${nome} · ${x} · ${rotulo}`, k * 540 + 270, 938);
  });
};
