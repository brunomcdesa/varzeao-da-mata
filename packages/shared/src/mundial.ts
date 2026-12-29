/**
 * Mundial da Mata (ADR-0211): a cada 4 Temporadas, os campeões do ciclo num mata-mata próprio,
 * nos primeiros dias da Pré-temporada seguinte (antes da Supercopa). A 1ª edição junta os Títulos
 * da T1 à T4 e abre a T5; depois, T5–T8 abrindo a T9, e assim por diante.
 *
 * Os jogos têm `partida.copa_etapa = 'MUNDIAL'`; a fase sai do número da Rodada do Mata-mata:
 * 91 Final, 92 Semifinal, 93 Quartas, 94 Oitavas (90 + log2 das vagas da fase).
 */
import type { TimeId } from './index.js';

export const ETAPA_MUNDIAL = 'MUNDIAL' as const;
export const TEMPORADAS_POR_CICLO_DO_MUNDIAL = 4;
/** O primeiro Mundial abre esta Temporada (Títulos da T1 à T4). */
export const PRIMEIRA_TEMPORADA_COM_MUNDIAL = 5;

/** A Temporada `numero` abre com Mundial? (T5, T9, T13…) */
export function temMundial(numero: number): boolean {
  return numero >= PRIMEIRA_TEMPORADA_COM_MUNDIAL && (numero - 1) % TEMPORADAS_POR_CICLO_DO_MUNDIAL === 0;
}

/** A Temporada que o próximo Mundial abre, contando da `numero` (sem ela): T1–T4 → 5, T5–T8 → 9. */
export function proximaTemporadaComMundial(numero: number): number {
  let n = numero + 1;
  while (!temMundial(n)) n++;
  return n;
}

/** As Temporadas cujos Títulos contam para o Mundial que abre a Temporada `numero`. */
export function cicloDoMundial(numero: number): number[] {
  return Array.from({ length: TEMPORADAS_POR_CICLO_DO_MUNDIAL }, (_, i) => numero - TEMPORADAS_POR_CICLO_DO_MUNDIAL + i).filter((n) => n >= 1);
}

/** Qual edição do Mundial abre a Temporada `numero` (1ª na T5). */
export const edicaoDoMundial = (numero: number): number => (numero - 1) / TEMPORADAS_POR_CICLO_DO_MUNDIAL;

/** Os Títulos que dão vaga, do mais pesado ao mais leve. A Liga da T1 conta como Série A. */
export type TituloDoMundial = 'SUPERCOPA' | 'A' | 'COPA' | 'B';
export const PONTOS_DO_TITULO: Record<TituloDoMundial, number> = { SUPERCOPA: 4, A: 3, COPA: 3, B: 2 };
/** Ordem dos Títulos dentro de uma Temporada, para "o mais recente": Supercopa abre, a Copa vem na Pré-temporada, as Séries fecham. */
const ORDEM_NA_TEMPORADA: Record<TituloDoMundial, number> = { SUPERCOPA: 1, COPA: 2, A: 3, B: 3 };

export interface TituloConquistado {
  time: TimeId;
  tipo: TituloDoMundial;
  temporada: number;
}

export interface LinhaDoRanking {
  time: TimeId;
  pontos: number;
  titulos: number;
  /** Temporada e momento do Título mais recente (temporada × 10 + ordem na Temporada). */
  recente: number;
}

