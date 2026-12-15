/**
 * Visão tática do Ao Vivo e do Replay: uma prancheta com o campo inteiro de cima. Cada Jogador é
 * uma ficha com o número da camisa, as linhas ligam cada setor da Formação, quem está com a bola
 * fica aceso e a seta mostra o passe e a corrida. Mesmo relógio, placar e letreiros de sempre.
 */
import type { PosicaoT4 } from '@liga/shared';
import type { Lado, SlotRef } from '@liga/sim';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharBola, desenharDestaque, desenharLetreiroDaTroca, desenharPlacar, rotulo, visualDe, type OpcoesDesenho } from './desenho.js';
import { COLUNAS, COR, LINHAS, Pincel, contraste } from './pixel.js';
import type { EstadoQuadro, JogadorNoQuadro, Ponto } from './timeline.js';

/** Área do gramado na prancheta (grade lógica): sem Arquibancada, o campo fica mais largo. */
const AREA = { x: 14, y: 76, w: COLUNAS - 28, h: LINHAS - 92 } as const;
const RAIO = 9;
const TAMANHO_DO_NOME = 7;
const CAL = 'rgba(243,230,201,0.5)';
const LADOS = ['mandante', 'visitante'] as const;
const noQuadro = (p: Ponto): Ponto => ({ x: AREA.x + p.x * AREA.w, y: AREA.y + p.y * AREA.h });

export interface OpcoesDaTatica extends OpcoesDesenho {
  /** Nome da Formação de cada lado, escrito embaixo do placar ("4-4-2"). */
  formacoes?: Partial<Record<Lado, string>>;
  /** Passe em andamento no toque de bola: de quem para quem. */
  passe?: { de: SlotRef; para: SlotRef } | null;
}

export type LinhaDaFormacao = 'GOL' | 'DEFESA' | 'VOLANTES' | 'MEIO' | 'ATAQUE';
/**
 * Em que linha da Formação cada Posição joga. No 4-3-3 os pontas são atacantes; nas outras,
 * fecham a linha do meio. No 4-2-3-1 os volantes têm linha própria.
 */
export function linhaDaPosicao(p: PosicaoT4, formacao?: string): LinhaDaFormacao {
  if (p === 'GOL') return 'GOL';
  if (p === 'ZAG' || p === 'LAT') return 'DEFESA';
  if (p === 'VOL') return formacao === '4-2-3-1' ? 'VOLANTES' : 'MEIO';
  if (p === 'PON') return formacao === '4-3-3' ? 'ATAQUE' : 'MEIO';
  return p === 'ATA' ? 'ATAQUE' : 'MEIO';
}

export function desenharVisaoTatica(ctx: CanvasRenderingContext2D, e: EstadoQuadro, o: OpcoesDaTatica): void {
  const pin = new Pincel(ctx);
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  ctx.imageSmoothingEnabled = false;
  desenharPrancheta(pin);
  const ordem = e.jogadores.filter((j) => !j.saindo).sort((a, b) => a.pos.y - b.pos.y);
  for (const lado of LADOS) desenharLinhas(pin, ordem.filter((j) => j.slot.lado === lado), o, e, o.formacoes?.[lado]);

  const bola = noQuadro(e.bola);
  const dono = donoDaBola(ordem, bola);
  for (const j of ordem) desenharCorrida(pin, j);
  if (o.passe) desenharPasse(pin, ordem, bola, o.passe.para);
  // Quem está com a bola vem por último, por cima de quem encosta nele.
  for (const j of [...ordem.filter((x) => x !== dono), ...(dono ? [dono] : [])]) desenharFicha(pin, j, o, e, display, j === dono);
  desenharNomes(pin, ordem, o, texto);
  // A bola fica ao lado da ficha de quem está com ela, para não esconder o número.
  if (dono) {
    const d = noQuadro(dono.pos);
    desenharBolaGrande(pin, { x: d.x + (bola.x >= d.x ? 1 : -1) * (RAIO + 5), y: d.y - 4 });
  } else desenharBolaGrande(pin, bola);

  desenharPlacar(pin, e, o, display, texto);
  // A Formação embaixo de cada Time do placar.
  if (o.formacoes?.mandante) pin.texto(o.formacoes.mandante, 66, 57, 15, display, COR.placa, { contorno: COR.contorno });
  if (o.formacoes?.visitante) pin.texto(o.formacoes.visitante, COLUNAS - 66, 57, 15, display, COR.placa, { contorno: COR.contorno });
  if (e.destaque && !o.semLetreiro) desenharDestaque(pin, e, o, display, texto);
  else if (e.trocas) desenharLetreiroDaTroca(pin, e, o, display, texto);
}

