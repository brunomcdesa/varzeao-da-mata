/**
 * Stories do dia (ADR-0126): os dados para as artes de Stories que chamam a galera para os jogos
 * (Jogos de hoje e um Próximo jogo por Partida) e o mapa das Vagas por Posição. Só leitura.
 */
import { nomeDaFaseDoMundial, LIMITE_POR_POSICAO_T4, NOME_DO_GRUPO, POSICOES, POSICOES_T4, nomeDoClassico, type Posicao, type TimeId } from '@liga/shared';
import type { JogoDoDia, StoryDoDia, VagasDoTime } from '@liga/renderer';
import type { Banco } from './banco.js';
import { LIMITE_POR_POSICAO, onzeAgora } from './coletar.js';
import { gruposDaTemporada, seriesAtivas } from './series.js';

const NOME_DA_ETAPA: Record<string, string> = { OITAVAS: 'Oitavas', QUARTAS: 'Quartas', SEMIFINAL: 'Semifinal', FINAL: 'Final', SUPERCOPA: 'Supercopa' };

/** Vagas livres = Limite por Posição menos quem já está no Elenco (nunca abaixo de zero). */
export function vagasLivres(elenco: Partial<Record<Posicao, number>>, onze = false): Record<Posicao, number> {
  const limites: Readonly<Record<Posicao, number>> = onze ? LIMITE_POR_POSICAO_T4 : LIMITE_POR_POSICAO;
  return Object.fromEntries(((onze ? POSICOES_T4 : POSICOES) as readonly Posicao[]).map((p) => [p, Math.max(0, limites[p] - (elenco[p] ?? 0))])) as Record<Posicao, number>;
}

/** Fase mostrada no Story: "Rodada 7", "Mata-mata" ou a etapa da Copa. */
export function faseDoJogo(fase: string, rodada: number, copaEtapa: string | null, amistoso = false): string {
  if (amistoso) return 'Amistoso';
  if (copaEtapa === 'MUNDIAL') return `Mundial · ${nomeDaFaseDoMundial(rodada)}`;
  if (copaEtapa) return copaEtapa === 'SUPERCOPA' ? 'Supercopa' : `Copa · ${NOME_DA_ETAPA[copaEtapa] ?? copaEtapa}`;
  return fase === 'MATA_MATA' ? 'Mata-mata' : `Rodada ${rodada}`;
}

/** As Partidas do dia (horário de Brasília), na ordem do Apito Inicial. */
export async function jogosDoDia(b: Banco, dia: string): Promise<JogoDoDia[]> {
  const r = await b.query<{ mandante_id: TimeId; visitante_id: TimeId; hora: number; fase: string; numero: number; copa_etapa: string | null; temporada_id: number; amistoso: boolean }>(
    `SELECT p.mandante_id, p.visitante_id, extract(hour FROM p.apito_inicial AT TIME ZONE 'America/Sao_Paulo')::int AS hora,
            r.fase, r.numero, p.copa_etapa, r.temporada_id, p.amistoso
       FROM partida p JOIN rodada r ON r.id = p.rodada_id
      WHERE (p.apito_inicial AT TIME ZONE 'America/Sao_Paulo')::date = $1::date
      ORDER BY p.apito_inicial, p.id`,
    [dia],
  );
  const grupos = r.rows[0] ? await gruposDaTemporada(b, r.rows[0].temporada_id) : null;
  const grupoDe = (t: TimeId) => (grupos ? ((Object.keys(grupos) as (keyof typeof grupos)[]).find((g) => grupos[g].includes(t)) ?? null) : null);
  return r.rows.map((p) => ({
    hora: p.hora,
    mandante: p.mandante_id,
    visitante: p.visitante_id,
    grupo: p.amistoso || p.copa_etapa || p.fase !== 'LIGA' ? null : grupoDe(p.mandante_id),
    classico: nomeDoClassico(p.mandante_id, p.visitante_id),
    fase: faseDoJogo(p.fase, p.numero, p.copa_etapa, p.amistoso),
    amistoso: p.amistoso,
  }));
}

/** Vagas por Time ativo, separadas por Grupo (T2) ou por Série (T3 em diante). */
export async function vagasDaLiga(b: Banco): Promise<{ rotulo: string; times: VagasDoTime[] }[]> {
  const { series } = await seriesAtivas(b);
  const ativos = [...series.A, ...series.B];
  const r = await b.query<{ time_id: TimeId; posicao: Posicao; n: string }>(
    `SELECT time_id, posicao, count(*) AS n FROM jogador WHERE NOT banido AND time_id = ANY($1) GROUP BY time_id, posicao`,
    [ativos],
  );
  const elenco = new Map<TimeId, Partial<Record<Posicao, number>>>();
  for (const l of r.rows) elenco.set(l.time_id, { ...elenco.get(l.time_id), [l.posicao]: Number(l.n) });
  const onze = await onzeAgora(b);
  const linha = (t: TimeId): VagasDoTime => ({ time: t, livres: vagasLivres(elenco.get(t) ?? {}, onze) });
  const t = (await b.query<{ id: number }>(`SELECT id FROM temporada ORDER BY (status = 'EM_ANDAMENTO') DESC, (status = 'PRE_TEMPORADA') DESC, numero DESC LIMIT 1`)).rows[0];
  const grupos = t ? await gruposDaTemporada(b, t.id) : null;
  if (grupos) return (Object.keys(grupos) as (keyof typeof grupos)[]).map((g) => ({ rotulo: NOME_DO_GRUPO[g], times: grupos[g].map(linha) }));
  return (['A', 'B'] as const).filter((s) => series[s].length).map((s) => ({ rotulo: `Série ${s}`, times: series[s].map(linha) }));
}

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** "Segunda, 30/11" a partir de AAAA-MM-DD. */
export function diaPorExtenso(dia: string): string {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  return `${DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

/** Todos os Stories do dia, já com o nome do arquivo. Sem jogo no dia, só as Vagas. */
export async function storiesDoDia(b: Banco, dia: string): Promise<(StoryDoDia & { arquivo: string })[]> {
  // Amistosos (ADR-0129) vão na mesma lista, apagados e com selo próprio (ADR-0126, adendo).
  const jogos = await jogosDoDia(b, dia);
  const fases = [...new Set(jogos.filter((j) => !j.amistoso).map((j) => j.fase))];
  const s: (StoryDoDia & { arquivo: string })[] = [];
  if (jogos.length) s.push({ arquivo: '1-jogos-de-hoje.jpg', tipo: 'JOGOS_DE_HOJE', dia: [diaPorExtenso(dia), ...(fases.length === 1 ? fases : [])].join(' · '), jogos });
  jogos.forEach((j, i) =>
    s.push({ arquivo: `2-${String(i + 1).padStart(2, '0')}-${j.hora}h-${j.mandante.toLowerCase()}-${j.visitante.toLowerCase()}.jpg`, tipo: 'PROXIMO_JOGO', quando: `HOJE · ${j.hora}h`, jogo: j }),
  );
  (await vagasDaLiga(b)).forEach((v, i) => s.push({ arquivo: `3-vagas-${i + 1}.jpg`, tipo: 'VAGAS', ...v }));
  return s;
}
