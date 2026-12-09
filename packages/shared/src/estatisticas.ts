/**
 * Estatísticas da Partida (ADR-0158): chutes, chutes no gol e defesas de cada Time, contados
 * pelos lances que a Partida já guarda (a simulação não muda). Valem a partir da T4: no fim do
 * Reels, na página da Partida e na fala do Narrador quando o favorito não vence.
 */
export const PRIMEIRA_TEMPORADA_COM_ESTATISTICAS = 4;
export function temEstatisticasDaPartida(numeroDaTemporada: number): boolean {
  return numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_ESTATISTICAS;
}

type LadoDaPartida = 'mandante' | 'visitante';

/** O mínimo de um lance para a conta (o `Lance` da simulação serve). */
export interface LanceParaEstatisticas {
  ataque: LadoDaPartida;
  tipo: string;
  finalizador?: unknown;
}

export interface EstatisticasDoTime {
  /** Finalizações: gol, defesa, para fora ou bloqueada (o drible desarmado não conta). */
  chutes: number;
  /** Gol ou defesa do goleiro. */
  noGol: number;
  /** Defesas do goleiro deste Time (chutes no gol do rival que não entraram). */
  defesas: number;
}

const CHUTES = new Set(['GOL', 'DEFESA', 'FORA', 'BLOQUEIO']);

/** No tempo normal: a disputa de pênaltis fica de fora (ela não está nos lances). */
export function estatisticasDaPartida(lances: readonly LanceParaEstatisticas[]): Record<LadoDaPartida, EstatisticasDoTime> {
  const e = { mandante: { chutes: 0, noGol: 0, defesas: 0 }, visitante: { chutes: 0, noGol: 0, defesas: 0 } };
  for (const l of lances) {
    if (!l.finalizador || !CHUTES.has(l.tipo)) continue;
    const ataque = e[l.ataque];
    ataque.chutes++;
    if (l.tipo === 'GOL' || l.tipo === 'DEFESA') ataque.noGol++;
    if (l.tipo === 'DEFESA') e[l.ataque === 'mandante' ? 'visitante' : 'mandante'].defesas++;
  }
  return e;
}

/**
 * O favorito que não venceu no tempo normal (ADR-0158): o lado com mais chance de vitória que
 * empatou ou perdeu. null quando as chances empatam ou o favorito venceu.
 */
export function favoritoQueNaoVenceu(
  chance: { mandante: number; visitante: number } | null | undefined,
  gols: Record<LadoDaPartida, number>,
): LadoDaPartida | null {
  if (!chance || chance.mandante === chance.visitante) return null;
  const favorito: LadoDaPartida = chance.mandante > chance.visitante ? 'mandante' : 'visitante';
  const rival: LadoDaPartida = favorito === 'mandante' ? 'visitante' : 'mandante';
  return gols[favorito] > gols[rival] ? null : favorito;
}
