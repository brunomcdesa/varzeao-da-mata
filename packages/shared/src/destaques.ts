/**
 * Seleção da Rodada e da Temporada (ADR-0041): o Jogador de maior Nota em cada Posição, na
 * Rodada (por Série) e na Temporada (maior Nota média). Cada um é um Destaque da Seleção. Premia goleiros e zagueiros tanto quanto quem faz
 * gol, porque a Nota já é medida contra a expectativa da Posição e do OVR (ADR-0004).
 * Não mexe na Escalação nem na simulação: é reconhecimento (Resumo e Carreira).
 */
import type { Posicao, Serie } from './index.js';
import type { PosicaoT4 } from './onze.js';

/** Nome de cada Destaque. Não repete nomes de Especialização (ADR-0023). */
export const DESTAQUE_DA_POSICAO: Readonly<Record<PosicaoT4, string>> = {
  GOL: 'Muralha',
  ZAG: 'Carrapato',
  LAT: 'Motorzinho',
  VOL: 'Cão de Guarda',
  MEI: 'Garçom',
  PON: 'Liso',
  ATA: 'Matador',
};

/** Ordem em que os Destaques aparecem (de trás para a frente, como a Escalação). */
export const ORDEM_DOS_DESTAQUES: readonly Posicao[] = ['GOL', 'ZAG', 'MEI', 'ATA'];
/** Na T4, com 11 em campo, a Seleção tem as 7 Posições (ADR-0148). */
export const ORDEM_DOS_DESTAQUES_T4: readonly PosicaoT4[] = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'];

/** Mínimo de jogos na Posição para concorrer ao Destaque da Temporada: 3 até a T4, 10 da T5 em diante (ADR-0236). */
export const minJogosDoDestaqueDaTemporada = (temporada: number): number => (temporada >= 5 ? 10 : 3);

/** O que interessa de um desempenho para escolher o Destaque. */
export interface DesempenhoParaDestaque {
  /** null = Jogador da Base, que não concorre. */
  jogadorId: string | null;
  posicao: PosicaoT4;
  nota: number;
  gols: number;
  assistencias: number;
  desarmes: number;
  bloqueios?: number;
  defesas: number;
  golsSofridos: number;
  serie?: Serie;
}

/** O número que a cartela mostra embaixo do nome, por Posição. */
export interface NumeroDoDestaque {
  valor: number;
  legenda: string;
}

