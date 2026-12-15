/**
 * Visão tática do Ao Vivo e do Replay: o campo inteiro de cima, cada Jogador é uma ficha com o
 * número da camisa e as linhas da Formação ligam quem joga junto (defesa, meio e ataque).
 * Mesmo relógio, mesmo placar e mesmos letreiros da visão de sempre.
 */
import { linhaDaPosicao, type Lado } from './tiposDaTatica.js';
import { desenharDestaque, desenharLetreiroDaTroca, desenharPlacar, rotulo, visualDe, FONTE_DISPLAY, FONTE_TEXTO, type OpcoesDesenho } from './desenho.js';
import { COLUNAS, COR, LINHAS, Pincel, contraste } from './pixel.js';
import type { EstadoQuadro, JogadorNoQuadro, Ponto } from './timeline.js';

/** Área do gramado na visão tática (grade lógica): sem Arquibancada, o campo fica mais largo. */
const AREA = { x: 12, y: 66, w: COLUNAS - 24, h: LINHAS - 76 } as const;
const RAIO = 8;
const LINHA = 'rgba(243,230,201,0.55)';
const noQuadro = (p: Ponto): Ponto => ({ x: AREA.x + p.x * AREA.w, y: AREA.y + p.y * AREA.h });

export interface OpcoesDaTatica extends OpcoesDesenho {
  /** Nome da Formação de cada lado, escrito atrás de cada gol ("4-4-2"). */
  formacoes?: Partial<Record<Lado, string>>;
}

export function desenharVisaoTatica(ctx: CanvasRenderingContext2D, e: EstadoQuadro, o: OpcoesDaTatica): void {
  const pin = new Pincel(ctx);
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  ctx.imageSmoothingEnabled = false;
  desenharPrancheta(pin);
  const jogadores = e.jogadores.filter((j) => !j.saindo);
  for (const lado of ['mandante', 'visitante'] as const) desenharLinhasDaFormacao(pin, jogadores.filter((j) => j.slot.lado === lado), o, e, o.formacoes?.[lado]);
  const bola = noQuadro(e.bola);
  const ordem = [...jogadores].sort((a, b) => a.pos.y - b.pos.y);
  for (const j of ordem) desenharFicha(pin, j, o, e, display);
  for (const j of ordem) desenharNomeDaFicha(pin, j, o, texto);
  // A bola fica ao lado da ficha de quem está com ela, para não esconder o número.
  const dono = ordem.find((j) => Math.hypot(noQuadro(j.pos).x - bola.x, noQuadro(j.pos).y - bola.y) < RAIO + 3);
  if (dono) {
    const d = noQuadro(dono.pos);
    const lado = bola.x >= d.x ? 1 : -1;
    bola.x = d.x + lado * (RAIO + 3);
    bola.y = d.y - 5;
  }
  pin.r(bola.x - 4, bola.y - 3, 8, 6, COR.contorno);
  pin.r(bola.x - 3, bola.y - 4, 6, 8, COR.contorno);
  pin.r(bola.x - 3, bola.y - 3, 6, 6, '#FFFFFF');
  for (const lado of ['mandante', 'visitante'] as const) {
    const f = o.formacoes?.[lado];
    if (f) pin.texto(f, AREA.x + AREA.w - 26, lado === 'mandante' ? AREA.y + AREA.h - 12 : AREA.y + 12, 16, display, COR.amarelo, { contorno: COR.contorno });
  }
  desenharPlacar(pin, e, o, display, texto);
  if (e.destaque && !o.semLetreiro) desenharDestaque(pin, e, o, display, texto);
  else if (e.trocas) desenharLetreiroDaTroca(pin, e, o, display, texto);
}

