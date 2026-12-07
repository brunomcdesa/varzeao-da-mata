/**
 * Página da prévia do Treino jogável (ADR-0155), com a cara do site/App: tábua no topo, placas
 * de papel com contorno, fontes Jersey 10 / Pixelify Sans e o boneco do próprio Jogador.
 * Telas: escolha da Habilidade, QTE de Finalização, resultado com a Nota e um trecho do Goleiro.
 * Tudo roteirizado (sem servidor), na grade lógica de 270×480.
 */
import jersey400 from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import pixelify500 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-500-normal.woff2';
import pixelify700 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';
import escudoDaLigaPng from '../../../../docs/marca/escudo.png';
import type { Posicao, TimeId } from '@liga/shared';
import { cenario } from '../../src/cenario.js';
import { ALTURA_ESCUDO, LARGURA_ESCUDO, escudo } from '../../src/escudos.js';
import { COLUNAS, COR, LINHAS, Pincel } from '../../src/pixel.js';
import { ALTURA_SPRITE, LARGURA_SPRITE, sprite, type Pose } from '../../src/sprites.js';
import { visualDoJogador } from '../../src/desenho.js';

type P = { x: number; y: number };
const TIME: TimeId = 'ONC';
const RIVAL: TimeId = 'CAP';
const NOME = 'bruninho_previa';
const DISPLAY = '"Jersey 10", sans-serif';
const TEXTO = '"Pixelify Sans", sans-serif';
const VERDE_BARRA = '#5B7A3F';
const FUNDO_CARTAO = '#56703F';
const ESTRELA = ['...K...', '..KEK..', 'KKKEKKK', 'KEEEEEK', '.KEEEK.', '.KEKEK.', '.KK.KK.'];

const ESCOLHA = [0, 3.4] as const;
const FIN = [3.4, 17.6] as const;
const RESULTADO = [17.6, 22.2] as const;
const GOLEIRO = [22.2, 28.6] as const;
export const DURACAO = 28.6;

type Toque = 'PERFEITO' | 'BOM' | 'ERROU';
type Lance = { t: number; r: Toque; pos: number };
const TOQUES_FIN: Lance[] = [
  { t: 5.2, r: 'PERFEITO', pos: 0.5 },
  { t: 7.3, r: 'BOM', pos: 0.4 },
  { t: 9.4, r: 'PERFEITO', pos: 0.52 },
  { t: 11.5, r: 'ERROU', pos: 0.84 },
  { t: 13.6, r: 'BOM', pos: 0.61 },
  { t: 15.7, r: 'PERFEITO', pos: 0.49 },
];
const TOQUES_GOL: Lance[] = [
  { t: 24.6, r: 'PERFEITO', pos: 0.5 },
  { t: 26.8, r: 'BOM', pos: 0.58 },
];

const HABILIDADES: [string, number][] = [
  ['Finalização', 68.0], ['Drible', 64.5], ['Velocidade', 66.3], ['Passe', 61.2],
  ['Cruzamento', 55.0], ['Defesa', 41.0], ['Marcação', 39.8], ['Goleiro', 20.0],
];

let ctx: CanvasRenderingContext2D;
let pin: Pincel;
const escudoDaLiga = new Image();

export const PRONTO = Promise.all([
  ...([['Jersey 10', '400', jersey400], ['Pixelify Sans', '500', pixelify500], ['Pixelify Sans', '700', pixelify700]] as const).map(async ([f, p, url]) => {
    const fonte = new FontFace(f, `url(${url})`, { weight: p });
    await fonte.load();
    document.fonts.add(fonte);
  }),
  new Promise<void>((ok) => {
    escudoDaLiga.onload = () => ok();
    escudoDaLiga.src = escudoDaLigaPng;
  }),
]);

const ease = (f: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, f)), 3);
const virgula = (n: number) => n.toFixed(1).replace('.', ',');

/** Placa de papel do site: contorno de 1, sombra deslocada e miolo. */
function cartao(x: number, y: number, w: number, h: number, fundo: string = COR.placa, sombra = true) {
  if (sombra) pin.r(x + 2, y + 2, w, h, '#0B140E');
  pin.r(x, y, w, h, COR.contorno);
  pin.r(x + 1, y + 1, w - 2, h - 2, fundo);
}