/** Quem está com a bola no pé: o mais perto dela, se ela estiver encostada e no chão. */
function donoDaBola(jogadores: JogadorNoQuadro[], bola: Ponto): JogadorNoQuadro | null {
  let melhor: JogadorNoQuadro | null = null;
  let menor = RAIO + 1;
  for (const j of jogadores) {
    const p = noQuadro(j.pos);
    const d = Math.hypot(p.x - bola.x, p.y - bola.y);
    if (d < menor) [melhor, menor] = [j, d];
  }
  return melhor;
}

/** Moldura de madeira e gramado escuro, com as marcas do campo. */
function desenharPrancheta(pin: Pincel): void {
  const { x, y, w, h } = AREA;
  pin.r(0, 0, COLUNAS, LINHAS, COR.mata);
  pin.tabua(x - 10, y - 10, w + 20, h + 20);
  pin.r(x - 4, y - 4, w + 8, h + 8, COR.contorno);
  pin.r(x - 3, y - 3, w + 6, h + 6, '#2A5E3B');
  for (let i = 0; i < 12; i += 2) pin.r(x - 3, y + (i * h) / 12, w + 6, h / 12, '#2F6842');
  const meio = x + w / 2;
  const caixa = (bx: number, by: number, bw: number, bh: number) => {
    pin.r(bx, by, bw, 1, CAL);
    pin.r(bx, by + bh - 1, bw, 1, CAL);
    pin.r(bx, by + 1, 1, bh - 2, CAL);
    pin.r(bx + bw - 1, by + 1, 1, bh - 2, CAL);
  };
  caixa(x, y, w, h);
  pin.r(x, y + h / 2, w, 1, CAL);
  pin.r(meio - 1, y + h / 2 - 1, 3, 3, CAL);
  for (const topo of [true, false]) {
    caixa(meio - 66, topo ? y : y + h - 56, 132, 56);
    caixa(meio - 30, topo ? y : y + h - 20, 60, 20);
    pin.r(meio, topo ? y + 38 : y + h - 39, 2, 2, CAL);
    pin.r(meio - 20, topo ? y - 4 : y + h, 40, 4, COR.placa);
  }
  const c = pin.ctx;
  c.strokeStyle = CAL;
  c.lineWidth = pin.px;
  c.beginPath();
  c.arc(meio * pin.px, (y + h / 2) * pin.px, 34 * pin.px, 0, Math.PI * 2);
  c.stroke();
}

/** A cor das linhas: branca no visitante, como o aro da ficha; no mandante, a do uniforme que aparece no verde. */
function corDasLinhas(j: JogadorNoQuadro, o: OpcoesDesenho, e: EstadoQuadro): string {
  if (j.slot.lado === 'visitante') return '#FFFFFF';
  const v = visualDe(j, o, e);
  return contraste(v.camisa) === '#FFFFFF' && contraste(v.detalhe) !== '#FFFFFF' ? v.detalhe : v.camisa;
}

/** Quem saiu do setor (subiu ao ataque, voltou para marcar) solta da linha: diferença máxima na altura do campo. */
const FORA_DA_LINHA = 0.14;

