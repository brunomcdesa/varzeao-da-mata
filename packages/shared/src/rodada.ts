import { ehRodadaDoMundial, nomeDaFaseDoMundial, RODADA_DA_FINAL_DO_MUNDIAL } from './mundial.js';
import { NOME_DA_ETAPA_DA_COPA, RODADA_DA_COPA, ehRodadaDaCopa, ehRodadaDaFinalDaCopa, ehRodadaDaSupercopa, nomeDaRodadaDaCopa, type DestinoNaCopa, type EtapaDaCopa } from './copa.js';

/**
 * A Temporada tem uma Rodada por dia: a Fase de Liga, depois as Semifinais e a Final, cada uma
 * no dia seguinte. A Fase de Liga dura o turno único da maior Série (ADR-0058):
 * - T1, só a Série A com 8 Times: 7 Rodadas, Semifinais na 8 e Final na 9;
 * - T2, a A com 16 Times em dois Grupos de 8 (ADR-0064): 7 Rodadas, Semifinais na 8 e Final na 9;
 * - da T3 em diante, A e B com 8 em turno único: também 7, 8 e 9.
 */
export interface EstruturaDaTemporada {
  rodadasDaLiga: number;
  rodadaDasSemifinais: number;
  rodadaDaFinal: number;
}

export function estruturaDaLiga(rodadasDaLiga: number): EstruturaDaTemporada {
  return { rodadasDaLiga, rodadaDasSemifinais: rodadasDaLiga + 1, rodadaDaFinal: rodadasDaLiga + 2 };
}

/** A Rodada da Final em SQL, a partir da última Rodada da Fase de Liga (`ultima`, expressão SQL). */
export function sqlRodadaDaFinal(ultima: string): string {
  return `(${ultima} + 2)`;
}

/**
 * As durações de Fase de Liga que existem: 7 (turno único entre 8 Times: a T1, os Grupos da T2 e
 * as Séries de 8 da T3 em diante), 9 (Séries de 10 depois da Expansão, ADR-0093) e 15 (a A de 16 em turno único, ADR-0058; não é mais usada).
 */
export const RODADAS_DA_LIGA_POSSIVEIS = [7, 9, 15] as const;

export type Etapa = 'LIGA' | 'SEMIFINAL' | 'FINAL' | 'COPA' | 'SUPERCOPA' | 'MUNDIAL';

/**
 * A etapa de uma Rodada pelo número: a Final é sempre 2 dias depois da última Rodada da Liga. As
 * Rodadas da Copa (101 a 107, ADR-0088) são do Mata-mata, mas não do das Séries.
 */
export function etapaDa(fase: 'LIGA' | 'MATA_MATA', numero: number): Etapa {
  if (fase === 'LIGA') return 'LIGA';
  if (ehRodadaDaCopa(numero)) return 'COPA';
  if (ehRodadaDaSupercopa(numero)) return 'SUPERCOPA';
  // Mundial da Mata (ADR-0209): Rodadas 91 a 94 do Mata-mata.
  if (ehRodadaDoMundial(numero)) return 'MUNDIAL';
  return RODADAS_DA_LIGA_POSSIVEIS.some((l) => numero === estruturaDaLiga(l).rodadaDaFinal) ? 'FINAL' : 'SEMIFINAL';
}

/** "Rodada 3", "Semifinais", "Final", "Copa: Oitavas de Clássico" (o dia inteiro). */
export function nomeDaRodada(fase: 'LIGA' | 'MATA_MATA', numero: number, copaDeVinte = false): string {
  const e = etapaDa(fase, numero);
  if (e === 'COPA') return nomeDaRodadaDaCopa(numero, copaDeVinte);
  if (e === 'SUPERCOPA') return 'Supercopa';
  if (e === 'MUNDIAL') return `Mundial · ${nomeDaFaseDoMundial(numero)}`;
  return e === 'LIGA' ? `Rodada ${numero}` : e === 'SEMIFINAL' ? 'Semifinais' : 'Final';
}

/** "Rodada 3", "Semifinal", "Final", "Copa · Quartas de final" (uma Partida; a da Copa diz a etapa). */
export function nomeDaEtapa(fase: 'LIGA' | 'MATA_MATA', numero: number, copa?: EtapaDaCopa | 'SUPERCOPA' | 'MUNDIAL' | null): string {
  const e = etapaDa(fase, numero);
  if (e === 'SUPERCOPA' || copa === 'SUPERCOPA') return 'Supercopa';
  if (e === 'MUNDIAL' || copa === 'MUNDIAL') return `Mundial · ${nomeDaFaseDoMundial(numero)}`;
  if (e === 'COPA') return copa ? `Copa · ${NOME_DA_ETAPA_DA_COPA[copa]}` : nomeDaRodadaDaCopa(numero);
  return e === 'LIGA' ? `Rodada ${numero}` : e === 'SEMIFINAL' ? 'Semifinal' : 'Final';
}

/**
 * O que o Narrador e as cartelas sabem de uma Partida do Mata-mata (ADR-0048): a etapa, a
 * Temporada e a Série (null quando a Temporada só tem a Série A).
 */
