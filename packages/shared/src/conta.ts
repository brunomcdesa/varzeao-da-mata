/**
 * Conta da Liga (ADR-0190): entrar com Google ou link mágico no e-mail; o Vínculo mora na Conta.
 * Vale a partir da T5 (já na Pré-temporada, como o App: `temporadaDoApp`). Antes, o Vínculo
 * segue só pelo navegador, como sempre.
 */
export const TEMPORADA_DA_CONTA = 5;
export const contaDaLiga = (temporada: number): boolean => temporada >= TEMPORADA_DA_CONTA;