/** Liga, da esquerda para a direita, quem joga na mesma linha da Formação. */
function desenharLinhas(pin: Pincel, jogadores: JogadorNoQuadro[], o: OpcoesDesenho, e: EstadoQuadro, formacao?: string): void {
  const c = pin.ctx;
  for (const linha of ['DEFESA', 'VOLANTES', 'MEIO', 'ATAQUE'] as const) {
    const dela = jogadores.filter((j) => linhaDaPosicao(j.posicao, formacao) === linha).sort((a, b) => a.pos.x - b.pos.x);
    if (dela.length < 2) continue;
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    for (const [largura, cor, alfa] of [[5, COR.contorno, 0.35], [2.5, corDasLinhas(dela[0]!, o, e), 0.6]] as const) {
      c.globalAlpha = alfa;
      c.strokeStyle = cor;
      c.lineWidth = largura * pin.px;
      c.beginPath();
      dela.forEach((j, i) => {
        const p = noQuadro(j.pos);
        if (i && Math.abs(j.pos.y - dela[i - 1]!.pos.y) < FORA_DA_LINHA) c.lineTo(p.x * pin.px, p.y * pin.px);
        else c.moveTo(p.x * pin.px, p.y * pin.px);
      });
      c.stroke();
    }
    c.restore();
  }
}

/** Ponta de seta em (x, y), virada para o ângulo `a`. */
function ponta(pin: Pincel, x: number, y: number, a: number, tam: number, cor: string): void {
  const c = pin.ctx;
  c.fillStyle = cor;
  c.beginPath();
  c.moveTo((x + Math.cos(a) * tam) * pin.px, (y + Math.sin(a) * tam) * pin.px);
  for (const d of [2.5, -2.5]) c.lineTo((x + Math.cos(a + d) * tam) * pin.px, (y + Math.sin(a + d) * tam) * pin.px);
  c.fill();
}

/** Quem corre de verdade ganha uma setinha na direção da corrida. */
function desenharCorrida(pin: Pincel, j: JogadorNoQuadro): void {
  if (Math.hypot(j.vel.x, j.vel.y) < 0.005) return;
  const a = Math.atan2(j.vel.y * AREA.h, j.vel.x * AREA.w);
  const p = noQuadro(j.pos);
  ponta(pin, p.x + Math.cos(a) * (RAIO + 5), p.y + Math.sin(a) * (RAIO + 5), a, 4, 'rgba(255,255,255,0.85)');
}

/** Passe em andamento: linha pontilhada da bola até quem vai receber. */
function desenharPasse(pin: Pincel, jogadores: JogadorNoQuadro[], bola: Ponto, para: SlotRef): void {
  const alvo = jogadores.find((j) => j.slot.lado === para.lado && j.slot.indice === para.indice);
  if (!alvo) return;
  const p = noQuadro(alvo.pos);
  const d = Math.hypot(p.x - bola.x, p.y - bola.y);
  if (d < RAIO + 12) return;
  const a = Math.atan2(p.y - bola.y, p.x - bola.x);
  const fim = { x: p.x - Math.cos(a) * (RAIO + 6), y: p.y - Math.sin(a) * (RAIO + 6) };
  const c = pin.ctx;
  c.save();
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 1.5 * pin.px;
  c.setLineDash([3 * pin.px, 3 * pin.px]);
  c.beginPath();
  c.moveTo(bola.x * pin.px, bola.y * pin.px);
  c.lineTo(fim.x * pin.px, fim.y * pin.px);
  c.stroke();
  c.restore();
  ponta(pin, fim.x, fim.y, a, 5, '#FFFFFF');
}

function disco(pin: Pincel, x: number, y: number, raio: number, cor: string): void {
  const c = pin.ctx;
  c.fillStyle = cor;
  c.beginPath();
  c.arc(x * pin.px, y * pin.px, raio * pin.px, 0, Math.PI * 2);
  c.fill();
}

