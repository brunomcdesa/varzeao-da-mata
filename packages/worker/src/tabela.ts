/**
 * Classificação da Fase de Liga: 3 pontos por vitória, 1 por empate. Desempate por
 * vitórias, saldo de gols, gols marcados e, por fim, sigla (para a ordem ser estável). Nos pontos
 * corridos (T5 em diante, ADR-0187), o fim é confronto direto e sorteio.
 */
import { ordenarPontosCorridos, TIMES_FUNDADORES, type Grupo, type Serie, type TimeId } from '@liga/shared';
import type { Banco } from './banco.js';
import { ehDePontosCorridos, gruposDaTemporada, seriesDaTemporada } from './series.js';

export interface LinhaDaTabela {
  time: TimeId;
  jogos: number;
  pontos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  golsPro: number;
  golsContra: number;
  saldo: number;
}

/** Classificação entre `times` (os de uma Série). Sem `times`: os 8 fundadores (Temporada 1). */
export function classificar(partidas: { mandante: TimeId; visitante: TimeId; gm: number; gv: number }[], times: readonly TimeId[] = TIMES_FUNDADORES, o: { pontosCorridos?: boolean } = {}): LinhaDaTabela[] {
  const linhas = new Map<TimeId, LinhaDaTabela>(
    times.map((t) => [t, { time: t, jogos: 0, pontos: 0, vitorias: 0, empates: 0, derrotas: 0, golsPro: 0, golsContra: 0, saldo: 0 }]),
  );
  for (const p of partidas) {
    for (const [time, pro, contra] of [
      [p.mandante, p.gm, p.gv],
      [p.visitante, p.gv, p.gm],
    ] as const) {
      const l = linhas.get(time);
      if (!l) continue;
      l.jogos++;
      l.golsPro += pro;
      l.golsContra += contra;
      l.saldo = l.golsPro - l.golsContra;
      if (pro > contra) {
        l.vitorias++;
        l.pontos += 3;
      } else if (pro === contra) {
        l.empates++;
        l.pontos += 1;
      } else l.derrotas++;
    }
  }
  // Pontos corridos (ADR-0187): confronto direto e sorteio no lugar da sigla.
  if (o.pontosCorridos) return ordenarPontosCorridos([...linhas.values()], partidas);
  return [...linhas.values()].sort(
    (a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo || b.golsPro - a.golsPro || a.time.localeCompare(b.time),
  );
}

/**
 * Tabela da Fase de Liga de uma Série (por padrão, a A). Com `grupo` (T2, ADR-0064), só os Times
 * do Grupo e os jogos entre eles.
 */
export async function tabela(banco: Banco, temporadaId: number, serie: Serie = 'A', grupo?: Grupo): Promise<LinhaDaTabela[]> {
  const partidas = (
    await banco.query<{ mandante: TimeId; visitante: TimeId; gm: number; gv: number }>(
      `SELECT p.mandante_id AS mandante, p.visitante_id AS visitante, p.gols_mandante AS gm, p.gols_visitante AS gv
       FROM partida p JOIN rodada r ON r.id = p.rodada_id
       WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND p.serie = $2 AND NOT p.amistoso AND p.gols_mandante IS NOT NULL`,
      [temporadaId, serie],
    )
  ).rows;
  if (grupo) {
    const times = (await gruposDaTemporada(banco, temporadaId))?.[grupo] ?? [];
    return classificar(partidas.filter((p) => times.includes(p.mandante) && times.includes(p.visitante)), times);
  }
  return classificar(partidas, (await seriesDaTemporada(banco, temporadaId))[serie], { pontosCorridos: await ehDePontosCorridos(banco, temporadaId) });
}
