/**
 * Técnico obrigatório e Bônus tático (ADR-0158): a partir da T4, só o Técnico decide o Plano do
 * Time; sem Técnico, o Time joga no padrão. Até a T3, o Capitão decide quando não há Técnico.
 */
export const PRIMEIRA_TEMPORADA_COM_TECNICO_OBRIGATORIO = 4;
export function temTecnicoObrigatorio(numeroDaTemporada: number): boolean {
  return numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_TECNICO_OBRIGATORIO;
}
