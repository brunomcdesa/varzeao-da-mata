/**
 * Medidas do mundo da Visão 3D. O campo mantém a proporção do 2D (234×400), 1,5 vez maior que a do
 * boneco 2D: em 3D, com onze de cada lado, o tamanho do 2D dava sensação de campo lotado.
 */
import { VELOCIDADE_AO_VIVO, type Ponto } from '../timeline.js';

export const FOLGA_DO_CAMPO = 1.5;
export const LARGURA = 23.4 * FOLGA_DO_CAMPO;
export const COMPRIMENTO = 40 * FOLGA_DO_CAMPO;
/** Linha de fundo (z) do gol de baixo; o de cima fica em -FUNDO. */
export const FUNDO = COMPRIMENTO / 2;
/** 1 pixel do boneco 2D, em unidades do mundo. */
export const U = 0.155;
/** Altura do travessão. */
export const TRAVESSAO = 3.2;
/** Meia largura do gol. */
export const MEIO_GOL = 2.8 * FOLGA_DO_CAMPO;

export const mundoX = (p: Ponto): number => (p.x - 0.5) * LARGURA;
export const mundoZ = (p: Ponto): number => (p.y - 0.5) * COMPRIMENTO;
/** s de jogo → s que a pessoa vê no Ao Vivo. */
export const emVivo = (s: number): number => s / VELOCIDADE_AO_VIVO;
/** s que a pessoa vê → s de jogo. */
export const emJogo = (s: number): number => s * VELOCIDADE_AO_VIVO;
/** Velocidade em unidades por s de Ao Vivo. */
export const velocidade = (v: Ponto): number => Math.hypot(v.x * LARGURA, v.y * COMPRIMENTO) * VELOCIDADE_AO_VIVO;

export const limitar = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const suave = (x: number): number => {
  const c = limitar(x);
  return c * c * (3 - 2 * c);
};
/** 0 fora de [de, ate], 1 dentro, com rampas suaves de `entra` e `sai`. */
export const janela = (t: number, de: number, ate: number, entra: number, sai: number): number => suave((t - de) / entra) * (1 - suave((t - ate) / sai));
/** Altura da bola no mundo: voo e, no cabeceio, a altura da cabeça. */
export const alturaDaBola = (altura: number, cabeca = 0): number => 0.28 + altura * 3.7 + cabeca * 1.9;
