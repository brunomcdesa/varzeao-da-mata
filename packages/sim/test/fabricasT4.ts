import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import type { EscalacaoT4, JogadorT4 } from '../src/tiposT4.js';

export const jogadorT4 = (id: string | null, posicao: PosicaoT4, ovr: number): JogadorT4 => ({ jogadorId: id, posicao, ovr, habilidades: habilidadesDoPerfilT4(posicao, ovr) });

/** 11 titulares na Formação e um Banco com um de cada Posição de linha. */
export function escalacaoT4(time: TimeId, ovr: number, formacao: FormacaoT4 = '4-4-2', prefixo: string = time, comBanco = true): EscalacaoT4 {
  return {
    time,
    jogadores: posicoesDaFormacaoT4(formacao).map((p, i) => jogadorT4(`${prefixo}${i}`, p, ovr)),
    ...(comBanco ? { banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => jogadorT4(`${prefixo}b${i}`, p, ovr - 3)) } : {}),
  };
}
