/**
 * Página da prévia do Treino jogável (ADR-0158), com a cara do site/App: tábua no topo, placas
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
  const y = 302;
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
  botao("TOCAR", 70, 362, 130, 38, COR.amarelo, !!feito && t - feito.t < 0.15);
  if (feito) {
    const cor = feito.r === 'PERFEITO' ? '#7FD06B' : feito.r === 'BOM' ? COR.amarelo : '#FF8F6B';
    const sobe = Math.min(1, (t - feito.t) / 0.2);
    pin.texto(feito.r === "ERROU" ? "ERROU!" : `${feito.r}!`, 135, 276 - sobe * 3, 17, DISPLAY, cor, { contorno: COR.contorno, espessura: 1 });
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


// ── Todos os treinos (um trecho de cada) ────────────────────────────────────────────────────
type Ator = { pos: Posicao; time: TimeId; nome: string; p: P; pose?: Pose; espelhar?: boolean; pulo?: number };
type Res = 'PERFEITO' | 'BOM' | 'ERRO';
type Quadro = { atores: Ator[]; bola: P & { alto?: number }; texto?: string | undefined };
type Cena = { codigo: string; nome: string; sub: string; crop: P; segundo: Res; valor: number; quadro: (a: number, toque: Res | null, d: number) => Quadro };

const lerp = (a: P, b: P, f: number): P => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
const corre = (a: number) => (Math.floor(a * 8) % 2 === 0 ? 'LADO_CORRE_A' : 'LADO_CORRE_B') as Pose;
const EU = (pos: Posicao, p: P, pose: Pose = 'LADO_PARADO', espelhar = false, pulo = 0): Ator => ({ pos, time: TIME, nome: NOME, p, pose, espelhar, pulo });
const RIV = (pos: Posicao, nome: string, p: P, pose: Pose = 'LADO_PARADO', espelhar = true): Ator => ({ pos, time: RIVAL, nome, p, pose, espelhar });
const COMP = (pos: Posicao, nome: string, p: P, pose: Pose = 'LADO_PARADO', espelhar = false, pulo = 0): Ator => ({ pos, time: TIME, nome, p, pose, espelhar, pulo });
const GOL_CROP = { x: 78, y: 42 };
const MEIO_CROP = { x: 78, y: 214 };

const CENAS: Cena[] = [
  {
    codigo: 'FIN', nome: 'Finalização', sub: 'Chute no canto antes do goleiro', crop: GOL_CROP, segundo: 'BOM', valor: 68,
    quadro: (_a, toque, d) => {
      const pe = { x: 135, y: 124 };
      const voa = toque === 'BOM' && d < 0.6;
      const atores = [RIV('GOL', 'goleiro_base', { x: 135 + Math.sin(_a * 2.3) * 7, y: 66 }, voa ? 'MERGULHO' : 'FRENTE_PARADO', false), EU('ATA', pe, d < 0.35 ? 'LADO_CHUTE' : 'COSTAS_PARADO')];
      if (!toque || d > 0.8) return { atores, bola: { x: 140, y: 122 } };
      const alvo = toque === 'PERFEITO' ? { x: 119, y: 58 } : toque === 'BOM' ? { x: 148, y: 60 } : { x: 196, y: 44 };
      const f = ease(d / 0.4);
      return { atores, bola: { ...lerp({ x: 140, y: 122 }, alvo, f), alto: Math.sin(f * Math.PI) * 7 }, texto: d > 0.4 ? (toque === 'ERRO' ? 'PRA FORA!' : 'GOL!') : undefined };
    },
  },
  {
    codigo: 'PAS', nome: 'Passe', sub: 'Bola no pé do companheiro que corre', crop: MEIO_CROP, segundo: 'ERRO', valor: 61.2,
    quadro: (a, toque, d) => {
      const comp0 = { x: 150, y: 236 };
      const comp = lerp(comp0, { x: 178, y: 236 }, Math.min(1, a / 5));
      const rival = { x: 137, y: 258 + Math.sin(a * 2) * 3 };
      const eu = { x: 100, y: 272 };
      const atores = [COMP('ATA', 'companheiro_base', comp, corre(a)), RIV('ZAG', 'zagueiro_base', rival), EU('MEI', eu, d < 0.3 ? 'LADO_CHUTE' : 'LADO_PARADO')];
      if (!toque || d > 0.9) return { atores, bola: { x: 106, y: 270 } };
      const f = ease(d / 0.45);
      const alvo = toque === 'ERRO' ? { x: rival.x - 4, y: rival.y - 2 } : { x: comp.x + 4, y: comp.y - 2 };
      return { atores, bola: lerp({ x: 106, y: 270 }, alvo, f), texto: d > 0.45 ? (toque === 'ERRO' ? 'CORTARAM!' : 'NO PÉ!') : undefined };
    },
  },
  {
    codigo: 'DRI', nome: 'Drible', sub: 'Passe pelo marcador sem perder a bola', crop: MEIO_CROP, segundo: 'BOM', valor: 64.5,
    quadro: (a, toque, d) => {
      const chegada = { x: 118, y: 262 };
      const eu = toque && d < 1.2 && toque !== 'ERRO' ? lerp(chegada, { x: 162, y: 252 }, ease(d / 0.5)) : lerp({ x: 88, y: 266 }, chegada, Math.min(1, (a % 2.2) / 1.8));
      const marcador = { x: 132, y: 258 };
      const caiu = toque && toque !== 'ERRO' && d < 1.2 && d > 0.15;
      const atores = [RIV('ZAG', 'marcador_base', marcador, caiu ? 'MERGULHO' : 'LADO_PARADO'), EU('ATA', eu, corre(a))];
      const bola = toque === 'ERRO' && d < 1.2 ? { x: marcador.x - 6, y: marcador.y } : { x: eu.x + 6, y: eu.y - 1 };
      return { atores, bola, texto: toque && d > 0.35 && d < 1.2 ? (toque === 'ERRO' ? 'PERDEU!' : 'PASSOU!') : undefined };
    },
  },
  {
    codigo: 'VEL', nome: 'Velocidade', sub: 'Arranque e chegue antes na bola', crop: MEIO_CROP, segundo: 'PERFEITO', valor: 66.3,
    quadro: (a, toque, d) => {
      const base = Math.min(1, (a % 2.2) / 2.2);
      const meu = toque && d < 1.2 ? (toque === 'ERRO' ? 0.55 : 0.95) : 0.3 + base * 0.2;
      const deles = toque && d < 1.2 ? (toque === 'ERRO' ? 0.95 : 0.6) : 0.32 + base * 0.2;
      const f = toque && d < 1.2 ? ease(d / 0.6) : 1;
      const x = (v: number, antes: number) => 86 + (antes + (v - antes) * f) * 100;
      const eu = { x: x(meu, 0.3 + base * 0.2), y: 252 };
      const rival = { x: x(deles, 0.32 + base * 0.2), y: 270 };
      const atores = [EU('ATA', eu, corre(a)), RIV('ZAG', 'corredor_base', rival, corre(a + 0.06), false)];
      return { atores, bola: { x: 186, y: 260 }, texto: toque && d > 0.5 && d < 1.2 ? (toque === 'ERRO' ? 'CHEGOU DEPOIS!' : 'ARRANCOU!') : undefined };
    },
  },
  {
    codigo: 'CRU', nome: 'Cruzamento', sub: 'Bola na cabeça do atacante', crop: { x: 40, y: 42 }, segundo: 'BOM', valor: 55,
    quadro: (a, toque, d) => {
      const eu = lerp({ x: 52, y: 128 }, { x: 52, y: 104 }, Math.min(1, (a % 2.2) / 1.8));
      const atacante = { x: 120, y: 88 };
      const cabeceia = toque && toque !== 'ERRO' && d > 0.45 && d < 0.8;
      const atores = [
        RIV('GOL', 'goleiro_base', { x: 135, y: 64 }, 'FRENTE_PARADO', false),
        COMP('ATA', 'atacante_base', atacante, 'COSTAS_PARADO', false, cabeceia ? 4 : 0),
        RIV('ZAG', 'zagueiro_base', { x: 106, y: 94 }, 'COSTAS_PARADO', false),
        EU('ZAG', eu, toque && d < 0.3 ? 'LADO_CHUTE' : 'COSTAS_CORRE_A'),
      ];
      if (!toque || d > 1.1) return { atores, bola: { x: eu.x + 5, y: eu.y - 2 } };
      const sai = { x: 58, y: 104 };
      if (d < 0.5) {
        const f = ease(d / 0.5);
        const alvo = toque === 'ERRO' ? { x: 150, y: 60 } : { x: atacante.x, y: atacante.y - 14 };
        return { atores, bola: { ...lerp(sai, alvo, f), alto: Math.sin(f * Math.PI) * 16 } };
      }
      if (toque === 'ERRO') return { atores, bola: { x: 162, y: 50 }, texto: 'PASSOU DE TODO MUNDO!' };
      const f = ease((d - 0.5) / 0.3);
      return { atores, bola: lerp({ x: atacante.x, y: atacante.y - 14 }, { x: 126, y: 56 }, f), texto: 'NA CABEÇA!' };
    },
  },
  {
    codigo: 'DEF', nome: 'Defesa', sub: 'Carrinho na hora certa', crop: MEIO_CROP, segundo: 'ERRO', valor: 41,
    quadro: (a, toque, d) => {
      const rivalAndando = lerp({ x: 182, y: 260 }, { x: 140, y: 262 }, Math.min(1, (a % 2.2) / 1.8));
      const eu0 = { x: 112, y: 264 };
      const carrinho = toque && toque !== 'ERRO' && d < 1.1;
      const eu = carrinho ? lerp(eu0, { x: 132, y: 263 }, ease(d / 0.25)) : eu0;
      const rival = toque === 'ERRO' && d < 1.1 ? lerp(rivalAndando, { x: 90, y: 266 }, ease(d / 0.6)) : rivalAndando;
      const atores = [RIV('ATA', 'atacante_base', rival, corre(a)), EU('ZAG', eu, carrinho ? 'MERGULHO' : 'LADO_PARADO')];
      const bola = carrinho ? lerp({ x: rival.x - 6, y: rival.y }, { x: 120, y: 296 }, ease(d / 0.6)) : { x: rival.x - 6, y: rival.y };
      return { atores, bola, texto: toque && d > 0.3 && d < 1.1 ? (toque === 'ERRO' ? 'PASSOU POR VOCÊ!' : 'DESARMOU!') : undefined };
    },
  },
  {
    codigo: 'MAR', nome: 'Marcação', sub: 'Feche a linha do passe', crop: MEIO_CROP, segundo: 'BOM', valor: 39.8,
    quadro: (a, toque, d) => {
      const passador = { x: 170, y: 268 };
      const alvoDoPasse = { x: 96, y: 244 };
      const corta = toque && toque !== 'ERRO' && d < 1.1;
      const eu = corta ? lerp({ x: 128, y: 270 }, { x: 132, y: 256 }, ease(d / 0.25)) : { x: 128 + Math.sin(a * 3) * 4, y: 270 };
      const atores = [RIV('ATA', 'atacante_base', alvoDoPasse, 'LADO_PARADO', false), RIV('MEI', 'meia_base', passador, toque && d < 0.3 ? 'LADO_CHUTE' : 'LADO_PARADO'), EU('MEI', eu, corta ? 'LADO_CORRE_A' : 'LADO_PARADO')];
      if (!toque || d > 1.1) return { atores, bola: { x: passador.x - 6, y: passador.y } };
      const f = ease(d / 0.5);
      const ate = corta ? { x: eu.x + 5, y: eu.y - 1 } : alvoDoPasse;
      return { atores, bola: lerp({ x: passador.x - 6, y: passador.y }, ate, f), texto: d > 0.4 ? (corta ? 'CORTOU!' : 'O PASSE PASSOU!') : undefined };
    },
  },
  {
    codigo: 'GOL', nome: 'Goleiro', sub: 'Pule no canto do chute', crop: GOL_CROP, segundo: 'BOM', valor: 80,
    quadro: (_a, toque, d) => {
      const lado = toque === 'BOM' ? 1 : -1;
      const mergulho = toque && toque !== 'ERRO' && d < 0.9;
      const x = 135 + (mergulho ? lado * 16 * ease(d / 0.25) : 0);
      const atores = [EU('GOL', { x, y: 70 }, mergulho ? 'MERGULHO' : 'FRENTE_PARADO', !!mergulho && lado > 0), RIV('ATA', 'chutador_base', { x: 135, y: 126 }, toque && d < 0.3 ? 'LADO_CHUTE' : 'COSTAS_PARADO', false)];
      if (!toque || d > 0.9) return { atores, bola: { x: 140, y: 121 } };
      const f = ease(d / 0.28);
      return { atores, bola: lerp({ x: 140, y: 121 }, { x: 135 + lado * 20, y: 64 }, f), texto: d > 0.3 ? 'DEFENDEU!' : undefined };
    },
  },
];

const CLIPE = 5.6;
export const DURACAO_TODOS = CENAS.length * CLIPE;

function cenaDoCrop(crop: P) {
  cartao(QUADRO.x - 1, QUADRO.y - 1, QUADRO.w + 2, QUADRO.h + 2, COR.contorno);
  const h = QUADRO.h / ESC_GOL;
  ctx.drawImage(cenario() as CanvasImageSource, crop.x, crop.y, FONTE_GOL.w, h, QUADRO.x * pin.px, QUADRO.y * pin.px, QUADRO.w * pin.px, QUADRO.h * pin.px);
}

export function desenharTodos(canvas: HTMLCanvasElement, t: number): void {
  ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  pin = new Pincel(ctx);
  const k = Math.min(CENAS.length - 1, Math.floor(t / CLIPE));
  desenharCena(k, t - k * CLIPE);
  selo();
}

function selo() {
  pin.placa(220, 467, 46, 11, { fundo: COR.amarelo });
  pin.texto('PRÉVIA', 243, 472.5, 7, TEXTO, COR.tinta, { peso: 700 });
}

/** Uma cena do Treino (índice em CENAS) no instante `a` (s) desde o início do clipe. */
function desenharCena(k: number, a: number): void {
  const c = CENAS[k]!;
  const lances: Lance[] = [
    { t: 2.0, r: 'PERFEITO', pos: 0.5 },
    { t: 4.2, r: c.segundo === 'ERRO' ? 'ERROU' : c.segundo, pos: c.segundo === 'ERRO' ? 0.86 : c.segundo === 'BOM' ? 0.6 : 0.49 },
  ];
  const { ultimo, desde } = lanceAtual(a, lances);
  const toque: Res | null = ultimo ? (ultimo.r === 'ERROU' ? 'ERRO' : ultimo.r) : null;
  fundo();
  topo(`Treino de ${c.nome}`, `${k + 1} de ${CENAS.length} · ${c.sub}`);
  cenaDoCrop(c.crop);
  const q = c.quadro(a, toque, desde);
  const no = (p: P): P => ({ x: QUADRO.x + (p.x - c.crop.x) * ESC_GOL, y: QUADRO.y + (p.y - c.crop.y) * ESC_GOL });
  ctx.save();
  ctx.beginPath();
  ctx.rect(QUADRO.x * pin.px, QUADRO.y * pin.px, QUADRO.w * pin.px, QUADRO.h * pin.px);
  ctx.clip();
  const atores = [...q.atores].sort((x, y) => x.p.y - y.p.y);
  for (const at of atores) {
    const pe = no(at.p);
    boneco(at.pos, at.time, at.nome, at.pose ?? 'LADO_PARADO', { x: pe.x, y: pe.y - (at.pulo ?? 0) * ESC_GOL }, ESC_GOL, at.espelhar ?? false);
  }
  const b = no(q.bola);
  if (q.bola.alto) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x * pin.px, b.y * pin.px, 3 * pin.px, 1.2 * pin.px, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  bola({ x: b.x, y: b.y - (q.bola.alto ?? 0) * ESC_GOL }, 6);
  ctx.restore();
  if (q.texto) pin.texto(q.texto, 135, 84, q.texto.length > 12 ? 17 : 22, DISPLAY, COR.placa, { contorno: COR.contorno, espessura: 1.5 });
  qte(a, 0, lances, Math.min(0.16, Math.max(0.06, 0.16 - (c.valor - 40) * 0.002)));
  pin.texto(`Bruninho · ${c.nome} ${virgula(c.valor)} · zona verde pelo valor`, 135, 425, 7.5, TEXTO, COR.placa, { peso: 500 });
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

// ---------- Reels de anúncio do Treino (prévia) ----------
const R_ABERTURA = 3.4;
const R_CLIPES = ['FIN', 'DRI', 'DEF'].map((c) => CENAS.findIndex((x) => x.codigo === c));
const R_CLIPE = 4.8;
const R_NOTAS = 4.4;
const R_REGRAS = 4.4;
const R_CHAMADA = 3.4;
export const DURACAO_REELS = R_ABERTURA + R_CLIPES.length * R_CLIPE + R_NOTAS + R_REGRAS + R_CHAMADA;

function cartelaReels(titulo: string, linhas: string[], t: number, rodape?: string) {
  fundo();
  topo('Varzeão da Mata', 'Novidade da T4');
  const f = ease(t / 0.4);
  cartao(14, 70 + (1 - f) * 20, 242, 40, FUNDO_CARTAO);
  pin.texto(titulo, 135, 91 + (1 - f) * 20, 22, DISPLAY, COR.placa, { contorno: COR.contorno });
  linhas.forEach((l, i) => {
    const fi = ease((t - 0.5 - i * 0.45) / 0.35);
    if (fi <= 0) return;
    cartao(14, 128 + i * 52 + (1 - fi) * 14, 242, 44);
    pin.texto(l, 135, 150 + i * 52 + (1 - fi) * 14, l.length > 24 ? 12 : 15, DISPLAY, COR.tinta);
  });
  if (rodape) pin.texto(rodape, 135, 450, 8, TEXTO, COR.placa, { peso: 500 });
}

function reelsNotas(t: number) {
  fundo();
  topo('Notas do Treino', 'Quanto mais perfeito, mais Habilidade');
  const notas: [string, string, string, string][] = [
    ['OURO', '#E8B923', 'todos Perfeitos', '100% do ganho'],
    ['PRATA', '#C8CDD6', '60% dos pontos', '80% do ganho'],
    ['BRONZE', '#B9773B', '35% dos pontos', '60% do ganho'],
    ['COMPLETOU', '#9AA58C', 'terminou os 6 toques', '40% do ganho'],
  ];
  notas.forEach(([nome, cor, regra, ganho], i) => {
    const f = ease((t - 0.3 - i * 0.5) / 0.4);
    if (f <= 0) return;
    const y = 62 + i * 82 + (1 - f) * 16;
    cartao(14, y, 242, 72);
    pin.r(22, y + 10, 52, 52, COR.contorno);
    pin.r(23, y + 11, 50, 50, cor);
    pin.texto(nome, 168, y + 24, nome.length > 6 ? 17 : 22, DISPLAY, COR.tinta);
    pin.texto(regra, 168, y + 44, 8, TEXTO, '#6B5640', { peso: 500 });
    pin.texto(ganho, 168, y + 58, 8, TEXTO, '#2E7A35', { peso: 700 });
  });
}

export function desenharReels(canvas: HTMLCanvasElement, t: number): void {
  ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  pin = new Pincel(ctx);
  let r = t;
  if (r < R_ABERTURA) {
    cartelaReels('TREINO JOGÁVEL', ['Treinar agora dá', 'Habilidade de verdade', 'Sem precisar jogar'], r, 'Chega com a T4');
    selo();
    return;
  }
  r -= R_ABERTURA;
  if (r < R_CLIPES.length * R_CLIPE) {
    desenharCena(R_CLIPES[Math.floor(r / R_CLIPE)]!, r % R_CLIPE);
  } else {
    r -= R_CLIPES.length * R_CLIPE;
    if (r < R_NOTAS) reelsNotas(r);
    else if (r < R_NOTAS + R_REGRAS) cartelaReels('COMO FUNCIONA', ['6 toques por Treino', 'Escolha qualquer Habilidade', '1 Treino valendo por dia'], r - R_NOTAS, 'O dia vira à meia-noite');
    else {
      fundo();
      topo('Varzeão da Mata', 'Novidade da T4');
      const x = r - R_NOTAS - R_REGRAS;
      boneco('ATA', TIME, NOME, 'FRENTE_COMEMORA', { x: 135, y: 230 }, 7);
      pin.texto('TREINE HOJE', 135, 290, 26, DISPLAY, COR.placa, { contorno: COR.contorno });
      pin.texto('7 dias seguidos de Ouro', 135, 318, 10, TEXTO, COR.placa, { peso: 500 });
      pin.texto('rendem a Conquista Treino de Ouro', 135, 332, 8, TEXTO, COR.placa, { peso: 500 });
      if (x > 0.8) botao('ABRA O APP', 55, 380, 160, 30, COR.amarelo);
    }
  }
  selo();
}

const g = globalThis as unknown as { desenhar: typeof desenhar; DURACAO: number; PRONTO: Promise<unknown>; desenharTodos: typeof desenharTodos; DURACAO_TODOS: number; desenharReels: typeof desenharReels; DURACAO_REELS: number };
g.desenhar = desenhar;
g.DURACAO = DURACAO;
g.desenharTodos = desenharTodos;
g.DURACAO_TODOS = DURACAO_TODOS;
g.desenharReels = desenharReels;
g.DURACAO_REELS = DURACAO_REELS;
g.PRONTO = PRONTO;
