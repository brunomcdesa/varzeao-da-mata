/**
 * Efeitos de momento no Ao Vivo e no Replay do site (ADR-0095): os mesmos do Reels (ADR-0072 e
 * ADR-0074), mas com o campo inteiro, sem zoom e sem pausa.
 *
 * - No gol, a imagem treme por 0,5 s e clareia por 0,3 s; a rede estufa e balança.
 * - A bola deixa um rastro curto quando anda rápido; o carrinho levanta poeira.
 * - No cartão, o cartão gigante aparece por 1,4 s, sem o lance parar (o Ao Vivo segue o relógio).
 *
 * Tudo sai do tempo de jogo, então o mesmo instante fica igual no Ao Vivo, no Replay e depois
 * de pular na barra. As durações são em "s de Ao Vivo" (s de jogo ÷ VELOCIDADE_AO_VIVO), que é o
 * tempo que a pessoa vê na velocidade normal.
 */
import { COLUNAS, LINHAS, Pincel } from './pixel.js';
import type { Lado, SlotRef } from '@liga/sim';
import { ESCALA_BONECO, desenharQuadro, noCampo, type Camera, type OpcoesDesenho } from './desenho.js';
import { desenharVisaoTatica, type OpcoesDaTatica } from './visaoTatica.js';
import { cartelaDaPausaEm, desenharCartelaDaPausa } from './pausa.js';
import { DURACAO_DO_CARTAO, cameraDoOnze, comFestaDoGol, desenharCartaoGigante, ehOnze, type MomentoDoCartao } from './video.js';
import { VELOCIDADE_AO_VIVO, type Timeline } from './timeline.js';

/** Quanto dura o tremor do gol (s de Ao Vivo). */
export const TREMOR_DO_GOL = 0.5;
/** Quanto dura o clarão do gol (s de Ao Vivo). */
export const CLARAO_DO_GOL = 0.3;
/** Quanto dura o rastro da bola (s de Ao Vivo). */
const RASTRO = 0.2;

/** Como o site mostra a Partida: a transmissão de sempre ou a Visão tática. */
export type VisaoDoSite = 'TV' | 'TATICA';

export interface EfeitosDoSite extends Pick<OpcoesDesenho, 'camera' | 'rastro' | 'semLetreiro'> {
  /** Cartão gigante na tela agora, com o quanto dele já passou (0 a 1). */
  cartao?: { momento: MomentoDoCartao; f: number };
}

/**
 * Efeitos do instante `t` (s de jogo). `semMovimento` (quem pediu menos movimento no aparelho)
 * tira o tremor e o clarão; o resto fica.
 */
export function efeitosDoSite(tl: Timeline, t: number, o: { semMovimento?: boolean } = {}): EfeitosDoSite {
  // Na disputa de pênaltis a tela já tem o efeito dela.
  const disputa = t > tl.duracaoDoJogo;
  // Até a T3: câmera parada no campo inteiro (zoom 1), só para o tremor e para ligar rede e poeira.
  // Onze em campo (T4, ADR-0148): a câmera segue a bola, como no Reels, um pouco mais perto.
  const camera: Camera =
    ehOnze(tl) && !disputa && !o.semMovimento
      ? cameraDoOnze(tl, (d) => Math.min(tl.duracaoDoJogo, Math.max(0, t + d * VELOCIDADE_AO_VIVO)))
      : { cx: COLUNAS / 2, cy: LINHAS / 2, zoom: 1 };
  if (!o.semMovimento && !disputa) {
    for (const j of tl.janelas) {
      if (j.lance.tipo !== 'GOL') continue;
      const dt = (t - j.resolucao) / VELOCIDADE_AO_VIVO;
      if (dt < 0 || dt >= TREMOR_DO_GOL) continue;
      camera.tremor = { x: Math.sin(dt * 70) * 2.5 * (1 - dt / TREMOR_DO_GOL), y: Math.cos(dt * 55) * 1.5 * (1 - dt / TREMOR_DO_GOL) };
      if (dt < CLARAO_DO_GOL) camera.flash = 1 - dt / CLARAO_DO_GOL;
      break;
    }
  }
  const rastro = disputa ? [] : [RASTRO, 0.15, 0.1, 0.05, 0].map((d) => tl.bolaNoInstante(t - d * VELOCIDADE_AO_VIVO));
  const efeitos: EfeitosDoSite = { camera, rastro };
  const cartao = cartaoGiganteEm(tl, t);
  if (cartao) {
    efeitos.cartao = cartao;
    // O gigante já diz "Amarelo!"/"Expulso!": o letreiro de sempre sai da tela.
    efeitos.semLetreiro = true;
  }
  return efeitos;
}

