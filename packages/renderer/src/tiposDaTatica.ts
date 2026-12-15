/** Em que linha da Formação cada Posição joga (Visão tática). */
import type { PosicaoT4 } from '@liga/shared';
export type { Lado } from '@liga/sim';

export type LinhaDaFormacao = 'GOL' | 'DEFESA' | 'VOLANTES' | 'MEIO' | 'ATAQUE';
/** No 4-3-3 os pontas são atacantes; nas outras, fecham a linha do meio. No 4-2-3-1 os volantes têm linha própria. */
export function linhaDaPosicao(p: PosicaoT4, formacao?: string): LinhaDaFormacao {
  if (p === 'GOL') return 'GOL';
  if (p === 'ZAG' || p === 'LAT') return 'DEFESA';
  if (p === 'VOL') return formacao === '4-2-3-1' ? 'VOLANTES' : 'MEIO';
  if (p === 'PON') return formacao === '4-3-3' ? 'ATAQUE' : 'MEIO';
  return p === 'ATA' ? 'ATAQUE' : 'MEIO';
}