/** Destaque escolhido. Na Temporada, `nota` é a Nota média e `jogos` conta os jogos na Posição. */
export interface Destaque {
  posicao: PosicaoT4;
  jogadorId: string;
  nota: number;
  jogos: number;
  numero: NumeroDoDestaque;
  serie?: Serie;
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

/** Número-chave da Posição: defesas, desarmes + bloqueios, assistências, gols. Na T4: lateral e
 * volante pelos desarmes, ponta pelas participações em gol (gols + assistências). */
export function numeroDoDestaque(posicao: PosicaoT4, s: { gols: number; assistencias: number; desarmes: number; bloqueios?: number; defesas: number }): NumeroDoDestaque {
  switch (posicao) {
    case 'GOL':
      return { valor: s.defesas, legenda: plural(s.defesas, 'defesa', 'defesas') };
    case 'ZAG': {
      const v = s.desarmes + (s.bloqueios ?? 0);
      return { valor: v, legenda: plural(v, 'desarme', 'desarmes') };
    }
    case 'LAT':
    case 'VOL':
      return { valor: s.desarmes, legenda: plural(s.desarmes, 'desarme', 'desarmes') };
    case 'PON': {
      const v = s.gols + s.assistencias;
      return { valor: v, legenda: plural(v, 'participação em gol', 'participações em gol') };
    }
    case 'MEI':
      return { valor: s.assistencias, legenda: plural(s.assistencias, 'assistência', 'assistências') };
    case 'ATA':
      return { valor: s.gols, legenda: plural(s.gols, 'gol', 'gols') };
  }
}

interface Acumulado {
  jogadorId: string;
  posicao: PosicaoT4;
  serie?: Serie;
  notas: number;
  jogos: number;
  gols: number;
  assistencias: number;
  desarmes: number;
  bloqueios: number;
  defesas: number;
  golsSofridos: number;
}

function acumular(desempenhos: readonly DesempenhoParaDestaque[]): Acumulado[] {
  const porChave = new Map<string, Acumulado>();
  for (const d of desempenhos) {
    if (!d.jogadorId) continue;
    // A mesma pessoa pode ter jogado em Posições diferentes: cada Posição conta à parte.
    const chave = `${d.serie ?? 'A'}|${d.posicao}|${d.jogadorId}`;
    const a = porChave.get(chave) ?? { jogadorId: d.jogadorId, posicao: d.posicao, ...(d.serie ? { serie: d.serie } : {}), notas: 0, jogos: 0, gols: 0, assistencias: 0, desarmes: 0, bloqueios: 0, defesas: 0, golsSofridos: 0 };
    a.notas += d.nota;
    a.jogos++;
    a.gols += d.gols;
    a.assistencias += d.assistencias;
    a.desarmes += d.desarmes;
    a.bloqueios += d.bloqueios ?? 0;
    a.defesas += d.defesas;
    a.golsSofridos += d.golsSofridos;
    porChave.set(chave, a);
  }
  return [...porChave.values()];
}

/**
 * Desempate: maior Nota (média), depois o maior número-chave, depois menos gols sofridos por
 * jogo, depois o id mais antigo (quem se inscreveu antes).
 */
function melhorPrimeiro(a: Acumulado, b: Acumulado): number {
  const media = (x: Acumulado) => x.notas / x.jogos;
  return (
    media(b) - media(a) ||
    numeroDoDestaque(b.posicao, b).valor - numeroDoDestaque(a.posicao, a).valor ||
    a.golsSofridos / a.jogos - b.golsSofridos / b.jogos ||
    Number(a.jogadorId) - Number(b.jogadorId)
  );
}

/**
 * `comReserva` (ADR-0236): se ninguém da Posição chegou ao mínimo, concorre quem mais jogou nela,
 * para a vaga não ficar vazia.
 */
function escolher(desempenhos: readonly DesempenhoParaDestaque[], minJogos: number, comReserva = false): Destaque[] {
  const todos = acumular(desempenhos);
  const series = [...new Set(todos.map((a) => a.serie))];
  const destaques: Destaque[] = [];
  for (const serie of series) {
    // As 7 Posições: até a T3 não há desempenho de lateral, volante nem ponta, e nada muda.
    for (const posicao of ORDEM_DOS_DESTAQUES_T4) {
      const daPosicao = todos.filter((a) => a.serie === serie && a.posicao === posicao);
      const minimo = comReserva ? Math.min(minJogos, Math.max(0, ...daPosicao.map((a) => a.jogos))) : minJogos;
      const [melhor] = daPosicao.filter((a) => a.jogos >= minimo).sort(melhorPrimeiro);
      if (!melhor) continue;
      destaques.push({
        posicao,
        jogadorId: melhor.jogadorId,
        nota: Math.round((melhor.notas / melhor.jogos) * 100) / 100,
        jogos: melhor.jogos,
        numero: numeroDoDestaque(posicao, melhor),
        ...(serie ? { serie } : {}),
      });
    }
  }
  return destaques;
}

/** Destaques da Rodada: maior Nota de cada Posição, por Série. */
export function destaquesDaRodada(desempenhos: readonly DesempenhoParaDestaque[]): Destaque[] {
  return escolher(desempenhos, 1);
}

/** Destaques da Temporada: maior Nota média de cada Posição, com o mínimo de jogos. */
export function destaquesDaTemporada(desempenhos: readonly DesempenhoParaDestaque[], temporada: number): Destaque[] {
  return escolher(desempenhos, minJogosDoDestaqueDaTemporada(temporada), temporada >= 5);
}