/** Zoom da câmera que segue um Jogador (a de sempre, com onze, é 1,2×). */
export const ZOOM_DE_SEGUIR = 1.9;

/** O lugar que o Jogador ocupa em campo em `t`, ou null (no Banco, já saiu ou foi expulso). */
export function lugarDoSeguido(tl: Timeline, t: number, s: { lado: Lado; ocupante: number }): SlotRef | null {
  if (t > tl.duracaoDoJogo) return null;
  for (let indice = 0; indice < tl.escalacoes[s.lado].jogadores.length; indice++) {
    const slot = { lado: s.lado, indice };
    if (tl.ocupanteEm(slot, t) === s.ocupante) return tl.emCampo(slot, t) ? slot : null;
  }
  return null;
}

/** Câmera que segue um Jogador: média da posição dele em ±0,6 s de Ao Vivo, sem sair do cenário. */
export function cameraDoSeguido(tl: Timeline, t: number, slot: SlotRef): Camera {
  let [sx, sy, peso] = [0, 0, 0];
  for (let k = -6; k <= 6; k++) {
    const w = 7 - Math.abs(k);
    const p = noCampo(tl.posicaoNoInstante(slot, t + k * 0.1 * VELOCIDADE_AO_VIVO));
    sx += p.x * w;
    sy += p.y * w;
    peso += w;
  }
  const [meiaL, meiaA] = [COLUNAS / 2 / ZOOM_DE_SEGUIR, LINHAS / 2 / ZOOM_DE_SEGUIR];
  return {
    cx: Math.min(COLUNAS - meiaL, Math.max(meiaL, sx / peso)),
    cy: Math.min(LINHAS - meiaA, Math.max(meiaA, sy / peso - 14)),
    zoom: ZOOM_DE_SEGUIR,
    escalaBoneco: ESCALA_BONECO / 1.2,
  };
}

/** O cartão gigante no instante `t` (s de jogo): aparece quando o juiz levanta o cartão. */
export function cartaoGiganteEm(tl: Timeline, t: number): { momento: MomentoDoCartao; f: number } | null {
  for (const c of tl.cartoes) {
    const dt = (t - c.t) / VELOCIDADE_AO_VIVO;
    if (dt < 0 || dt >= DURACAO_DO_CARTAO) continue;
    const inicio = c.t / VELOCIDADE_AO_VIVO;
    return { momento: { inicio, fim: inicio + DURACAO_DO_CARTAO, tJogo: c.t, cartao: c.cartao, lado: c.lado, ocupante: c.ocupante }, f: dt / DURACAO_DO_CARTAO };
  }
  return null;
}

/** Desenha um quadro do Ao Vivo ou do Replay com os efeitos de momento. */
export function desenharQuadroDoSite(ctx: CanvasRenderingContext2D, tl: Timeline, t: number, o: OpcoesDaTatica & { semMovimento?: boolean; visao?: VisaoDoSite }): void {
  const { cartao, ...efeitos } = efeitosDoSite(tl, t, { semMovimento: o.semMovimento ?? false });
  const disputa = t > tl.duracaoDoJogo;
  if (o.visao === 'TATICA' && !disputa) {
    const b = tl.bolaNoToque(t);
    const passe = b?.tipo === 'PASSE' && b.de && b.para ? { de: b.de.slot, para: b.para.slot } : null;
    desenharVisaoTatica(ctx, tl.estado(t), { ...o, passe, ...(efeitos.semLetreiro ? { semLetreiro: true } : {}) });
  } else {
    // Seguir um Jogador: a câmera é dele enquanto está em campo; fora dele, a de sempre.
    const slot = o.seguindo ? lugarDoSeguido(tl, t, o.seguindo) : null;
    if (slot) efeitos.camera = { ...efeitos.camera, ...cameraDoSeguido(tl, t, slot) };
    else if (!o.semMovimento && efeitos.camera) efeitos.camera = comFestaDoGol(tl, t, efeitos.camera);
    desenharQuadro(ctx, tl.estado(t), { ...o, ...efeitos });
  }
  // Intervalo e Prorrogação (T6, ADR-0210): a cartela cobre o campo enquanto o jogo está parado.
  const parada = cartelaDaPausaEm(tl, t);
  if (parada) desenharCartelaDaPausa(new Pincel(ctx), tl, parada.pausa, parada.s, parada.alfa, o);
  else if (cartao) desenharCartaoGigante(new Pincel(ctx), cartao.momento, cartao.f, o);
}