/** Botão com contorno e sombra que some quando apertado. */
function botao(txt: string, x: number, y: number, w: number, h: number, fundo: string, apertado = false) {
  const d = apertado ? 2 : 0;
  if (!apertado) pin.r(x + 2, y + 2, w, h, '#0B140E');
  pin.r(x + d, y + d, w, h, COR.contorno);
  pin.r(x + d + 1, y + d + 1, w - 2, h - 2, fundo);
  pin.r(x + d + 1, y + d + 1, w - 2, 1, 'rgba(255,255,255,0.35)');
  pin.texto(txt, x + d + w / 2, y + d + h / 2, h * 0.62, DISPLAY, COR.tinta);
}

/** Barrinha listrada da página do Jogador. */
function barraDeHabilidade(x: number, y: number, w: number, valor: number) {
  pin.r(x, y, w, 7, COR.contorno);
  pin.r(x + 1, y + 1, w - 2, 5, '#E3D3AE');
  const cheio = Math.round((w - 2) * (valor / 99));
  for (let i = 0; i < cheio; i++) pin.r(x + 1 + i, y + 1, 1, 5, i % 2 === 0 ? VERDE_BARRA : '#E3D3AE');
}

function topo(titulo: string, sub: string) {
  pin.tabua(-3, -3, COLUNAS + 6, 48);
  pin.r(0, 43, COLUNAS, 2, COR.contorno);
  ctx.drawImage(escudoDaLiga, 7 * pin.px, 6 * pin.px, 30 * pin.px, 30 * pin.px);
  pin.texto(titulo, 44, 17, 19, DISPLAY, COR.placa, { alinhar: 'left', contorno: COR.contorno });
  pin.texto(sub, 44, 33, 7, TEXTO, COR.placa, { alinhar: 'left', peso: 500 });
}

const fundo = () => pin.r(0, 0, COLUNAS, LINHAS, COR.mata);

