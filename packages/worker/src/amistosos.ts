/**
 * Amistosos (ADR-0129): nos dias da Copa e do Mata-mata, todo Time sem jogo oficial no dia joga
 * um Amistoso. Quando os dois rivais de um Clássico estão livres, o Amistoso é entre eles; os
 * outros pares são sorteados (semente fixa), sem repetir o último adversário. Manda quem tem a
 * melhor campanha. Um por horário livre, nunca junto de jogo oficial; dois por horário só quando
 * faltar horário.
 *
 * `criarAmistososPendentes` é idempotente: os jobs `escalar` e `resumo` chamam depois de a Copa ou o
 * Mata-mata criarem o dia seguinte, e um dia que já tem Amistosos não ganha outros.
 */
import {
  CLASSICOS,
  ETAPAS_DA_COPA_DE_16,
  ETAPAS_DA_COPA_DE_20,
  HORARIOS_DA_COPA,
  HORARIOS_DA_COPA_DE_20,
  MESMO_DIA_DA_ANTERIOR,
  ehRodadaDaSupercopa,
  temRegrasT3,
  type EtapaDaCopa,
  type Serie,
  type TimeId,
} from '@liga/shared';
import type { Banco } from './banco.js';
import { FUSO_BRASILIA, apitoInicial } from './calendario.js';
import { ordemDaTemporadaAnterior } from './copa.js';
import { tabela } from './tabela.js';

export interface Amistoso {
  mandante: TimeId;
  visitante: TimeId;
  hora: number;
}

/** Horários de um dia sem jogo oficial: das 11h às 18h; com 10 Times por Série (ADR-0093), das 9h. */
export const horariosDoDia = (comDez: boolean): number[] => Array.from({ length: comDez ? 10 : 8 }, (_, i) => (comDez ? 9 : 11) + i);

/** Gerador com semente (mulberry32), para o sorteio dos pares sair sempre igual. */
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
 * Os Amistosos do dia, sem banco. `livres`: Times sem jogo oficial; `ultimo`: o último adversário
 * de cada um; `ordem`: da melhor para a pior campanha; `horas`: horários livres do dia.
 */
export function montarAmistosos(o: { livres: readonly TimeId[]; ultimo: ReadonlyMap<TimeId, TimeId>; ordem: readonly TimeId[]; horas: readonly number[]; seed: number }): Amistoso[] {
  if (o.livres.length < 2 || !o.horas.length) return [];
  const sobram = new Set(o.livres);
  const pares: [TimeId, TimeId][] = [];
  // Clássicos primeiro, na ordem da lista (um Time com os dois rivais livres pega o primeiro).
  for (const [a, b] of CLASSICOS) {
    if (sobram.has(a) && sobram.has(b)) {
      pares.push([a, b]);
      sobram.delete(a);
      sobram.delete(b);
    }
  }
  // O resto sorteado, sem repetir o último adversário quando der.
  const rng = sorteio(o.seed);
  const fila = [...sobram].sort();
  for (let i = fila.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [fila[i], fila[j]] = [fila[j]!, fila[i]!];
  }
  while (fila.length >= 2) {
    const a = fila.shift()!;
    const k = fila.findIndex((b) => o.ultimo.get(a) !== b && o.ultimo.get(b) !== a);
    const [b] = fila.splice(k >= 0 ? k : 0, 1);
    pares.push([a, b!]);
  }
  // Manda quem tem a melhor campanha.
  const pos = (t: TimeId) => (o.ordem.includes(t) ? o.ordem.indexOf(t) : o.ordem.length);
  const horas = [...o.horas].sort((x, y) => x - y);
  // Mais Amistosos que horários: os primeiros horários recebem um a mais, em ordem.
  return pares.map(([a, b], i) => {
    const [m, v] = pos(a) <= pos(b) ? [a, b] : [b, a];
    const hora = pares.length <= horas.length ? horas[i]! : horas[Math.floor((i * horas.length) / pares.length)]!;
    return { mandante: m, visitante: v, hora };
  }).sort((x, y) => x.hora - y.hora);
}

const diaTexto = (d: string | Date) => (typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10));
const horaDe = (d: string | Date) => (new Date(d).getUTCHours() + FUSO_BRASILIA + 24) % 24;

/** Os horários que a Copa ainda vai usar no mesmo dia (as Semifinais no dia das Quartas, etc.). */
function horariosQueAindaVem(etapas: readonly EtapaDaCopa[], formato: 16 | 20): number[] {
  const ordem = formato === 16 ? ETAPAS_DA_COPA_DE_16 : ETAPAS_DA_COPA_DE_20;
  const horarios = formato === 16 ? HORARIOS_DA_COPA : HORARIOS_DA_COPA_DE_20;
  const ultima = Math.max(...etapas.map((e) => ordem.indexOf(e)));
  const vem: number[] = [];
  for (let i = ultima + 1; i < ordem.length && MESMO_DIA_DA_ANTERIOR[formato].has(ordem[i]!); i++) vem.push(...horarios[ordem[i]!]);
  return vem;
}

