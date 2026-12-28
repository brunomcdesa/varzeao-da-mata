/** Página da prévia dos Estádios dos Times (ADR-0231). */
import { ESTADIOS, IDENTIDADE, habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type TimeId } from '@liga/shared';
import { simularPartidaT4, type ResultadoPartida } from '@liga/sim';
import { Timeline, VELOCIDADE_AO_VIVO, coresPara3D, desenharQuadro, visualDoJogador, type OpcoesDesenho } from '../../src/index.js';
import { cameraDoOnze } from '../../src/video.js';
import * as THREE from 'three';
import { desenharEstadio } from '../../src/estadios.js';
import { Pincel } from '../../src/pixel.js';
import { LUZ_DO_CLIMA } from '../../src/visao3d/clima.js';
import { marcaDoEstadio } from '../../src/visao3d/marcaDoEstadio.js';
import { Visao3D } from '../../src/visao3d/index.js';

const TIMES = Object.keys(ESTADIOS) as TimeId[];
const nomes = Array.from({ length: 18 }, (_, i) => `@jogador${i}`);
const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })) });
const jogo = (time: TimeId) => {
  const e = { mandante: esc(time), visitante: esc(time === 'CAP' ? 'ONC' : 'CAP') };
  // O primeiro jogo de sol com um chute no gol de cima.
  for (let seed = 1; ; seed++) {
    const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true }) as unknown as ResultadoPartida;
    const tl = new Timeline(r, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
    if (tl.t2?.clima !== 'SOL') continue;
    const j = tl.janelas.find((x) => (x.lance.tipo === 'DEFESA' || x.lance.tipo === 'GOL') && !x.lance.bolaParada && tl.bolaNoInstante(x.resolucao).pos.y < 0.2);
    if (j) return { tl, t: j.resolucao - 0.25 * VELOCIDADE_AO_VIVO };
  }
};
const opcoes = (tl: Timeline, estadio: TimeId | null) => ({ times: tl.resultado.times, nomes: { mandante: nomes, visitante: nomes }, estadio, semLetreiro: true }) as OpcoesDesenho;
const g = globalThis as unknown as Record<string, unknown>;
g.TIMES = TIMES;
g.preparar = async () => {
  if (g.FONTE) {
    for (const [nome, url] of Object.entries(g.FONTE as Record<string, string>)) document.fonts.add(await new FontFace(nome, `url(${url})`).load());
  }
};
let visao: Visao3D | null = null;
/** Um Time: 2D como no Reels (gol de cima), a Visão 3D no mesmo lance e a Marca de perto. */
g.desenhar = (time: TimeId, padrao = false) => {
  const { tl, t } = jogo(time);
  const tela = document.getElementById('c') as HTMLCanvasElement;
  const ctx = tela.getContext('2d')!;
  const folha = document.createElement('canvas');
  [folha.width, folha.height] = [1080, 1920];
  const e = tl.estado(t);
  const o = opcoes(tl, padrao ? null : time);
  desenharQuadro(folha.getContext('2d')!, e, { ...o, camera: cameraDoOnze(tl, (d) => t + d * VELOCIDADE_AO_VIVO) });
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(folha, 0, 80, 540, 960);
  visao?.destruir();
  const c = document.createElement('canvas');
  visao = new Visao3D(c, { timeline: tl, times: tl.resultado.times, ...coresPara3D(tl, o), visualDoTorcedor: (x, nome) => visualDoJogador(x, 'MEI', nome), estadio: o.estadio ?? null });
  visao.ajustar(540);
  for (let k = 20; k >= 0; k--) visao.desenhar(tl.estado(t - k * 0.05 * VELOCIDADE_AO_VIVO), t - k * 0.05 * VELOCIDADE_AO_VIVO);
  console.log(padrao ? 'NEUTRO' : time, 'cena', JSON.stringify(visao.medidas()));
  ctx.drawImage(visao.canvas, 540, 80, 540, 960);
  ctx.fillStyle = '#132A1C';
  ctx.fillRect(1080, 80, 540, 960);
  if (!padrao) {
    // De perto: a faixa do 2D e a peça do 3D.
    const perto = document.createElement('canvas');
    [perto.width, perto.height] = [270 * 6, 480 * 6];
    desenharEstadio(new Pincel(perto.getContext('2d')!), time);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(perto, 167 * 6, 44 * 6, 84 * 6, 18 * 6, 1098, 130, 504, 108);
    ctx.drawImage(perto, 19 * 6, 44 * 6, 84 * 6, 18 * 6, 1098, 260, 504, 108);
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(1080, 1240, false);
    const cena = new THREE.Scene();
    cena.background = new THREE.Color('#7f9f6a');
    const { sol, ambiente } = LUZ_DO_CLIMA.SOL;
    const luz = new THREE.DirectionalLight(...sol);
    luz.position.set(-6, 8, 7);
    const antes = performance.now();
    const m = marcaDoEstadio(time)!;
    console.log(time, Math.round(performance.now() - antes), 'ms', ((m.children[0] as THREE.Mesh).geometry.index!.count / 3) | 0, 'triângulos');
    cena.add(new THREE.HemisphereLight(...ambiente), luz, m);
    const cam = new THREE.PerspectiveCamera(34, 540 / 620, 0.1, 60);
    cam.position.set(-2.4, 4.6, 13.6);
    cam.lookAt(0, 2.5, 0);
    r.render(cena, cam);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(r.domElement, 1080, 420, 540, 620);
    g.perto = r.domElement.toDataURL('image/jpeg', 0.92);
    r.dispose();
    r.forceContextLoss();
  }
  const id = IDENTIDADE[time];
  ctx.fillStyle = '#20140B';
  ctx.fillRect(0, 0, 1620, 80);
  ctx.fillStyle = '#F3E6C9';
  ctx.font = '52px "Jersey 10"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(padrao ? 'Campo do Varzeão (neutro)' : `${ESTADIOS[time]!.nome} · ${id.nome}`, 24, 42);
  ctx.font = '34px "Jersey 10"';
  ctx.textAlign = 'right';
  ctx.fillText('Reels · Visão 3D · de perto', 1596, 42);
};
