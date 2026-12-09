/**
 * Cenas do Treino jogável (ADR-0158): um lance curto por Habilidade, com o boneco do próprio
 * Jogador, desenhado num canvas de 246×196 pixels lógicos (um pedaço do campo ampliado).
 * O site usa durante o mini-jogo; quem decide o toque é o QTE, aqui só se desenha o resultado.
 */
import type { Posicao, TimeId } from '@liga/shared';
import { cenario } from './cenario.js';
import { visualDoJogador } from './desenho.js';
import { COR } from './pixel.js';
import { ALTURA_SPRITE, LARGURA_SPRITE, sprite, type Pose } from './sprites.js';

export type HabilidadeDoTreino = 'FIN' | 'PAS' | 'DRI' | 'VEL' | 'CRU' | 'DEF' | 'MAR' | 'GOL';
export type ToqueNaCena = 'PERFEITO' | 'BOM' | 'ERRO';
/** Quem treina: o boneco do próprio Jogador. */
export interface QuemTreina {
  time: TimeId;
  posicao: Posicao;
  nome: string;
}

type P = { x: number; y: number };
type Ator = { pos: Posicao; time: TimeId; nome: string; p: P; pose: Pose; espelhar: boolean; pulo: number };
type Quadro = { atores: Ator[]; bola: P & { alto?: number }; texto?: string | undefined };

export const LARGURA_DA_CENA = 246;
export const ALTURA_DA_CENA = 196;
const LARGURA_NO_CAMPO = 114;
const ESC = LARGURA_DA_CENA / LARGURA_NO_CAMPO;
const GOL_CROP = { x: 78, y: 42 };
const MEIO_CROP = { x: 78, y: 214 };

const ease = (f: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, f)), 3);
const lerp = (a: P, b: P, f: number): P => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
const corre = (a: number) => (Math.floor(a * 8) % 2 === 0 ? 'LADO_CORRE_A' : 'LADO_CORRE_B') as Pose;

interface Cena {
  nome: string;
  sub: string;
  crop: P;
  quadro: (eu: (pos: Posicao, p: P, pose?: Pose, espelhar?: boolean, pulo?: number) => Ator, a: number, toque: ToqueNaCena | null, d: number) => Quadro;
}

const RIVAL: TimeId = 'CAP';
const COMPANHEIRO = (time: TimeId, pos: Posicao, nome: string, p: P, pose: Pose = 'LADO_PARADO', espelhar = false, pulo = 0): Ator => ({ pos, time, nome, p, pose, espelhar, pulo });
const RIV = (pos: Posicao, nome: string, p: P, pose: Pose = 'LADO_PARADO', espelhar = true): Ator => ({ pos, time: RIVAL, nome, p, pose, espelhar, pulo: 0 });

