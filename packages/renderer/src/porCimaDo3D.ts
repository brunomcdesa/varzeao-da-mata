/**
 * O que vai por cima da Visão 3D, em pixel art como no 2D: nomes, placar, letreiros, cartelas e cartão
 * gigante. Não usa three.js: recebe de fora onde cada ponto do campo caiu na tela.
 */
import { IDENTIDADE, type ItensEquipados, type TimeId } from '@liga/shared';
import type { Lado } from '@liga/sim';
import { COLUNAS, COR, LINHAS, Pincel } from './pixel.js';
import { FONTE_TEXTO, desenharHolofote, desenharNome, desenharPlacarELetreiros, desenharSetaDaBola, desenharSetaDoSeguido, rotulo, visualDe, type OpcoesDesenho } from './desenho.js';
import { efeitosDoSite, lugarDoSeguido } from './efeitosDoSite.js';
import { visualDoJuiz } from './juiz.js';
import { cartelaDaPausaEm, desenharCartelaDaPausa } from './pausa.js';
import type { Visual } from './sprites.js';
import { visualDoTecnico } from './tecnico.js';
import type { EstadoQuadro, JogadorNoQuadro, Ponto, Timeline } from './timeline.js';
import { desenharCartaoGigante } from './video.js';

/** Onde um ponto do campo caiu na tela (0–1) e o tamanho relativo ali. */
export type Projetar = (p: Ponto | JogadorNoQuadro, alto?: number) => { x: number; y: number; escala: number; visivel: boolean };

/** Menor e maior tamanho do nome (grade lógica): longe continua dando para ler. */
const NOME = { menor: 5.2, normal: 6.5, maior: 7.5 };

export interface NomeNaTela {
  j: JogadorNoQuadro;
  p: Ponto;
  tamanho: number;
}

/** Os nomes que cabem: quando dois se cruzam, fica o de quem está mais perto da bola. */
export function nomesNaTela(e: EstadoQuadro, projetar: Projetar, largura: (j: JogadorNoQuadro) => number, primeiro?: JogadorNoQuadro): NomeNaTela[] {
  const daBola = (j: JogadorNoQuadro) => (j === primeiro ? -1 : Math.hypot((j.pos.x - e.bola.x) * 0.585, j.pos.y - e.bola.y));
  const postos: (NomeNaTela & { meia: number })[] = [];
  for (const j of [...e.jogadores].sort((a, b) => daBola(a) - daBola(b))) {
    const q = projetar(j);
    if (!q.visivel) continue;
    const tamanho = Math.min(NOME.maior, Math.max(NOME.menor, NOME.normal * q.escala));
    const p = { x: q.x * COLUNAS, y: q.y * LINHAS + 1.5 + tamanho * 0.75 };
    const meia = (largura(j) * tamanho) / 2 + 1;
    if (postos.some((o) => Math.abs(o.p.x - p.x) < o.meia + meia && Math.abs(o.p.y - p.y) < (o.tamanho + tamanho) * 0.46)) continue;
    postos.push({ j, p, tamanho, meia });
  }
  return postos;
}

