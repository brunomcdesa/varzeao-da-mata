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
/** Na finta (elástico e pedalada), quanto quem dribla abre para o lado, e quanto o marcador fica para o outro (unidades da régua). */
const ABRE = 0.75;
export const FICA = 0.95;
/** Quando a bola vai por um caminho e o Jogador por outro, quanto ele contorna o marcador, e quanto a bola abre no drible da vaca. */
const CONTORNA = 1.75;
const POR_FORA = 1.15;
/** Quanto antes de soltar a bola ele já começa a abrir (s de jogo). */
const ABRE_ANTES = 4;
/** A bola sai do pé e volta a ele, em volta do encontro (s de jogo): dá para ver, e ela vai reto. */
const VIAGEM: Record<TipoDeDrible, readonly [number, number]> = { CANETA: [10, 12], VACA: [10, 12], CHAPEU: [10, 12], ELASTICO: [0, 0], PEDALADA: [0, 0] };
/** Altura do chapéu: passa com folga por cima de quem pula. */
const ALTO = 1.05;
/** Tempo mínimo com a bola antes e depois do encontro para algum drible caber (s de jogo). */
export const CABE = { antes: 10, depois: 8 };
/** O mínimo de campo entre o toque e o marcador (unidades da régua), para a bola ter por onde ir. */
const EMBALO = 2.4;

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

/** A bola vai por um caminho e quem dribla por outro (e não no pé dele). */
export const soltaABola = (tipo: TipoDeDrible): boolean => VIAGEM[tipo][1] > 0;

/** O drible sem o lugar do marcador: dá para achar por onde a bola passa antes de plantá-lo ali. */
export type Encontro = Omit<Drible, 'plantado' | 'finge'>;

/** Quando a bola sai do pé e quando volta a ele. */
export const viagem = (d: Pick<Drible, 'tipo' | 't'>): readonly [number, number] => [d.t - VIAGEM[d.tipo][0], d.t + VIAGEM[d.tipo][1]];

/**
 * O `n`-ésimo drible da Partida: o próximo do rodízio que `cabe` ali, sem repetir o `anterior`. As fintas (elástico e
 * pedalada) sempre cabem.
 */
export function escolherDrible(n: number, seed: number, cabe: (tipo: TipoDeDrible) => boolean, anterior?: TipoDeDrible): TipoDeDrible {
  const de = n + (Math.abs(Math.round(seed)) % RODIZIO.length);
  for (let k = 0; k < RODIZIO.length; k++) {
    const tipo = RODIZIO[(de + k) % RODIZIO.length]!;
    if (tipo !== anterior && (!soltaABola(tipo) || cabe(tipo))) return tipo;
  }
  return 'PEDALADA';
}

/** Há tempo com a bola (`sobra`, antes e depois do encontro) e embalo (unidades da régua por s de jogo) para ela viajar? */
export function temTempo(tipo: TipoDeDrible, sobra: readonly [number, number], embalo: number): boolean {
  const [antes, depois] = VIAGEM[tipo];
  return sobra[0] >= antes + 1 && sobra[1] >= depois + 1 && embalo * antes >= EMBALO;
}

/** Quanto quem dribla sai do caminho dele em `t` (campo). Começa a abrir antes de soltar a bola, contorna e a reencontra na frente. */
export function desvioDoDono(d: Encontro, t: number): Ponto {
  const s = (t - d.t) / VIVO;
  if (!soltaABola(d.tipo)) return daRegua(d.lado, curva([[-0.75, 0], [-0.42, -0.2], [0.03, ABRE], [0.15, ABRE], [0.85, 0]], s));
  const [antes, depois] = VIAGEM[d.tipo];
  return daRegua(d.lado, curva([[-(antes + ABRE_ANTES) / VIVO, 0], [-0.06, CONTORNA], [0.12, CONTORNA], [(depois + ABRE_ANTES) / VIVO, 0]], s));
}

/** De quando até quando o marcador vai para o lugar do bote e fica plantado nele, em volta do encontro (s de jogo). */
export const PLANTA = { antes: 30, depois: 5 };

/** Na finta, o corpo do marcador cai para o lado errado (campo). */
export function desvioDoMarcador(d: Drible, t: number): Ponto {
  if (d.tipo !== 'ELASTICO' && d.tipo !== 'PEDALADA') return { x: 0, y: 0 };
  return daRegua(d.lado, curva([[-0.36, 0], [-0.08, -0.55], [0.2, -0.55], [0.8, 0]], (t - d.t) / VIVO));
}

/** A bola durante o drible; `noPe` diz onde ela estaria no pé de quem dribla. Null fora dele. */
export function bolaDoDrible(d: Encontro, t: number, noPe: (t: number) => Ponto): { pos: Ponto; altura: number } | null {
  if (d.tipo === 'PEDALADA') return null;
  if (d.tipo === 'ELASTICO') {
    const s = (t - d.t) / VIVO;
    if (s <= -0.5 || s >= 0.12) return null;
    // Empurra para fora com um lado do pé e puxa de volta com o outro.
    return { pos: soma(noPe(t), daRegua(d.lado, curva([[-0.5, 0], [-0.32, -0.8], [-0.12, 0.6], [0.12, 0]], s))), altura: 0 };
  }
  const [de, ate] = viagem(d);
  if (t <= de || t >= ate) return null;
  // Em linha reta, de um toque ao outro: o marcador é que está no meio dela (na vaca, ela abre por fora dele).
  const reta = mistura(noPe(de), noPe(ate), (t - de) / (ate - de));
  const u = t < d.t ? (t - d.t) / (d.t - de) : (t - d.t) / (ate - d.t);
  const pos = d.tipo === 'VACA' ? soma(reta, daRegua(d.lado, -POR_FORA * (1 - u * u))) : reta;
  return { pos, altura: d.tipo === 'CHAPEU' ? ALTO * (1 - u * u) : 0 };
}