/** Rival e companheiros são Jogadores da Base; o rival é de outro Time que não o do Jogador. */
function cenas(time: TimeId): Record<HabilidadeDoTreino, Cena> {
  const comp = (pos: Posicao, nome: string, p: P, pose?: Pose, espelhar?: boolean, pulo?: number) => COMPANHEIRO(time, pos, nome, p, pose, espelhar, pulo);
  return {
    FIN: {
      nome: 'Finalização', sub: 'Chute no canto antes do goleiro', crop: GOL_CROP,
      quadro: (eu, a, toque, d) => {
        const voa = toque === 'BOM' && d < 0.6;
        const atores = [RIV('GOL', 'goleiro_base', { x: 135 + Math.sin(a * 2.3) * 7, y: 66 }, voa ? 'MERGULHO' : 'FRENTE_PARADO', false), eu('ATA', { x: 135, y: 124 }, toque && d < 0.35 ? 'LADO_CHUTE' : 'COSTAS_PARADO')];
        if (!toque || d > 0.8) return { atores, bola: { x: 140, y: 122 } };
        const alvo = toque === 'PERFEITO' ? { x: 119, y: 58 } : toque === 'BOM' ? { x: 148, y: 60 } : { x: 196, y: 44 };
        const f = ease(d / 0.4);
        return { atores, bola: { ...lerp({ x: 140, y: 122 }, alvo, f), alto: Math.sin(f * Math.PI) * 7 }, texto: d > 0.4 ? (toque === 'ERRO' ? 'PRA FORA!' : 'GOL!') : undefined };
      },
    },
    PAS: {
      nome: 'Passe', sub: 'Bola no pé do companheiro que corre', crop: MEIO_CROP,
      quadro: (eu, a, toque, d) => {
        const c = lerp({ x: 150, y: 236 }, { x: 178, y: 236 }, (a % 2.2) / 2.2);
        const rival = { x: 137, y: 258 + Math.sin(a * 2) * 3 };
        const atores = [comp('ATA', 'companheiro_base', c, corre(a)), RIV('ZAG', 'zagueiro_base', rival), eu('MEI', { x: 100, y: 272 }, toque && d < 0.3 ? 'LADO_CHUTE' : 'LADO_PARADO')];
        if (!toque || d > 0.9) return { atores, bola: { x: 106, y: 270 } };
        const alvo = toque === 'ERRO' ? { x: rival.x - 4, y: rival.y - 2 } : { x: c.x + 4, y: c.y - 2 };
        return { atores, bola: lerp({ x: 106, y: 270 }, alvo, ease(d / 0.45)), texto: d > 0.45 ? (toque === 'ERRO' ? 'CORTARAM!' : 'NO PÉ!') : undefined };
      },
    },
    DRI: {
      nome: 'Drible', sub: 'Passe pelo marcador sem perder a bola', crop: MEIO_CROP,
      quadro: (eu, a, toque, d) => {
        const chegada = { x: 118, y: 262 };
        const passou = toque && toque !== 'ERRO' && d < 1.2;
        const p = passou ? lerp(chegada, { x: 162, y: 252 }, ease(d / 0.5)) : lerp({ x: 88, y: 266 }, chegada, Math.min(1, (a % 2.2) / 1.8));
        const marcador = { x: 132, y: 258 };
        const atores = [RIV('ZAG', 'marcador_base', marcador, passou && d > 0.15 ? 'MERGULHO' : 'LADO_PARADO'), eu('ATA', p, corre(a))];
        const bola = toque === 'ERRO' && d < 1.2 ? { x: marcador.x - 6, y: marcador.y } : { x: p.x + 6, y: p.y - 1 };
        return { atores, bola, texto: toque && d > 0.35 && d < 1.2 ? (toque === 'ERRO' ? 'PERDEU!' : 'PASSOU!') : undefined };
      },
    },
    VEL: {
      nome: 'Velocidade', sub: 'Arranque e chegue antes na bola', crop: MEIO_CROP,
      quadro: (eu, a, toque, d) => {
        const base = (a % 2.2) / 2.2;
        const corrida = toque && d < 1.2;
        const f = corrida ? ease(d / 0.6) : 1;
        const x = (fim: number, ini: number) => 86 + (ini + (fim - ini) * f) * 100;
        const meu = corrida ? (toque === 'ERRO' ? 0.55 : 0.95) : 0.3 + base * 0.2;
        const deles = corrida ? (toque === 'ERRO' ? 0.95 : 0.6) : 0.32 + base * 0.2;
        const atores = [eu('ATA', { x: x(meu, 0.3 + base * 0.2), y: 252 }, corre(a)), RIV('ZAG', 'corredor_base', { x: x(deles, 0.32 + base * 0.2), y: 270 }, corre(a + 0.06), false)];
        return { atores, bola: { x: 186, y: 260 }, texto: corrida && d > 0.5 ? (toque === 'ERRO' ? 'CHEGOU DEPOIS!' : 'ARRANCOU!') : undefined };
      },
    },
    CRU: {
      nome: 'Cruzamento', sub: 'Bola na cabeça do atacante', crop: { x: 40, y: 42 },
      quadro: (eu, a, toque, d) => {
        const p = lerp({ x: 52, y: 128 }, { x: 52, y: 104 }, Math.min(1, (a % 2.2) / 1.8));
        const atacante = { x: 120, y: 88 };
        const cabeceia = toque && toque !== 'ERRO' && d > 0.45 && d < 0.8;
        const atores = [
          RIV('GOL', 'goleiro_base', { x: 135, y: 64 }, 'FRENTE_PARADO', false),
          comp('ATA', 'atacante_base', atacante, 'COSTAS_PARADO', false, cabeceia ? 4 : 0),
          RIV('ZAG', 'zagueiro_base', { x: 106, y: 94 }, 'COSTAS_PARADO', false),
          eu('ZAG', p, toque && d < 0.3 ? 'LADO_CHUTE' : 'COSTAS_CORRE_A'),
        ];
        if (!toque || d > 1.1) return { atores, bola: { x: p.x + 5, y: p.y - 2 } };
        const sai = { x: 58, y: 104 };
        if (d < 0.5) {
          const f = ease(d / 0.5);
          const alvo = toque === 'ERRO' ? { x: 150, y: 60 } : { x: atacante.x, y: atacante.y - 14 };
          return { atores, bola: { ...lerp(sai, alvo, f), alto: Math.sin(f * Math.PI) * 16 } };
        }
        if (toque === 'ERRO') return { atores, bola: { x: 162, y: 50 }, texto: 'PASSOU DE TODO MUNDO!' };
        return { atores, bola: lerp({ x: atacante.x, y: atacante.y - 14 }, { x: 126, y: 56 }, ease((d - 0.5) / 0.3)), texto: 'NA CABEÇA!' };
      },
    },
    DEF: {
      nome: 'Defesa', sub: 'Carrinho na hora certa', crop: MEIO_CROP,
      quadro: (eu, a, toque, d) => {
        const andando = lerp({ x: 182, y: 260 }, { x: 140, y: 262 }, Math.min(1, (a % 2.2) / 1.8));
        const carrinho = toque && toque !== 'ERRO' && d < 1.1;
        const p = carrinho ? lerp({ x: 112, y: 264 }, { x: 132, y: 263 }, ease(d / 0.25)) : { x: 112, y: 264 };
        const rival = toque === 'ERRO' && d < 1.1 ? lerp(andando, { x: 90, y: 266 }, ease(d / 0.6)) : andando;
        const atores = [RIV('ATA', 'atacante_base', rival, corre(a)), eu('ZAG', p, carrinho ? 'MERGULHO' : 'LADO_PARADO')];
        const bola = carrinho ? lerp({ x: rival.x - 6, y: rival.y }, { x: 120, y: 296 }, ease(d / 0.6)) : { x: rival.x - 6, y: rival.y };
        return { atores, bola, texto: toque && d > 0.3 && d < 1.1 ? (toque === 'ERRO' ? 'PASSOU POR VOCÊ!' : 'DESARMOU!') : undefined };
      },
    },
    MAR: {
      nome: 'Marcação', sub: 'Feche a linha do passe', crop: MEIO_CROP,
      quadro: (eu, a, toque, d) => {
        const passador = { x: 170, y: 268 };
        const alvo = { x: 96, y: 244 };
        const corta = toque && toque !== 'ERRO' && d < 1.1;
        const p = corta ? lerp({ x: 128, y: 270 }, { x: 132, y: 256 }, ease(d / 0.25)) : { x: 128 + Math.sin(a * 3) * 4, y: 270 };
        const atores = [RIV('ATA', 'atacante_base', alvo, 'LADO_PARADO', false), RIV('MEI', 'meia_base', passador, toque && d < 0.3 ? 'LADO_CHUTE' : 'LADO_PARADO'), eu('MEI', p, corta ? 'LADO_CORRE_A' : 'LADO_PARADO')];
        if (!toque || d > 1.1) return { atores, bola: { x: passador.x - 6, y: passador.y } };
        const ate = corta ? { x: p.x + 5, y: p.y - 1 } : alvo;
        return { atores, bola: lerp({ x: passador.x - 6, y: passador.y }, ate, ease(d / 0.5)), texto: d > 0.4 ? (corta ? 'CORTOU!' : 'O PASSE PASSOU!') : undefined };
      },
    },
    GOL: {
      nome: 'Goleiro', sub: 'Pule no canto do chute', crop: GOL_CROP,
      quadro: (eu, _a, toque, d) => {
        const lado = toque === 'BOM' ? 1 : -1;
        const mergulho = !!toque && toque !== 'ERRO' && d < 0.9;
        const x = 135 + (mergulho ? lado * 16 * ease(d / 0.25) : 0);
        const atores = [eu('GOL', { x, y: 70 }, mergulho ? 'MERGULHO' : 'FRENTE_PARADO', mergulho && lado > 0), RIV('ATA', 'chutador_base', { x: 135, y: 126 }, toque && d < 0.3 ? 'LADO_CHUTE' : 'COSTAS_PARADO', false)];
        if (!toque || d > 0.9) return { atores, bola: { x: 140, y: 121 } };
        const canto = toque === 'ERRO' ? { x: 135 - lado * 22, y: 62 } : { x: 135 + lado * 20, y: 64 };
        return { atores, bola: lerp({ x: 140, y: 121 }, canto, ease(d / 0.28)), texto: d > 0.3 ? (toque === 'ERRO' ? 'GOL DELES!' : 'DEFENDEU!') : undefined };
      },
    },
  };
}

