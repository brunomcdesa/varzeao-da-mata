import { HABILIDADE_MAX, ovrDasHabilidades, type HabilidadeT4, type JogadorPublico } from '@liga/shared';

/** Treino que acabou de valer neste navegador (ADR-0242). */
export interface TreinoFeito {
  dia: string;
  habilidade: HabilidadeT4;
  ganho: number;
}
/** O Jogador publicado com o Treino recém-feito; se a publicação já tem esse Treino, não soma de novo. */
export function comTreinoFeito(j: JogadorPublico, t: TreinoFeito): JogadorPublico {
  const valor = (j.habilidades as Partial<Record<HabilidadeT4, number>>)[t.habilidade];
  if (typeof valor !== 'number' || j.treinos?.ultimos.some((u) => u.dia === t.dia)) return j;
  const habilidades = { ...j.habilidades, [t.habilidade]: Math.min(HABILIDADE_MAX, Math.round((valor + t.ganho) * 10) / 10) };
  return { ...j, habilidades, ovr: ovrDasHabilidades(j.posicao, habilidades) };
}
