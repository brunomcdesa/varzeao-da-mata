/**
 * Estrelas de Título no escudo (ADR-0060): uma dourada por Título da Série A (ou da Liga
 * inteira, antes das Séries) e uma prata por Título da Série B. Toda estrela aparece assim que o
 * Título é decidido (ADR-0234), sem esperar a Temporada seguinte.
 */
import type { TimeId } from './index.js';

export interface Estrelas {
  ouro: number;
  prata: number;
  /** Copa (ADR-0088): uma por Título da Copa (o campo segue `bronze`, mas a estrela é verde-esmeralda, ADR-0146). */
  bronze?: number;
  /** Supercopa: uma por Título, azul. */
  supercopa?: number;
  /** Mundial da Mata (ADR-0211): uma por Título, branca brilhante; a mais rara, vem primeiro. */
  mundial?: number;
}

/** O que importa de cada Temporada para contar estrelas. */
export interface TituloDaTemporada {
  numero: number;
  campeao: TimeId | null;
  campeaoB?: TimeId | null;
  /** Campeão da Copa (ADR-0088), decidida no começo da Temporada. */
  campeaoCopa?: TimeId | null;
  /** Campeão da Supercopa (ADR-0118), decidida no começo da Temporada. */
  campeaoSupercopa?: TimeId | null;
  /** Campeão do Mundial da Mata (ADR-0211), decidido no começo da Temporada. */
  campeaoMundial?: TimeId | null;
}

/** Quantas estrelas cabem desenhadas acima do escudo; Títulos além disso não aparecem. */
export const MAXIMO_DE_ESTRELAS = 5;

export function estrelasDosTimes(temporadas: readonly TituloDaTemporada[]): Partial<Record<TimeId, Estrelas>> {
  const estrelas: Partial<Record<TimeId, Estrelas>> = {};
  const somar = (time: TimeId | null | undefined, tipo: keyof Estrelas) => {
    if (!time) return;
    const e = (estrelas[time] ??= { ouro: 0, prata: 0 });
    e[tipo] = (e[tipo] ?? 0) + 1;
  };
  for (const t of temporadas) {
    somar(t.campeaoCopa, 'bronze');
    somar(t.campeaoSupercopa, 'supercopa');
    somar(t.campeaoMundial, 'mundial');
    somar(t.campeao, 'ouro');
    somar(t.campeaoB, 'prata');
  }
  return estrelas;
}