export const NOME_DO_TREINO: Readonly<Record<HabilidadeDoTreino, { nome: string; sub: string }>> = Object.fromEntries(
  Object.entries(cenas('ONC')).map(([k, c]) => [k, { nome: c.nome, sub: c.sub }]),
) as Record<HabilidadeDoTreino, { nome: string; sub: string }>;

/**
 * Desenha a cena no canvas inteiro. `a`: segundos desde o começo do Treino (movimento de fundo);
 * `toque`/`d`: o último toque e há quantos segundos ele foi (null antes do primeiro).
 * Devolve o texto do lance ("GOL!", "DESARMOU!"), para a página mostrar por cima.
 */
export function desenharCenaDoTreino(canvas: HTMLCanvasElement | OffscreenCanvas, habilidade: HabilidadeDoTreino, quem: QuemTreina, a: number, toque: ToqueNaCena | null, d: number): string | undefined {
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  const px = canvas.width / LARGURA_DA_CENA;
  const c = cenas(quem.time === RIVAL ? 'ONC' : quem.time)[habilidade];
  ctx.fillStyle = COR.mata;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(cenario() as CanvasImageSource, c.crop.x, c.crop.y, LARGURA_NO_CAMPO, ALTURA_DA_CENA / ESC, 0, 0, canvas.width, ALTURA_DA_CENA * px);
  const eu = (pos: Posicao, p: P, pose: Pose = 'LADO_PARADO', espelhar = false, pulo = 0): Ator => ({ pos, time: quem.time, nome: quem.nome, p, pose, espelhar, pulo });
  const q = c.quadro(eu, a, toque, d);
  const no = (p: P): P => ({ x: (p.x - c.crop.x) * ESC, y: (p.y - c.crop.y) * ESC });
  const s = px * ESC;
  for (const at of [...q.atores].sort((x, y) => x.p.y - y.p.y)) {
    const pe = no(at.p);
    const img = sprite(at.pose, visualDoJogador(at.time, at.pos, at.nome), false) as CanvasImageSource;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(pe.x * px, pe.y * px, 4.5 * s, 1.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    const x = Math.round(pe.x * px - (LARGURA_SPRITE / 2) * s);
    const y = Math.round((pe.y - at.pulo * ESC) * px - ALTURA_SPRITE * s);
    ctx.save();
    if (at.espelhar) {
      ctx.translate(x + LARGURA_SPRITE * s, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
    } else ctx.drawImage(img, x, y, LARGURA_SPRITE * s, ALTURA_SPRITE * s);
    ctx.restore();
  }
  const b = no(q.bola);
  if (q.bola.alto) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(b.x * px, b.y * px, 3 * px, 1.2 * px, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bola em pixel.
  const lado = 6;
  const bx = Math.round(b.x - lado / 2);
  const by = Math.round(b.y - (q.bola.alto ?? 0) * ESC - lado / 2);
  const r = (x: number, y: number, w: number, h: number, cor: string) => {
    ctx.fillStyle = cor;
    ctx.fillRect(Math.round(x * px), Math.round(y * px), Math.round(w * px), Math.round(h * px));
  };
  r(bx, by + 1, lado, lado - 2, COR.contorno);
  r(bx + 1, by, lado - 2, lado, COR.contorno);
  r(bx + 1, by + 1, lado - 2, lado - 2, '#FFFFFF');
  r(bx + 1, by + 1, 1, 1, '#B9C4B2');
  return q.texto;
}
