/**
 * Teto do Elenco (ADR-0226): da T5 em diante, um Time que já tem a média da Liga mais a folga não
 * recebe ninguém pela Inscrição nem pela Transferência, a não ser numa Posição em que não tem
 * ninguém. Regras puras; quem lê o banco é o worker.
 */
export const TEMPORADA_DO_TETO = 5;
export const temTetoDoElenco = (temporada: number): boolean => temporada >= TEMPORADA_DO_TETO;

/** Quantos Jogadores acima da média da Liga um Time pode ter e ainda receber gente. */
export const FOLGA_DO_TETO = 4;

/** O teto: a média de Jogadores por Time, arredondada, mais a folga. Sobe quando a Liga cresce. */
export function tetoDoElenco(elencos: readonly number[]): number {
  const media = elencos.length ? elencos.reduce((s, n) => s + n, 0) / elencos.length : 0;
  return Math.round(media) + FOLGA_DO_TETO;
}

/** O Time e quantos ele já tem, no Elenco e na Posição pedida. */
export interface VagaDoTime<T extends string = string> {
  time: T;
  elenco: number;
  naPosicao: number;
}

/** O Time pode receber alguém nesta Posição: abaixo do teto, ou sem ninguém nela. */
export const cabeNoTeto = (v: Pick<VagaDoTime, 'elenco' | 'naPosicao'>, teto: number): boolean => v.naPosicao === 0 || v.elenco < teto;

/**
 * Quem recebe primeiro: Time sem ninguém na Posição; entre eles (e depois, entre os outros), o de
 * menor Elenco; no empate, o que tem menos gente na Posição.
 */
export const prioridadeParaReceber = (a: VagaDoTime, b: VagaDoTime): number =>
  Number(a.naPosicao > 0) - Number(b.naPosicao > 0) || a.elenco - b.elenco || a.naPosicao - b.naPosicao;

/** Os Times que podem receber na Posição (com vaga no Limite e no teto), na ordem de prioridade. */
export function timesQuePrecisam<T extends string>(vagas: readonly VagaDoTime<T>[], limite: number, teto: number): VagaDoTime<T>[] {
  return vagas.filter((v) => v.naPosicao < limite && cabeNoTeto(v, teto)).sort((a, b) => prioridadeParaReceber(a, b) || a.time.localeCompare(b.time));
}
