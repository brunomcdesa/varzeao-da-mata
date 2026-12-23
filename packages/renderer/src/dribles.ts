/**
 * Dribles desenhados (ADR-0219): quando a simulação diz que alguém passou pelo marcador, a Timeline escolhe um drible
 * de várzea e põe os dois e a bola no lugar certo. É só desenho: quem passa e quem fica já veio decidido.
 */
import type { SlotRef } from '@liga/sim';
import type { Ponto } from './jogada.js';

export type TipoDeDrible = 'CANETA' | 'ELASTICO' | 'CHAPEU' | 'VACA' | 'PEDALADA';

export interface Drible {
  tipo: TipoDeDrible;
  /** Quando quem dribla passa ao lado do marcador (s de jogo). */
  t: number;
  dono: SlotRef;
  marcador: SlotRef;
  /** O lado para onde quem dribla sai (tamanho 1, na régua da `medida`). */
  lado: Ponto;
  /** Para que lado do corpo ele finge (1 ou -1, como nos gestos da Visão 3D). */
  finge: number;
  /** Onde o marcador fica plantado (campo). */
  plantado: Ponto;
}

/** O campo em unidades iguais nos dois eixos (as mesmas da Visão 3D: 35,1 × 60). */
export const REGUA: Ponto = { x: 35.1, y: 60 };
/** 1 s de Ao Vivo em s de jogo. */
const VIVO = 20;
/** Quanto quem dribla abre para o lado, e quanto o marcador fica para o outro (unidades da régua). */
export const ABRE = 0.75;
export const FICA = 0.95;
/** A bola sai do pé e volta a ele, em volta do encontro (s de jogo). */
export const SOLTA = 6;
export const PEGA = 7;
/** Tempo mínimo com a bola antes e depois do encontro para o drible caber (s de jogo). */
export const CABE = { antes: 10, depois: 8 };

const suave = (u: number): number => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };
const mistura = (a: Ponto, b: Ponto, f: number): Ponto => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
const daRegua = (p: Ponto, k: number): Ponto => ({ x: (p.x * k) / REGUA.x, y: (p.y * k) / REGUA.y });
const soma = (a: Ponto, b: Ponto): Ponto => ({ x: a.x + b.x, y: a.y + b.y });

/** Um valor que passa pelos pontos [tempo de Ao Vivo, valor], sem quina. */
function curva(pontos: readonly (readonly [number, number])[], s: number): number {
  if (s <= pontos[0]![0]) return pontos[0]![1];
  for (let k = 1; k < pontos.length; k++) {
    const [[a, va], [b, vb]] = [pontos[k - 1]!, pontos[k]!];
    if (s <= b) return va + (vb - va) * suave((s - a) / (b - a));
  }
  return pontos.at(-1)![1];
}

/** A ordem em que eles aparecem numa Partida (o chapéu é o mais raro); cada Partida começa num ponto diferente. */
const RODIZIO: readonly TipoDeDrible[] = ['CANETA', 'ELASTICO', 'VACA', 'PEDALADA', 'CANETA', 'CHAPEU', 'ELASTICO', 'PEDALADA', 'VACA'];

/** O `n`-ésimo drible da Partida: sempre o mesmo, sem repetir o anterior. */
export const escolherDrible = (n: number, seed: number): TipoDeDrible => RODIZIO[(n + (Math.abs(Math.round(seed)) % RODIZIO.length)) % RODIZIO.length]!;

/** Quanto quem dribla sai do caminho dele em `t` (campo). */
export function desvioDoDono(d: Drible, t: number): Ponto {
  const s = (t - d.t) / VIVO;
  const finge = d.tipo === 'ELASTICO' || d.tipo === 'PEDALADA';
  return daRegua(d.lado, curva(finge ? [[-0.75, 0], [-0.42, -0.2], [0.03, ABRE], [0.15, ABRE], [0.85, 0]] : [[-0.6, 0], [0, ABRE], [0.12, ABRE], [0.8, 0]], s));
}

/** De quando até quando o marcador vai para o lugar do bote e fica plantado nele, em volta do encontro (s de jogo). */
export const PLANTA = { antes: 30, depois: 5 };

/** Na finta, o corpo do marcador cai para o lado errado (campo). */
export function desvioDoMarcador(d: Drible, t: number): Ponto {
  if (d.tipo !== 'ELASTICO' && d.tipo !== 'PEDALADA') return { x: 0, y: 0 };
  return daRegua(d.lado, curva([[-0.36, 0], [-0.08, -0.55], [0.2, -0.55], [0.8, 0]], (t - d.t) / VIVO));
}

/** A bola durante o drible; `noPe` diz onde ela estaria no pé de quem dribla. Null fora dele. */
export function bolaDoDrible(d: Drible, t: number, noPe: (t: number) => Ponto): { pos: Ponto; altura: number } | null {
  if (d.tipo === 'PEDALADA') return null;
  if (d.tipo === 'ELASTICO') {
    const s = (t - d.t) / VIVO;
    if (s <= -0.5 || s >= 0.12) return null;
    // Empurra para fora com um lado do pé e puxa de volta com o outro.
    return { pos: soma(noPe(t), daRegua(d.lado, curva([[-0.5, 0], [-0.32, -0.8], [-0.12, 0.6], [0.12, 0]], s))), altura: 0 };
  }
  const [de, ate] = [d.t - SOLTA, d.t + PEGA];
  if (t <= de || t >= ate) return null;
  // Caneta e chapéu passam pelo marcador; no drible da vaca, a bola vai por um lado e o Jogador pelo outro.
  const meio = d.tipo === 'VACA' ? soma(d.plantado, daRegua(d.lado, -1.15)) : d.plantado;
  const pos = t < d.t ? mistura(noPe(de), meio, (t - de) / SOLTA) : mistura(meio, noPe(ate), (t - d.t) / PEGA);
  const u = (t - de) / (SOLTA + PEGA);
  return { pos, altura: d.tipo === 'CHAPEU' ? 0.6 * 4 * u * (1 - u) : 0 };
}
