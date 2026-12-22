/**
 * Substituição no intervalo (ADR-0061), do lado do desenho. Os lances apontam o lugar em campo;
 * quem ocupa o lugar muda no intervalo. Os nomes (`nomes`, `apelidos`) vêm com os titulares e,
 * depois deles, o Banco: o "ocupante" é o índice nessa lista.
 */
import type { Escalacao } from '@liga/shared';
import type { Desempenho, Lado, ResultadoPartida } from '@liga/sim';

/** Quanto dura a troca na tela (s de jogo): ~3 s no Ao Vivo. */
export const DURACAO_TROCA = 60;

export interface Troca {
  lado: Lado;
  lugar: number;
  /** Índice do reserva na lista titulares + Banco. */
  ocupante: number;
  /** Índice de quem saiu (o titular do lugar). */
  saiu: number;
  /** Primeiro lance (índice em `lances`) com o reserva em campo. */
  antesDoLance: number;
  /** Instante de jogo em que a troca começa na tela (a placa sobe). */
  t: number;
  foraDePosicao: boolean;
}

/** As trocas da Partida, com o instante na tela: terminam quando começa a jogada do primeiro lance do 2º tempo. */
export function trocasDaPartida(
  r: Pick<ResultadoPartida, 'substituicoes'>,
  escalacoes: Record<Lado, Escalacao>,
  janelas: readonly { inicio: number; fim: number }[],
  /** Em que instante da Timeline a troca de um minuto aparece (na T6, a do Intervalo é no fim da parada). */
  instante: (minuto: number) => number = (minuto) => minuto * 60,
): Troca[] {
  return (r.substituicoes ?? []).map((x) => {
    const proxima = janelas[x.antesDoLance];
    const anterior = janelas[x.antesDoLance - 1];
    // No intervalo: a partir dos 45', ou logo depois do último lance do 1º tempo, se ele passou.
    // T4 (ADR-0160): as janelas dos 60' e 75' seguem o minuto da troca.
    const marco = instante((x as { minuto?: number }).minuto ?? 45);
    const fim = proxima?.inicio ?? marco;
    const t = Math.max(anterior?.fim ?? 0, Math.min(marco, fim - DURACAO_TROCA));
    return {
      lado: x.lado,
      lugar: x.lugar,
      ocupante: escalacoes[x.lado].jogadores.length + x.banco,
      saiu: x.lugar,
      antesDoLance: x.antesDoLance,
      t,
      foraDePosicao: !!x.foraDePosicao,
    };
  });
}

/** Quem ocupava o lugar no lance `indiceLance` (índice em titulares + Banco). */
export function ocupanteNoLance(r: Pick<ResultadoPartida, 'substituicoes'>, titulares: number, lado: Lado, lugar: number, indiceLance: number): number {
  // A última troca do lugar até o lance (na T4 o mesmo lugar pode trocar mais de uma vez).
  const x = r.substituicoes?.filter((s) => s.lado === lado && s.lugar === lugar && indiceLance >= s.antesDoLance).sort((a, b) => a.antesDoLance - b.antesDoLance).at(-1);
  return x ? titulares + x.banco : lugar;
}

/** O índice (titulares + Banco) de um desempenho: o reserva que ENTROU não é o titular do lugar. */
export function ocupanteDoDesempenho(r: Pick<ResultadoPartida, 'substituicoes'>, titulares: number, d: Pick<Desempenho, 'slot' | 'substituicao'>): number {
  if (d.substituicao !== 'ENTROU') return d.slot.indice;
  const x = r.substituicoes?.find((s) => s.lado === d.slot.lado && s.lugar === d.slot.indice);
  return x ? titulares + x.banco : d.slot.indice;
}

/**
 * Quantos começam a Partida de cada lado: 7 até a T3, 11 a partir da T4 (ADR-0148). Sai dos
 * desempenhos, que têm todos os lugares em campo, então vale para qualquer Partida já jogada.
 */
export function titularesDoResultado(r: Pick<ResultadoPartida, 'desempenhos'>, lado: Lado): number {
  return r.desempenhos.reduce((n, d) => (d.slot.lado === lado ? Math.max(n, d.slot.indice + 1) : n), 0);
}
