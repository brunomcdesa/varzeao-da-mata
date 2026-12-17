import { PARAMETROS } from './parametros.js';
import type { Rng } from './rng.js';

const logit = (p: number) => Math.log(p / (1 - p));
const sigmoide = (x: number) => 1 / (1 + Math.exp(-x));

/**
 * Probabilidade de quem ataca vencer um Duelo de Habilidades: parte da chance `base` (a do
 * Duelo entre iguais) e anda na curva logística conforme a diferença de Habilidade.
 */
export function probabilidadeDuelo(ataque: number, defesa: number, base = 0.5, forca: number = PARAMETROS.forcaHabilidade): number {
  return sigmoide(logit(base) + (forca * (ataque - defesa)) / PARAMETROS.escalaDuelo);
}

/** Resolve um Duelo: true se quem ataca vence. */
export function duelo(rng: Rng, ataque: number, defesa: number, base = 0.5, forca: number = PARAMETROS.forcaHabilidade): boolean {
  return rng.chance(probabilidadeDuelo(ataque, defesa, base, forca));
}
