/** Página da folha de quadros da Visão 3D (ADR-0230): um gol, do lance até "o gol de novo". */
import jersey from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import pixelify from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2';
import { Timeline, VELOCIDADE_AO_VIVO, coresPara3D, visualDoJogador, type OpcoesDesenho, type PartidaParaVideo } from '../../src/index.js';
import { Visao3D } from '../../src/visao3d/index.js';

const g = globalThis as unknown as Record<string, unknown>;
g.montar = async (p: PartidaParaVideo, o: { largura: number; altura: number; colunas: number; quadros: number; fps: number; antes: number }) => {
  // Placas e números são desenhados uma vez só: a letra tem que estar pronta antes.
  for (const [familia, weight, url] of [['Jersey 10', '400', jersey], ['Pixelify Sans', '600', pixelify]] as const) document.fonts.add(await new FontFace(familia, `url(${url})`, { weight }).load());
  const tl = new Timeline(p.resultado, p.escalacoes);
  const { times } = p.resultado;
  const opcoes = { times, nomes: p.nomes, apelidos: p.apelidos } as OpcoesDesenho;
  const gol = tl.janelas.find((j) => j.lance.tipo === 'GOL' && !j.lance.bolaParada)!;
  const visao = new Visao3D(document.createElement('canvas'), { timeline: tl, times, ...coresPara3D(tl, opcoes), visualDoTorcedor: (time, nome) => visualDoJogador(time, 'MEI', nome) });
  visao.ajustar(810);
  const folha = document.getElementById('c') as HTMLCanvasElement;
  folha.width = o.largura * o.colunas;
  folha.height = o.altura * Math.ceil(o.quadros / o.colunas);
  const ctx = folha.getContext('2d')!;
  // Aquecimento: a câmera e "o gol de novo" dependem dos quadros de antes.
  const PASSOS = 2;
  g.quadro = (k: number) => {
    for (let n = 0; n < PASSOS; n++) {
      const t = gol.resolucao + ((k + n / PASSOS) / o.fps - o.antes) * VELOCIDADE_AO_VIVO;
      visao.desenhar(tl.estado(t), t);
      if (n || k < 0) continue;
      const w = visao.canvas.width;
      const h = Math.round((w * o.altura) / o.largura);
      const y = Math.round((visao.canvas.height - h) / 2);
      ctx.drawImage(visao.canvas, 0, y, w, h, (k % o.colunas) * o.largura, Math.floor(k / o.colunas) * o.altura, o.largura, o.altura);
    }
  };
};