export interface MataMataDaPartida {
  etapa: 'SEMIFINAL' | 'FINAL';
  temporada: number;
  serie: 'A' | 'B' | null;
  /** Copa (ADR-0088): a etapa dela; a `etapa` acima é FINAL só na Final da Copa. Sem Série. */
  copa?: EtapaDaCopa;
  /** Copa de 20 (ADR-0182): para onde cada Time vai se vencer, na Fase do Clássico e na Repescagem. */
  destino?: { mandante: DestinoNaCopa; visitante: DestinoNaCopa };
  /** Supercopa (ADR-0118): jogo único que vale taça (`etapa` FINAL), sem Série. */
  supercopa?: true;
  /** Mundial da Mata (ADR-0209): o nome da fase ("Quartas", "Semifinal", "Final"); `etapa` é FINAL só na Final. */
  mundial?: string;
}

/** Para onde vai quem venceu pelo lado `lado` (ADR-0182); null fora da Copa de 20. */
export const destinoDoVencedor = (m: MataMataDaPartida, lado: 'mandante' | 'visitante' | null | undefined): DestinoNaCopa | null => (lado ? m.destino?.[lado] ?? null : null);

/** null na Fase de Liga. Na Copa, precisa da etapa da Partida. */
export function mataMataDaPartida(o: { fase: 'LIGA' | 'MATA_MATA'; rodada: number; temporada: number; serie: 'A' | 'B'; comSeries: boolean; copa?: EtapaDaCopa | 'SUPERCOPA' | 'MUNDIAL' | null }): MataMataDaPartida | null {
  const etapa = etapaDa(o.fase, o.rodada);
  if (etapa === 'LIGA') return null;
  if (etapa === 'SUPERCOPA' || o.copa === 'SUPERCOPA') return { etapa: 'FINAL', temporada: o.temporada, serie: null, supercopa: true };
  if (etapa === 'MUNDIAL') return { etapa: o.rodada === RODADA_DA_FINAL_DO_MUNDIAL ? 'FINAL' : 'SEMIFINAL', temporada: o.temporada, serie: null, mundial: nomeDaFaseDoMundial(o.rodada) };
  if (etapa === 'COPA') {
    const copa = (o.copa as EtapaDaCopa | null | undefined) ?? (ehRodadaDaFinalDaCopa(o.rodada) ? 'FINAL' : o.rodada === RODADA_DA_COPA.OITAVAS ? 'OITAVAS' : 'QUARTAS');
    return { etapa: copa === 'FINAL' ? 'FINAL' : 'SEMIFINAL', temporada: o.temporada, serie: null, copa };
  }
  return { etapa, temporada: o.temporada, serie: o.comSeries ? o.serie : null };
}

/** Partida longa (ADR-0161): a partir da T4 o Ao Vivo dura 8 min (10 no Mata-mata e na Copa). */
export const PRIMEIRA_TEMPORADA_COM_PARTIDA_LONGA = 4;
export const temPartidaLonga = (temporada?: number | null): boolean => (temporada ?? 0) >= PRIMEIRA_TEMPORADA_COM_PARTIDA_LONGA;

/**
 * Intervalo e Prorrogação (ADR-0210): a partir da T6 o jogo para 30 s no Intervalo e o Mata-mata
 * empatado tem 2 × 15 minutos antes dos pênaltis.
 */
export const PRIMEIRA_TEMPORADA_COM_INTERVALO = 6;
export const temIntervalo = (temporada?: number | null): boolean => (temporada ?? 0) >= PRIMEIRA_TEMPORADA_COM_INTERVALO;

/**
 * Quanto dura o Ao Vivo no site. Até a T3: 90 minutos de jogo a 20× (4 min 30 s) mais o fim da
 * narração, 5 min; no Mata-mata 7, com a janela da disputa de pênaltis mesmo quando não há (assim
 * a duração não entrega que o jogo empatou). Partida longa (T4+, ADR-0161): os 90 minutos
 * ocupam 7 min 30 s (a Timeline fica mais longa e a velocidade continua 20×), 8 min; no
 * Mata-mata 10. Com Intervalo (T6+, ADR-0210), 8 min 30 s; no Mata-mata 13,
 * com lugar para a Prorrogação e os pênaltis. Sem a Temporada, vale a regra antiga.
 */
export function duracaoAoVivoMs(fase: 'LIGA' | 'MATA_MATA', temporada?: number | null): number {
  if (temIntervalo(temporada)) return (fase === 'MATA_MATA' ? 13 : 8.5) * 60_000;
  const longa = temPartidaLonga(temporada);
  return (fase === 'MATA_MATA' ? (longa ? 10 : 7) : longa ? 8 : 5) * 60_000;
}


/** Duração do Ao Vivo de uma Partida do site (com o campo `longa`, ADR-0161). */
export const duracaoAoVivoDaPartidaMs = (p: { fase: 'LIGA' | 'MATA_MATA'; longa?: boolean; intervalo?: boolean }): number =>
  duracaoAoVivoMs(p.fase, p.intervalo ? PRIMEIRA_TEMPORADA_COM_INTERVALO : p.longa ? PRIMEIRA_TEMPORADA_COM_PARTIDA_LONGA : undefined);
