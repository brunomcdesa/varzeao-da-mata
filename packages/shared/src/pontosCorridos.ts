/**
 * Liga em pontos corridos (ADR-0187), da T5 em diante: cada Série joga turno e returno, sem
 * Semifinais nem Final, e o 1º da tabela é o campeão. Aqui ficam as regras puras: quando vale, o
 * desempate, os turnos e a ordem dos jogos da última Rodada.
 */
import { certezasNaTabela, type JogoEmAberto, type LinhaDaBriga } from './briga.js';
import type { Serie, TimeId } from './index.js';

export const PRIMEIRA_TEMPORADA_COM_PONTOS_CORRIDOS = 5;
export const temPontosCorridos = (numeroDaTemporada: number): boolean => numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_PONTOS_CORRIDOS;

/** Quantos sobem da B e caem da A (eram 2 e 2 até a T4). */
export const TIMES_QUE_TROCAM_NOS_PONTOS_CORRIDOS = 3;
/** O ganho de Habilidade por Partida da Liga: são o dobro de jogos, a Temporada rende o mesmo. */
export const GANHO_NA_LIGA_DE_PONTOS_CORRIDOS = 0.5;

export interface PlacarDaLiga {
  mandante: TimeId;
  visitante: TimeId;
  gm: number;
  gv: number;
}

/** Um número por Time tirado dos placares: ninguém sabe antes do último jogo, e o site e o worker chegam ao mesmo. */
function numeroDoSorteio(jogos: string, time: TimeId): number {
  let h = 2166136261;
  for (const c of `${time}#${jogos}#${time}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Ordem da tabela nos pontos corridos: pontos, vitórias, saldo, gols marcados, confronto direto
 * (pontos e depois saldo só nos jogos entre os empatados) e sorteio. `jogos`: os já jogados.
 */
export function ordenarPontosCorridos<T extends LinhaDaBriga>(linhas: readonly T[], jogos: readonly PlacarDaLiga[]): T[] {
  const comparar = (a: T, b: T) => b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo || b.golsPro - a.golsPro;
  const ordem = [...linhas].sort((a, b) => comparar(a, b) || a.time.localeCompare(b.time));
  const placares = jogos.map((j) => `${j.mandante}${j.gm}${j.visitante}${j.gv}`).sort().join('|');
  const pronta: T[] = [];
  for (let i = 0; i < ordem.length; ) {
    let fim = i + 1;
    while (fim < ordem.length && comparar(ordem[i]!, ordem[fim]!) === 0) fim++;
    const iguais = ordem.slice(i, fim);
    if (iguais.length > 1) {
      const times = new Set(iguais.map((l) => l.time));
      const direto = new Map(iguais.map((l) => [l.time, { pontos: 0, saldo: 0 }]));
      for (const j of jogos) {
        if (!times.has(j.mandante) || !times.has(j.visitante)) continue;
        const [m, v] = [direto.get(j.mandante)!, direto.get(j.visitante)!];
        m.saldo += j.gm - j.gv;
        v.saldo += j.gv - j.gm;
        m.pontos += j.gm > j.gv ? 3 : j.gm === j.gv ? 1 : 0;
        v.pontos += j.gv > j.gm ? 3 : j.gm === j.gv ? 1 : 0;
      }
      iguais.sort((a, b) => {
        const [x, y] = [direto.get(a.time)!, direto.get(b.time)!];
        // Antes do primeiro jogo não há o que sortear: fica a ordem alfabética.
        const ultimo = jogos.length ? numeroDoSorteio(placares, a.time) - numeroDoSorteio(placares, b.time) : 0;
        return y.pontos - x.pontos || y.saldo - x.saldo || ultimo || a.time.localeCompare(b.time);
      });
    }
    pronta.push(...iguais);
    i = fim;
  }
  return pronta;
}

/**
 * O campeão já certo com jogos por jogar, ou null. Só olha os pontos (conta segura para qualquer
 * número de jogos); nas últimas Rodadas, a conta exata da Briga vê também as vitórias.
 */
export function tituloGarantido(linhas: readonly LinhaDaBriga[], faltam: readonly JogoEmAberto[]): TimeId | null {
  if (!faltam.length || linhas.length < 2) return null;
  const restam = new Map<TimeId, number>(linhas.map((l) => [l.time, 0]));
  for (const j of faltam) for (const t of [j.mandante, j.visitante]) restam.set(t, (restam.get(t) ?? 0) + 1);
  const lider = [...linhas].sort((a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias)[0]!;
  if (linhas.every((l) => l.time === lider.time || l.pontos + 3 * restam.get(l.time)! < lider.pontos)) return lider.time;
  if (faltam.length > 10) return null;
  return [...certezasNaTabela(linhas, faltam, 1)].find(([, s]) => s === 'GARANTIDO')?.[0] ?? null;
}

/** O turno de uma Rodada da Liga: 1 na primeira metade, 2 na segunda. */
export const turnoDaRodada = (rodada: number, rodadasDaLiga: number): 1 | 2 => (rodada <= rodadasDaLiga / 2 ? 1 : 2);

/**
 * A ordem dos jogos da última Rodada, do primeiro ao último horário: quanto mais o jogo decide,
 * mais tarde ele é. O do líder fecha o dia (é o jogo do título ou a festa da taça); antes dele vêm
 * os de quem ainda briga pelo título, depois acesso (na B) ou queda (na A) e, no começo, os outros.
 * `tabela`: já na ordem, antes da última Rodada.
 */
export function ordemDaUltimaRodada<J extends JogoEmAberto>(tabela: readonly LinhaDaBriga[], jogos: readonly J[], serie: Serie): J[] {
  const lugar = new Map(tabela.map((l, i) => [l.time, i]));
  const disputa = (vagas: number) => {
    const s = certezasNaTabela(tabela, jogos, vagas);
    return new Set([...s].filter(([, x]) => x === 'DEPENDE').map(([t]) => t));
  };
  const titulo = disputa(1);
  const outra = disputa(serie === 'B' ? TIMES_QUE_TROCAM_NOS_PONTOS_CORRIDOS : tabela.length - TIMES_QUE_TROCAM_NOS_PONTOS_CORRIDOS);
  const n = tabela.length;
  const peso = (j: J) => {
    const times = [j.mandante, j.visitante];
    const melhor = Math.min(...times.map((t) => lugar.get(t) ?? n));
    if (melhor === 0) return 4 * n;
    const naBriga = times.filter((t) => titulo.has(t)).map((t) => lugar.get(t)!);
    if (naBriga.length) return 3 * n - Math.min(...naBriga);
    const naOutra = times.filter((t) => outra.has(t)).length;
    return naOutra ? n + naOutra * 2 - melhor / n : -melhor;
  };
  return [...jogos].sort((a, b) => peso(a) - peso(b));
}