function desenharPrancheta(pin: Pincel): void {
  const { x, y, w, h } = AREA;
  pin.r(0, 0, COLUNAS, LINHAS, COR.mata);
  pin.r(x - 4, y - 4, w + 8, h + 8, COR.contorno);
  pin.r(x - 2, y - 2, w + 4, h + 4, COR.mataMedia);
  for (let i = 0; i < 10; i += 2) pin.r(x - 2, y + (i * h) / 10, w + 4, h / 10, '#234F33');
  const meio = x + w / 2;
  const borda = (bx: number, by: number, bw: number, bh: number) => {
    pin.r(bx, by, bw, 1, LINHA);
    pin.r(bx, by + bh - 1, bw, 1, LINHA);
    pin.r(bx, by + 1, 1, bh - 2, LINHA);
    pin.r(bx + bw - 1, by + 1, 1, bh - 2, LINHA);
  };
  borda(x, y, w, h);
  pin.r(x, y + h / 2, w, 1, LINHA);
  for (const topo of [true, false]) {
    borda(meio - 68, topo ? y : y + h - 58, 136, 58);
    borda(meio - 30, topo ? y : y + h - 20, 60, 20);
    pin.r(meio - 18, topo ? y - 3 : y + h, 36, 3, '#F3E6C9');
  }
  for (let a = 0; a < 80; a++) pin.r(meio + Math.cos((a / 80) * Math.PI * 2) * 34, y + h / 2 + Math.sin((a / 80) * Math.PI * 2) * 34, 1, 1, LINHA);
}

/** Liga, da esquerda para a direita, quem joga na mesma linha da Formação. */
function desenharLinhasDaFormacao(pin: Pincel, jogadores: JogadorNoQuadro[], o: OpcoesDesenho, e: EstadoQuadro, formacao?: string): void {
  for (const linha of ['DEFESA', 'VOLANTES', 'MEIO', 'ATAQUE'] as const) {
    const dela = jogadores.filter((j) => linhaDaPosicao(j.posicao, formacao) === linha).sort((a, b) => a.pos.x - b.pos.x);
    if (dela.length < 2) continue;
    const v = visualDe(dela[0]!, o, e);
    // Camisa escura some no campo escuro: usa a outra cor do uniforme.
    const cor = contraste(v.camisa) === '#FFFFFF' ? (contraste(v.detalhe) === '#FFFFFF' ? '#FFFFFF' : v.detalhe) : v.camisa;
    const c = pin.ctx;
    c.save();
    c.globalAlpha = 0.6;
    c.strokeStyle = cor;
    c.lineWidth = 2 * pin.px;
    c.setLineDash([4 * pin.px, 3 * pin.px]);
    c.beginPath();
    dela.forEach((j, i) => {
      const p = noQuadro(j.pos);
      if (i) c.lineTo(p.x * pin.px, p.y * pin.px);
      else c.moveTo(p.x * pin.px, p.y * pin.px);
    });
    c.stroke();
    c.restore();
  }
}

/** Disco em pixels: `raio` na grade lógica. */
function disco(pin: Pincel, x: number, y: number, raio: number, cor: string): void {
  for (let dy = -raio; dy < raio; dy++) {
    const meia = Math.round(Math.sqrt(raio * raio - (dy + 0.5) ** 2));
    pin.r(x - meia, y + dy, meia * 2, 1, cor);
  }
}

function desenharFicha(pin: Pincel, j: JogadorNoQuadro, o: OpcoesDesenho, e: EstadoQuadro, display: string): void {
  const p = noQuadro(j.pos);
  const [x, y] = [Math.round(p.x), Math.round(p.y)];
  const quem = j.ocupante ?? j.slot.indice;
  const seguido = o.seguindo?.lado === j.slot.lado && o.seguindo.ocupante === quem;
  const v = visualDe(j, o, e);
  if (seguido) disco(pin, x, y, RAIO + 4, COR.amarelo);
  disco(pin, x, y, RAIO + 1, COR.contorno);
  disco(pin, x, y, RAIO, v.detalhe);
  disco(pin, x, y, RAIO - 2, v.camisa);
  const numero = o.numeros?.[j.slot.lado][quem];
  pin.texto(numero ? String(numero) : j.posicao.charAt(0), x, y + 0.5, 11, display, contraste(v.camisa));
}

function desenharNomeDaFicha(pin: Pincel, j: JogadorNoQuadro, o: OpcoesDesenho, texto: string): void {
  const p = noQuadro(j.pos);
  const quem = j.ocupante ?? j.slot.indice;
  const seguido = o.seguindo?.lado === j.slot.lado && o.seguindo.ocupante === quem;
  pin.texto(rotulo(o, j.slot.lado, quem) ?? 'Base', Math.round(p.x), Math.round(p.y) + RAIO + 6, 6.5, texto, seguido ? COR.amarelo : '#FFFFFF', { contorno: 'rgba(20,14,8,0.9)', peso: 600, espessura: 0.5 });
}