/** Gerador com semente (mulberry32), para o sorteio do desempate sair sempre igual. */
function sorteio(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Ranking dos campeões do ciclo: soma dos pontos dos Títulos; empate, mais Títulos, depois o Título
 * mais recente, depois sorteio (semente fixa). Cada Time aparece uma vez.
 */
export function rankingDoMundial(titulos: readonly TituloConquistado[], seed: number): LinhaDoRanking[] {
  const por = new Map<TimeId, LinhaDoRanking>();
  for (const t of titulos) {
    const l = por.get(t.time) ?? { time: t.time, pontos: 0, titulos: 0, recente: 0 };
    l.pontos += PONTOS_DO_TITULO[t.tipo];
    l.titulos += 1;
    l.recente = Math.max(l.recente, t.temporada * 10 + ORDEM_NA_TEMPORADA[t.tipo]);
    por.set(t.time, l);
  }
  const rng = sorteio(seed);
  const linhas = [...por.values()].sort((a, b) => a.time.localeCompare(b.time)).map((l) => ({ l, sorte: rng() }));
  return linhas.sort((a, b) => b.l.pontos - a.l.pontos || b.l.titulos - a.l.titulos || b.l.recente - a.l.recente || a.sorte - b.sorte).map((x) => x.l);
}

/** Mínimo de Times no Mundial; faltando campeões, entram os vices dos Títulos do ciclo. */
export const MINIMO_DO_MUNDIAL = 4;

/**
 * Quem joga, em ordem de cabeça de chave: os campeões pelo ranking; com menos de 4, os vices dos
 * Títulos do ciclo (na ordem do ranking deles, com os mesmos pesos) até fechar 4.
 */
export function timesDoMundial(titulos: readonly TituloConquistado[], vices: readonly TituloConquistado[], seed: number): TimeId[] {
  const campeoes = rankingDoMundial(titulos, seed).map((l) => l.time);
  if (campeoes.length >= MINIMO_DO_MUNDIAL) return campeoes;
  const extras = rankingDoMundial(
    vices.filter((v) => !campeoes.includes(v.time)),
    seed + 1,
  ).map((l) => l.time);
  return [...campeoes, ...extras].slice(0, MINIMO_DO_MUNDIAL);
}

/** Vagas da chave: a potência de 2 que cabe todos (mínimo 4). */
export function vagasDaChave(times: number): number {
  let v = MINIMO_DO_MUNDIAL;
  while (v < times) v *= 2;
  return v;
}

/** Ordem das cabeças de chave na chave (1-based): 1 e 2 só se cruzam na Final. Para 8: 1,8,4,5,2,7,3,6. */
export function ordemDaChave(vagas: number): number[] {
  let ordem = [1, 2];
  while (ordem.length < vagas) {
    const n = ordem.length * 2 + 1;
    ordem = ordem.flatMap((s) => [s, n - s]);
  }
  return ordem;
}

/**
 * A chave da 1ª fase, na ordem: cada par é um jogo; `null` é folga (o Time passa direto). Os
 * primeiros do ranking pegam as folgas; nos jogos, o melhor enfrenta o pior.
 */
export function chaveDoMundial(times: readonly TimeId[]): (readonly [TimeId, TimeId | null])[] {
  const vagas = vagasDaChave(times.length);
  const ordem = ordemDaChave(vagas);
  const pares: (readonly [TimeId, TimeId | null])[] = [];
  for (let i = 0; i < ordem.length; i += 2) {
    const [a, b] = [ordem[i]!, ordem[i + 1]!].sort((x, y) => x - y) as [number, number];
    pares.push([times[a - 1]!, times[b - 1] ?? null]);
  }
  return pares;
}

/** Rodada do Mata-mata de uma fase do Mundial pelas vagas dela: 2 → 91 (Final), 4 → 92, 8 → 93, 16 → 94. */
export const rodadaDoMundial = (vagasDaFase: number): number => 90 + Math.round(Math.log2(vagasDaFase));
export const ehRodadaDoMundial = (numero: number): boolean => numero >= 91 && numero <= 95;
export const RODADA_DA_FINAL_DO_MUNDIAL = 91;
/** Vagas da fase pela Rodada. */
export const vagasDaRodadaDoMundial = (numero: number): number => 2 ** (numero - 90);
/** Nome da fase pela Rodada: "Final", "Semifinal", "Quartas", "Oitavas". */
export function nomeDaFaseDoMundial(numero: number): string {
  const v = vagasDaRodadaDoMundial(numero);
  return v === 2 ? 'Final' : v === 4 ? 'Semifinal' : v === 8 ? 'Quartas' : v === 16 ? 'Oitavas' : `Fase de ${v}`;
}
/** Quantos dias o Mundial ocupa (uma fase por dia). */
export const diasDoMundial = (times: number): number => Math.round(Math.log2(vagasDaChave(times)));
/** Horários de uma fase: a Final às 18h; nas outras, um jogo por hora, terminando às 18h. */
export function horariosDaFaseDoMundial(jogos: number): number[] {
  return Array.from({ length: jogos }, (_, k) => 18 - (jogos - 1) + k);
}

/** Prêmios individuais do Mundial (ADR-0211), no lugar do Craque. */
export type PremioDoMundial = 'CHUTEIRA' | 'GARCOM' | 'MURALHA' | 'LUVA';
export const NOME_DO_PREMIO_DO_MUNDIAL: Record<PremioDoMundial, string> = { CHUTEIRA: 'Chuteira de Ouro', GARCOM: 'Garçom de Ouro', MURALHA: 'Muralha de Ouro', LUVA: 'Luva de Ouro' };
/** A Luva só vale para goleiro com pelo menos isso de jogos (se ninguém tiver, vale quem jogou mais). */
export const MIN_JOGOS_DA_LUVA = 2;

/** Os números de um Jogador no Mundial (só jogos do Mundial). */
export interface NumerosNoMundial {
  jogadorId: string;
  time: TimeId;
  jogos: number;
  notaMedia: number;
  gols: number;
  assistencias: number;
  /** Desarmes + bloqueios, como no Destaque. */
  desarmes: number;
  /** Só os jogos em que foi o goleiro. */
  jogosNoGol: number;
  golsSofridos: number;
  defesas: number;
}

/**
 * Os vencedores de cada prêmio (vários, se empatarem em tudo). Desempate: menos jogos, depois a
 * maior Nota média. Luva: menos gols sofridos por jogo no gol (mínimo 2 jogos; se ninguém tiver,
 * vale quem jogou mais), depois mais defesas, depois os mesmos desempates. Prêmio com zero (nenhum
 * gol, nenhuma assistência…) não sai.
 */
export function premiosDoMundial(numeros: readonly NumerosNoMundial[]): Record<PremioDoMundial, NumerosNoMundial[]> {
  const desempate = (a: NumerosNoMundial, b: NumerosNoMundial) => a.jogos - b.jogos || b.notaMedia - a.notaMedia;
  const melhores = (xs: NumerosNoMundial[], cmp: (a: NumerosNoMundial, b: NumerosNoMundial) => number) => {
    const ordem = [...xs].sort(cmp);
    return ordem.length ? ordem.filter((x) => cmp(x, ordem[0]!) === 0) : [];
  };
  const pelo = (k: 'gols' | 'assistencias' | 'desarmes') =>
    melhores(
      numeros.filter((n) => n[k] > 0),
      (a, b) => b[k] - a[k] || desempate(a, b),
    );
  const goleiros = numeros.filter((n) => n.jogosNoGol > 0);
  const maxJogos = Math.max(0, ...goleiros.map((g) => g.jogosNoGol));
  const minimo = Math.min(MIN_JOGOS_DA_LUVA, maxJogos);
  const porJogo = (g: NumerosNoMundial) => g.golsSofridos / g.jogosNoGol;
  const luva = melhores(
    goleiros.filter((g) => g.jogosNoGol >= minimo),
    (a, b) => porJogo(a) - porJogo(b) || b.defesas - a.defesas || desempate(a, b),
  );
  return { CHUTEIRA: pelo('gols'), GARCOM: pelo('assistencias'), MURALHA: pelo('desarmes'), LUVA: luva };
}
