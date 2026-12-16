/** Regras puras das Boas-vindas guiadas (ADR-0192), sem tocar no navegador. */
import { voltaSegura } from './contaRegras.js';

/** NOVO: ainda não viu; DEPOIS: pediu "Fazer depois"; FEITO: terminou (ou viu as Dicas). */
export type EstadoDasBoasVindas = 'NOVO' | 'DEPOIS' | 'FEITO';

export function estadoDasBoasVindas(guardado: string | null): EstadoDasBoasVindas {
  return guardado === 'DEPOIS' || guardado === 'FEITO' ? guardado : 'NOVO';
}

/** Para onde voltar ao terminar ou adiar: a página guardada (do próprio site) ou a do Jogador. */
export function voltaDepoisDasBoasVindas(guardada: string | null, jogadorId: string): string {
  const v = voltaSegura(guardada);
  return v && !v.startsWith('#/boas-vindas') && !v.startsWith('#/dicas') && !v.startsWith('#/entrar') ? v : `#/jogador/${jogadorId}`;
}