/** Cria os Amistosos de um dia de Copa ou de Mata-mata (T3 em diante). Devolve quantos criou. */
export async function criarAmistososDoDia(b: Banco, rodadaId: number, agora: Date = new Date(0)): Promise<number> {
  const r = (
    await b.query<{ id: number; temporada_id: number; temporada: number; numero: number; fase: string; data: string | Date }>(
      `SELECT r.id, r.temporada_id, t.numero AS temporada, r.numero, r.fase, r.data FROM rodada r JOIN temporada t ON t.id = r.temporada_id WHERE r.id = $1`,
      [rodadaId],
    )
  ).rows[0];
  if (!r || r.fase !== 'MATA_MATA' || !temRegrasT3(r.temporada) || ehRodadaDaSupercopa(r.numero)) return 0;
  const jogos = (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date; copa_etapa: EtapaDaCopa | null; amistoso: boolean }>(
      `SELECT mandante_id, visitante_id, apito_inicial, copa_etapa, amistoso FROM partida WHERE rodada_id = $1`,
      [rodadaId],
    )
  ).rows;
  if (jogos.some((j) => j.amistoso)) return 0;
  const oficiais = jogos.filter((j) => !j.amistoso);
  if (!oficiais.length) return 0;
  const series = (await b.query<{ time_id: TimeId; serie: Serie }>(`SELECT time_id, serie FROM serie_do_time WHERE temporada_id = $1 ORDER BY time_id`, [r.temporada_id])).rows;
  const jogam = new Set(oficiais.flatMap((j) => [j.mandante_id, j.visitante_id]));
  const livres = series.map((s) => s.time_id).filter((t) => !jogam.has(t));
  if (livres.length < 2) return 0;

  const comDez = (['A', 'B'] as const).some((x) => series.filter((s) => s.serie === x).length >= 10);
  const etapas = oficiais.flatMap((j) => (j.copa_etapa ? [j.copa_etapa] : []));
  const reservadas = new Set([...oficiais.map((j) => horaDe(j.apito_inicial)), ...(etapas.length ? horariosQueAindaVem(etapas, series.length >= 20 ? 20 : 16) : [])]);
  const dia = diaTexto(r.data);
  // Só horário com tempo para a Presença e o Corte: pelo menos 1 hora depois de agora.
  const horas = horariosDoDia(comDez).filter((h) => !reservadas.has(h) && apitoInicial(dia, h).getTime() - agora.getTime() >= 3_600_000);
  const ultimo = new Map<TimeId, TimeId>();
  for (const t of livres) {
    const p = (
      await b.query<{ mandante_id: TimeId; visitante_id: TimeId }>(
        `SELECT mandante_id, visitante_id FROM partida WHERE (mandante_id = $1 OR visitante_id = $1) AND apito_inicial < $2 ORDER BY apito_inicial DESC LIMIT 1`,
        [t, apitoInicial(dia, 0).toISOString()],
      )
    ).rows[0];
    if (p) ultimo.set(t, p.mandante_id === t ? p.visitante_id : p.mandante_id);
  }
  // Campanha: a da Fase de Liga desta Temporada (no Mata-mata) ou a da anterior (na Copa).
  const jogouALiga = (await b.query(`SELECT 1 FROM rodada WHERE temporada_id = $1 AND fase = 'LIGA' AND data < $2 LIMIT 1`, [r.temporada_id, dia])).rows.length > 0;
  const ordem = jogouALiga
    ? [...(await tabela(b, r.temporada_id, 'A')).map((l) => l.time), ...(await tabela(b, r.temporada_id, 'B')).map((l) => l.time)]
    : await ordemDaTemporadaAnterior(b, r.temporada_id, livres);
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  const amistosos = montarAmistosos({ livres, ultimo, ordem, horas, seed: r.temporada_id * 100_000 + a * 400 + m * 31 + d });
  const serieDe = new Map(series.map((s) => [s.time_id, s.serie] as const));
  for (const x of amistosos) {
    await b.query(`INSERT INTO partida (rodada_id, mandante_id, visitante_id, apito_inicial, serie, amistoso) VALUES ($1, $2, $3, $4, $5, true)`, [
      rodadaId,
      x.mandante,
      x.visitante,
      apitoInicial(dia, x.hora).toISOString(),
      serieDe.get(x.mandante) ?? 'A',
    ]);
  }
  return amistosos.length;
}

/** Os dias de Copa ou Mata-mata de hoje em diante que ainda não têm Amistosos. Devolve quantos criou. */
export async function criarAmistososPendentes(banco: Banco, agora: Date): Promise<number> {
  const hoje = new Date(agora.getTime() + FUSO_BRASILIA * 3_600_000).toISOString().slice(0, 10);
  const rodadas = (
    await banco.query<{ id: number }>(
      `SELECT r.id FROM rodada r WHERE r.fase = 'MATA_MATA' AND r.data >= $1
         AND NOT EXISTS (SELECT 1 FROM partida p WHERE p.rodada_id = r.id AND p.amistoso)
         AND EXISTS (SELECT 1 FROM partida p WHERE p.rodada_id = r.id)
       ORDER BY r.data`,
      [hoje],
    )
  ).rows;
  let total = 0;
  for (const r of rodadas) total += await banco.transacao((b) => criarAmistososDoDia(b, r.id, agora));
  return total;
}