const ocupante = (j: JogadorNoQuadro): number => j.ocupante ?? j.slot.indice;
const ehSeguido = (j: JogadorNoQuadro, o: OpcoesDesenho): boolean => o.seguindo?.lado === j.slot.lado && o.seguindo.ocupante === ocupante(j);

function desenharFicha(pin: Pincel, j: JogadorNoQuadro, o: OpcoesDesenho, e: EstadoQuadro, display: string, comBola: boolean): void {
  const { x, y } = noQuadro(j.pos);
  const v = visualDe(j, o, e);
  if (comBola) disco(pin, x, y, RAIO + 5, 'rgba(255,255,255,0.35)');
  if (ehSeguido(j, o)) disco(pin, x, y, RAIO + 4, COR.amarelo);
  disco(pin, x, y + 1.5, RAIO + 1, 'rgba(0,0,0,0.4)');
  disco(pin, x, y, RAIO + 1, COR.contorno);
  // Aro branco no visitante: os dois lados se separam mesmo com cores parecidas.
  disco(pin, x, y, RAIO, j.slot.lado === 'visitante' ? '#FFFFFF' : v.detalhe);
  disco(pin, x, y, RAIO - 2, v.camisa);
  const numero = o.numeros?.[j.slot.lado][ocupante(j)];
  const [valor, tam] = numero ? [String(numero), 13] : [j.posicao, 8];
  pin.texto(valor, x, y + 0.5, tam, display, contraste(v.camisa));
}

/** A bola da Partida, maior, centrada no ponto. */
function desenharBolaGrande(pin: Pincel, p: Ponto): void {
  const c = pin.ctx;
  const z = 1.6;
  c.save();
  c.translate(p.x * pin.px, p.y * pin.px);
  c.scale(z, z);
  desenharBola(pin, { x: 0, y: 3 }, 0);
  c.restore();
}

/** Nomes por cima de tudo. Quando dois se batem, o segundo vai para cima da ficha dele. */
function desenharNomes(pin: Pincel, jogadores: JogadorNoQuadro[], o: OpcoesDesenho, texto: string): void {
  const usados: { x: number; y: number; w: number }[] = [];
  const bate = (a: { x: number; y: number; w: number }) => usados.some((b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 2 && Math.abs(a.y - b.y) < TAMANHO_DO_NOME + 1);
  const fichas = jogadores.map((j) => ({ j, p: noQuadro(j.pos) }));
  const naFicha = (eu: JogadorNoQuadro, a: { x: number; y: number; w: number }) => fichas.some(({ j, p }) => j !== eu && Math.abs(p.x - a.x) < a.w / 2 + RAIO - 2 && Math.abs(p.y - a.y) < RAIO + 3);
  for (const { j, p } of fichas) {
    const nome = rotulo(o, j.slot.lado, ocupante(j)) ?? 'Base';
    pin.ctx.font = `600 ${TAMANHO_DO_NOME * pin.px}px ${texto}`;
    const w = pin.ctx.measureText(nome).width / pin.px;
    const x = Math.min(COLUNAS - w / 2 - 6, Math.max(w / 2 + 6, p.x));
    const embaixo = { x, y: p.y + RAIO + 6, w };
    const emCima = { x, y: p.y - RAIO - 6, w };
    const lugar = !bate(embaixo) && !naFicha(j, embaixo) ? embaixo : !bate(emCima) && !naFicha(j, emCima) ? emCima : bate(embaixo) ? emCima : embaixo;
    usados.push(lugar);
    pin.texto(nome, lugar.x, lugar.y, TAMANHO_DO_NOME, texto, ehSeguido(j, o) ? COR.amarelo : '#FFFFFF', { contorno: 'rgba(20,14,8,0.95)', peso: 600, espessura: 0.6 });
  }
}