function boneco(posicao: Posicao, time: TimeId, nome: string, pose: Pose, pe: P, escala: number, espelhar = false) {
  const img = sprite(pose, visualDoJogador(time, posicao, nome), false) as CanvasImageSource;
  const s = pin.px * escala;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(pe.x * pin.px, pe.y * pin.px, 4.5 * s, 1.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const x = Math.round(pe.x * pin.px - (LARGURA_SPRITE / 2) * s);
  const y = Math.round(pe.y * pin.px - ALTURA_SPRITE * s);
  ctx.save();
  if (espelhar) {
    ctx.translate(x + LARGURA_SPRITE * s, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  } else ctx.drawImage(img, x, y, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
  ctx.restore();
}

/** Bola em pixel. */
function bola(p: P, lado = 4) {
  const x = Math.round(p.x - lado / 2);
  const y = Math.round(p.y - lado / 2);
  pin.r(x, y + 1, lado, lado - 2, COR.contorno);
  pin.r(x + 1, y, lado - 2, lado, COR.contorno);
  pin.r(x + 1, y + 1, lado - 2, lado - 2, '#FFFFFF');
  if (lado >= 4) pin.r(x + 1, y + 1, 1, 1, '#B9C4B2');
}

/** Moldura do campo (como a foto do card) com a boca do gol ampliada. */
const QUADRO = { x: 12, y: 54, w: 246, h: 196 };
const FONTE_GOL = { x: 78, y: 42, w: 114 };
const ESC_GOL = QUADRO.w / FONTE_GOL.w;
function cenaDoGol() {
  cartao(QUADRO.x - 1, QUADRO.y - 1, QUADRO.w + 2, QUADRO.h + 2, COR.contorno);
  const h = QUADRO.h / ESC_GOL;
  ctx.drawImage(cenario() as CanvasImageSource, FONTE_GOL.x, FONTE_GOL.y, FONTE_GOL.w, h, QUADRO.x * pin.px, QUADRO.y * pin.px, QUADRO.w * pin.px, QUADRO.h * pin.px);
}
const noGol = (x: number, y: number): P => ({ x: QUADRO.x + (x - FONTE_GOL.x) * ESC_GOL, y: QUADRO.y + (y - FONTE_GOL.y) * ESC_GOL });

function lanceAtual(t: number, lances: Lance[]) {
  const ultimo = [...lances].reverse().find((k) => k.t <= t) ?? null;
  return { ultimo, desde: ultimo ? t - ultimo.t : 99 };
}

/** Placa do QTE: trilho de madeira, zona amarela (Bom) e verde (Perfeito), marcador e botão. */
function qte(t: number, inicio: number, lances: Lance[], zona: number) {
  cartao(12, 262, 246, 150);
  const y = 290;
  pin.placa(22, y - 9, 226, 18, { fundo: COR.madeira, luz: COR.madeiraLuz, sombra: COR.madeiraEscura });
  const larg = Math.round(224 * zona);
  pin.r(135 - larg * 1.8, y - 7, larg * 3.6, 14, COR.amarelo);
  pin.r(135 - larg / 2, y - 7, larg, 14, '#3FAE49');
  pin.r(135 - larg / 2, y - 7, larg, 1, '#7FD06B');
  for (const xx of [135 - larg * 1.8, 135 - larg / 2, 135 + larg / 2, 135 + larg * 1.8]) pin.r(Math.round(xx), y - 7, 1, 14, COR.contorno);
  const { ultimo } = lanceAtual(t, lances);
  const feito = ultimo && t - ultimo.t < 0.7 ? ultimo : null;
  const proximo = lances.find((k) => k.t > t);
  let pos = ultimo?.pos ?? 0.5;
  if (!feito && proximo) {
    const comeco = ultimo ? ultimo.t + 0.7 : inicio + 0.6;
    const f = Math.max(0, (t - comeco) / (proximo.t - comeco));
    pos = 0.04 + ease(f) * 0.92;
    if (f > 0.72) pos += (proximo.pos - pos) * ((f - 0.72) / 0.28);
  }
  const mx = Math.round(23 + pos * 224);
  pin.r(mx - 2, y - 13, 5, 26, COR.contorno);
  pin.r(mx - 1, y - 12, 3, 24, COR.placa);
  pin.r(mx - 3, y - 15, 7, 3, COR.contorno);
  pin.texto('PERFEITO', 135, y + 18, 7, TEXTO, '#2E7A35', { peso: 700 });
  pin.texto('BOM', 135 - Math.max(larg * 1.2, 34), y + 18, 7, TEXTO, '#8A6400', { peso: 700 });
  pin.texto('BOM', 135 + Math.max(larg * 1.2, 34), y + 18, 7, TEXTO, '#8A6400', { peso: 700 });
  const n = lances.filter((k) => k.t <= t).length;
  lances.forEach((k, i) => {
    const x = 135 - lances.length * 8 + i * 16 + 2;
    pin.r(x, y + 28, 12, 9, COR.contorno);
    pin.r(x + 1, y + 29, 10, 7, i >= n ? '#E3D3AE' : k.r === 'PERFEITO' ? '#3FAE49' : k.r === 'BOM' ? COR.amarelo : '#D8322A');
  });
  pin.texto(`Toque ${Math.min(n + (feito ? 0 : 1), lances.length)} de ${lances.length}`, 135, y + 47, 7, TEXTO, '#6B5640', { peso: 500 });
  botao('TOCAR', 70, 352, 130, 40, COR.amarelo, !!feito && t - feito.t < 0.15);
  if (feito) {
    const cor = feito.r === 'PERFEITO' ? '#7FD06B' : feito.r === 'BOM' ? COR.amarelo : '#FF8F6B';
    const sobe = Math.min(1, (t - feito.t) / 0.2);
    pin.texto(feito.r === 'ERROU' ? 'ERROU!' : `${feito.r}!`, 135, 168 - sobe * 8, 26, DISPLAY, cor, { contorno: COR.contorno, espessura: 1.5 });
  }
}

function placaDoJogador(y: number) {
  cartao(12, y, 246, 36, FUNDO_CARTAO);
  ctx.drawImage(escudo(TIME) as CanvasImageSource, 20 * pin.px, (y + 6) * pin.px, LARGURA_ESCUDO * pin.px, ALTURA_ESCUDO * pin.px);
  pin.texto('Bruninho', 48, y + 13, 14, DISPLAY, COR.placa, { alinhar: 'left', contorno: COR.contorno });
  pin.texto('Onça · Atacante · 66 ATA', 48, y + 27, 7, TEXTO, COR.placa, { alinhar: 'left', peso: 500 });
}

function telaEscolha(t: number) {
  fundo();
  topo('Treino', '1 Treino valendo por dia · vira à meia-noite');
  placaDoJogador(54);
  cartao(12, 100, 246, 290);
  pin.texto('Escolha a Habilidade', 135, 114, 13, DISPLAY, COR.tinta);
  const marcada = t > 2.3;
  HABILIDADES.forEach(([nome, valor], i) => {
    const y = 128 + i * 32;
    if (i === 0 && marcada) {
      pin.r(18, y - 3, 234, 28, COR.amarelo);
      pin.r(20, y - 1, 230, 24, '#FFF6DB');
    }
    pin.texto(nome, 26, y + 11, 9, TEXTO, COR.tinta, { alinhar: 'left', peso: 500 });
    barraDeHabilidade(116, y + 8, 96, valor);
    pin.texto(virgula(valor), 248, y + 11, 13, DISPLAY, COR.tinta, { alinhar: 'right' });
    if (i < HABILIDADES.length - 1) for (let x = 24; x < 246; x += 4) pin.r(x, y + 27, 2, 1, COR.placaSombra);
  });
  if (t > 2.3) botao('COMEÇAR TREINO', 50, 404 + (1 - ease((t - 2.3) / 0.3)) * 20, 170, 34, COR.amarelo);
  pin.texto('O Treino não dá Moedas: só sobe a Habilidade', 135, 455, 7, TEXTO, COR.placaSombra, { peso: 500 });
}

function telaFinalizacao(t: number) {
  fundo();
  topo('Treino de Finalização', 'Toque quando o marcador estiver no verde');
  cenaDoGol();
  const pe = noGol(135, 124);
  const { ultimo, desde } = lanceAtual(t, TOQUES_FIN);
  const voa = ultimo && desde < 0.6 && ultimo.r === 'BOM';
  boneco('GOL', RIVAL, 'goleiro_base', voa ? 'MERGULHO' : 'FRENTE_PARADO', noGol(135 + Math.sin(t * 2.3) * 7, 66), ESC_GOL, false);
  boneco('ATA', TIME, NOME, desde < 0.35 ? 'LADO_CHUTE' : 'COSTAS_PARADO', pe, ESC_GOL);
  if (ultimo && desde < 0.7) {
    const f = ease(desde / 0.4);
    const alvo = ultimo.r === 'PERFEITO' ? noGol(119, 58) : ultimo.r === 'BOM' ? noGol(148, 60) : noGol(196, 44);
    const sai = { x: pe.x + 10, y: pe.y - 3 };
    bola({ x: sai.x + (alvo.x - sai.x) * f, y: sai.y + (alvo.y - sai.y) * f - Math.sin(f * Math.PI) * 16 }, f > 0.6 ? 4 : 6);
  } else bola({ x: pe.x + 10, y: pe.y - 3 }, 6);
  qte(t, FIN[0], TOQUES_FIN, 0.11);
  pin.texto('Bruninho · Finalização 68,0', 135, 425, 9, TEXTO, COR.placa, { peso: 500 });
}

function telaResultado(t: number) {
  fundo();
  topo('Treino concluído', 'Finalização · 6 toques');
  const f = ease((t - RESULTADO[0]) / 0.5);
  cartao(12, 54, 246, 190, FUNDO_CARTAO);
  pin.r(22, 64, 226, 110, COR.contorno);
  pin.r(23, 65, 224, 108, '#6E8A4E');
  pin.r(23, 140, 224, 33, COR.grama);
  boneco('ATA', TIME, NOME, 'FRENTE_COMEMORA', { x: 135, y: 168 }, 6.2);
  if (f > 0.05) {
    const k = 6 * f;
    ESTRELA.forEach((linha, yy) => [...linha].forEach((c, xx) => {
      if (c !== '.') pin.r(135 - 3.5 * k + xx * k, 200 - 3.5 * k + yy * k, k, k, c === 'K' ? COR.contorno : '#C8CDD6');
    }));
  }
  pin.texto('PRATA', 135, 233, Math.max(1, 16 * f), DISPLAY, '#C8CDD6', { contorno: COR.contorno });
  cartao(12, 254, 246, 94);
  pin.texto('3 Perfeitos · 2 Bons · 1 Erro', 135, 266, 8, TEXTO, '#6B5640', { peso: 500 });
  const valor = 68 + 0.8 * ease((t - RESULTADO[0] - 0.7) / 1.2);
  pin.texto('Finalização', 24, 287, 10, TEXTO, COR.tinta, { alinhar: 'left', peso: 700 });
  barraDeHabilidade(112, 284, 92, valor);
  pin.texto(virgula(valor), 248, 287, 15, DISPLAY, COR.tinta, { alinhar: 'right' });
  pin.texto('+0,8', 135, 313, 24, DISPLAY, '#2E7A35');
  pin.texto('Prata = 80% do ganho do dia', 135, 334, 7, TEXTO, '#6B5640', { peso: 500 });
  cartao(12, 358, 246, 40, FUNDO_CARTAO);
  pin.texto('3 dias seguidos treinando', 135, 371, 12, DISPLAY, COR.placa, { contorno: COR.contorno });
  pin.texto('Ouro só com todos os toques Perfeitos', 135, 387, 7, TEXTO, COR.placa, { peso: 500 });
  botao('PRATICAR DE NOVO', 50, 410, 170, 28, '#E3D3AE');
  pin.texto('Sem ganho · próximo Treino valendo amanhã, 00h', 135, 452, 7, TEXTO, COR.placaSombra, { peso: 500 });
}

function telaGoleiro(t: number) {
  fundo();
  topo('Treino de Goleiro', 'Mesmo toque, outra cena');
  cenaDoGol();
  const { ultimo, desde } = lanceAtual(t, TOQUES_GOL);
  const lado = ultimo === TOQUES_GOL[1] ? 1 : -1;
  const mergulho = desde < 0.9;
  const x = 135 + (mergulho ? lado * 16 * ease(desde / 0.25) : 0);
  boneco('GOL', TIME, NOME, mergulho ? 'MERGULHO' : 'FRENTE_PARADO', noGol(x, 70), ESC_GOL, mergulho && lado > 0);
  boneco('ATA', RIVAL, 'chutador_base', desde < 0.3 ? 'LADO_CHUTE' : 'COSTAS_PARADO', noGol(135, 126), ESC_GOL);
  if (ultimo && desde < 0.9) {
    const f = ease(desde / 0.28);
    const sai = noGol(140, 121);
    const alvo = noGol(135 + lado * 20, 64);
    bola({ x: sai.x + (alvo.x - sai.x) * f, y: sai.y + (alvo.y - sai.y) * f }, f > 0.6 ? 4 : 6);
    if (desde > 0.3) pin.texto('DEFENDEU!', 135, 168, 22, DISPLAY, COR.placa, { contorno: COR.contorno, espessura: 1.5 });
  } else bola(noGol(140, 121), 6);
  qte(t, GOLEIRO[0], TOQUES_GOL, 0.08);
  pin.texto('Exemplo: goleiro com Goleiro 80,0 · zona verde menor', 135, 425, 7, TEXTO, COR.placa, { peso: 500 });
}

export function desenhar(canvas: HTMLCanvasElement, t: number): void {
  ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  pin = new Pincel(ctx);
  if (t < ESCOLHA[1]) telaEscolha(t);
  else if (t < FIN[1]) telaFinalizacao(t);
  else if (t < RESULTADO[1]) telaResultado(t);
  else telaGoleiro(t);
  pin.placa(220, 467, 46, 11, { fundo: COR.amarelo });
  pin.texto('PRÉVIA', 243, 472.5, 7, TEXTO, COR.tinta, { peso: 700 });
}

const g = globalThis as unknown as { desenhar: typeof desenhar; DURACAO: number; PRONTO: Promise<unknown> };
g.desenhar = desenhar;
g.DURACAO = DURACAO;
g.PRONTO = PRONTO;