export function desenharPorCimaDo3D(ctx: CanvasRenderingContext2D, tl: Timeline, t: number, e: EstadoQuadro, o: OpcoesDesenho & { semMovimento?: boolean }, projetar: Projetar): void {
  const pin = new Pincel(ctx);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingEnabled = false;
  const { cartao, camera, semLetreiro } = efeitosDoSite(tl, t, { semMovimento: o.semMovimento ?? false });
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const slot = o.seguindo ? lugarDoSeguido(tl, t, o.seguindo) : null;
  const seguido = slot ? e.jogadores.find((j) => !j.saindo && j.slot.lado === slot.lado && j.slot.indice === slot.indice) : undefined;
  // Comemoração em destaque (ADR-0228): a luz fica em quem marcou.
  const festa = !seguido && e.festa && e.festa.peso > 0 ? e.festa : null;
  const autor = festa ? e.jogadores.find((j) => !j.saindo && j.slot.lado === festa.slot.lado && j.slot.indice === festa.slot.indice) : undefined;
  if (festa && autor) {
    const p = projetar(autor, 1.1);
    if (p.visivel) desenharHolofote(pin, { x: p.x * COLUNAS, y: p.y * LINHAS }, 98, 0.34 * festa.peso);
  }
  if (!e.pausa) {
    // Larguras medidas em corpo 10, para valer em qualquer tamanho.
    ctx.font = `600 10px ${texto}`;
    const largura = (j: JogadorNoQuadro) => ctx.measureText(rotulo(o, j.slot.lado, j.ocupante ?? j.slot.indice) ?? 'Base').width / 10;
    // Na disputa de pênaltis, só o nome de quem cobra e o do goleiro, como no 2D.
    const comNome = e.penaltis ? { ...e, jogadores: e.jogadores.filter((j) => j.pos.y < 0.2) } : festa && festa.peso > 0.4 && autor ? { ...e, jogadores: [autor] } : e;
    const nomes = nomesNaTela(comNome, projetar, largura, seguido);
    for (const n of nomes.reverse()) desenharNome(pin, n.j, o, texto, n.p, 0, e.cartoes, n.tamanho);
  }
  if (seguido) {
    const cabeca = projetar(seguido, 2.45);
    desenharSetaDoSeguido(pin, { x: cabeca.x * COLUNAS, y: cabeca.y * LINHAS }, 0, t);
    const b = projetar(e.bola);
    if (!e.destaque) desenharSetaDaBola(pin, { x: b.x * COLUNAS, y: b.y * LINHAS });
  }
  if (camera?.flash) pin.r(0, 0, COLUNAS, LINHAS, `rgba(255,250,235,${(0.45 * camera.flash).toFixed(3)})`);
  // Plaquinha atrás do relógio: no 3D o que passa ali é torcida e mata, não a beira lisa do campo.
  const meia = e.encerrada || e.pausa || e.minuto > 90 ? 48 : e.acrescimo ? 20 : 14;
  if (!e.penaltis) pin.placa(COLUNAS / 2 - meia, 45, meia * 2, 14, { fundo: COR.mata, contorno: COR.contorno });
  // Letreiro do gol sempre embaixo: a câmera 3D põe o gol e a comemoração na metade de cima.
  const estado = e.destaque ? { ...e, destaque: { ...e.destaque, golEmCima: true } } : e;
  desenharPlacarELetreiros(pin, estado, { ...o, ...(semLetreiro ? { semLetreiro: true } : {}) });
  const parada = cartelaDaPausaEm(tl, t);
  if (parada) desenharCartelaDaPausa(pin, tl, parada.pausa, parada.s, parada.alfa, o);
  else if (cartao) desenharCartaoGigante(pin, cartao.momento, cartao.f, o);
}

/** O Técnico para a Visão 3D: o boneco vestido e os Itens que viram objetos. */
export interface TecnicoEm3D {
  visual: Visual;
  itens: ItensEquipados | null;
  doTime: string;
  detalhe: string;
}

/** O que a Visão 3D precisa saber da Partida, com as mesmas cores e itens do 2D. */
export const coresPara3D = (tl: Timeline, o: OpcoesDesenho): { visualDoJogador: (j: JogadorNoQuadro, e: EstadoQuadro) => Visual; visualDoJuiz: (e: EstadoQuadro) => Visual; tecnicos: Partial<Record<Lado, TecnicoEm3D>>; natal: boolean; estadio: TimeId | null } => ({
  visualDoJogador: (j, e) => visualDe(j, o, e),
  visualDoJuiz: (e) => visualDoJuiz(tl.resultado.times, e.t2?.segundoUniforme ?? null, e.juiz?.seed ?? 0),
  tecnicos: Object.fromEntries(
    Object.entries(o.tecnicos ?? {}).map(([l, t]) => {
      const time = tl.resultado.times[l as Lado];
      return [l, { visual: visualDoTecnico(time, t), itens: t.itens ?? null, doTime: IDENTIDADE[time].primaria, detalhe: IDENTIDADE[time].secundaria }];
    }),
  ),
  natal: o.natal === true,
  estadio: o.estadio ?? null,
});
