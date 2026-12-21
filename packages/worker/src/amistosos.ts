/**
 * Amistosos (ADR-0129): nos dias da Copa e do Mata-mata, todo Time sem jogo oficial no dia joga
 * um Amistoso. Rodízio (ADR-0138): quem menos se enfrentou na Temporada joga junto. O Clássico só
 * tem prioridade se os dois ainda não se enfrentaram na Temporada; os outros pares saem do sorteio
 * (semente fixa) que menos repete adversário, nunca o último quando der. Manda quem tem a
 * melhor campanha. Um por horário livre, nunca junto de jogo oficial; dois por horário só quando
 * faltar horário.
 *
 * `criarAmistososPendentes` é idempotente: os jobs `escalar` e `resumo` chamam depois de a Copa ou o
 * Mata-mata criarem o dia seguinte, e um dia que já tem Amistosos não ganha outros.
 */
import {
  CLASSICOS,
  CORTE_MINUTOS,
  ETAPAS_DA_COPA_DE_16,
  ETAPAS_DA_COPA_DE_20,
  HORARIOS_DA_COPA,
  HORARIOS_DA_COPA_DE_20,
  MESMO_DIA_DA_ANTERIOR,
  ehRodadaDaSupercopa,
  temSupercopaDeQuatro,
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
/** Chave do par, na mesma ordem para A×B e B×A. */
export const chaveDoPar = (a: TimeId, b: TimeId): string => (a < b ? `${a}-${b}` : `${b}-${a}`);

export interface Encontros {
  /** Jogos entre os dois na Temporada, de qualquer tipo. */
  total: ReadonlyMap<string, number>;
  /** Amistosos entre os dois na Temporada. */
  amistosos: ReadonlyMap<string, number>;
}

export function montarAmistosos(o: { livres: readonly TimeId[]; ultimo: ReadonlyMap<TimeId, TimeId>; ordem: readonly TimeId[]; horas: readonly number[]; seed: number; encontros?: Encontros }): Amistoso[] {
  if (o.livres.length < 2 || !o.horas.length) return [];
  const total = o.encontros?.total ?? new Map<string, number>();
  const jaAmistoso = o.encontros?.amistosos ?? new Map<string, number>();
  const sobram = new Set(o.livres);
  const pares: [TimeId, TimeId][] = [];
  // Clássicos primeiro, só se os dois ainda não se enfrentaram na Temporada (ADR-0138).
  for (const [a, b] of CLASSICOS) {
    if (sobram.has(a) && sobram.has(b) && !total.get(chaveDoPar(a, b))) {
      pares.push([a, b]);
      sobram.delete(a);
      sobram.delete(b);
    }
  }
  // O resto: entre vários sorteios (semente fixa), o que menos repete. O último adversário pesa
  // muito, depois o Amistoso já feito entre os dois, depois qualquer jogo entre eles na Temporada.
  const custo = (a: TimeId, b: TimeId) => (o.ultimo.get(a) === b || o.ultimo.get(b) === a ? 1000 : 0) + 10 * (jaAmistoso.get(chaveDoPar(a, b)) ?? 0) + (total.get(chaveDoPar(a, b)) ?? 0);
  const rng = sorteio(o.seed);
  let melhor: { pares: [TimeId, TimeId][]; custo: number } | null = null;
  for (let tentativa = 0; tentativa < 300 && melhor?.custo !== 0; tentativa++) {
    const fila = [...sobram].sort();
    for (let i = fila.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [fila[i], fila[j]] = [fila[j]!, fila[i]!];
    }
    const estes: [TimeId, TimeId][] = [];
    let soma = 0;
    while (fila.length >= 2) {
      const a = fila.shift()!;
      let k = 0;
      for (let i = 1; i < fila.length; i++) if (custo(a, fila[i]!) < custo(a, fila[k]!)) k = i;
      const [b] = fila.splice(k, 1);
      soma += custo(a, b!);
      estes.push([a, b!]);
    }
    if (!melhor || soma < melhor.custo) melhor = { pares: estes, custo: soma };
  }
  pares.push(...(melhor?.pares ?? []));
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
  // Supercopa de 4 (ADR-0204): os dias dela também têm Amistosos; a de jogo único, não.
  if (!r || r.fase !== 'MATA_MATA' || !temRegrasT3(r.temporada) || (ehRodadaDaSupercopa(r.numero) && !temSupercopaDeQuatro(r.temporada))) return 0;
  const jogos = (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date; copa_etapa: EtapaDaCopa | 'SUPERCOPA' | null; amistoso: boolean }>(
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
  const etapas = oficiais.flatMap((j) => (j.copa_etapa && j.copa_etapa !== 'SUPERCOPA' ? [j.copa_etapa] : []));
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
  // Rodízio (ADR-0138): quem já se enfrentou na Temporada, e quantas vezes.
  const encontros = { total: new Map<string, number>(), amistosos: new Map<string, number>() };
  for (const p of (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId; amistoso: boolean }>(
      `SELECT p.mandante_id, p.visitante_id, p.amistoso FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.apito_inicial < $2`,
      [r.temporada_id, apitoInicial(dia, 0).toISOString()],
    )
  ).rows) {
    const k = chaveDoPar(p.mandante_id, p.visitante_id);
    encontros.total.set(k, (encontros.total.get(k) ?? 0) + 1);
    if (p.amistoso) encontros.amistosos.set(k, (encontros.amistosos.get(k) ?? 0) + 1);
  }
  const amistosos = montarAmistosos({ livres, ultimo, ordem, horas, encontros, seed: r.temporada_id * 100_000 + a * 400 + m * 31 + d });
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

/**
 * Refaz os Amistosos de um dia (ADR-0138), só à mão pelo dono: apaga os do dia e cria de novo
 * com o rodízio. Só vale se todos ainda estão PENDENTE e antes do Corte do primeiro; Presença,
 * Palpite e escolhas de Capitão e Técnico feitas para eles são apagadas junto.
 */
export async function refazerAmistososDoDia(
  b: Banco,
  dia: string,
  agora: Date,
  o: { gravar: boolean },
): Promise<{ antes: Amistoso[]; depois: Amistoso[]; recusa?: string }> {
  const lista = async (q: Banco) =>
    (
      await q.query<{ id: number; rodada_id: number; mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date; status: string }>(
        `SELECT p.id, p.rodada_id, p.mandante_id, p.visitante_id, p.apito_inicial, p.status FROM partida p JOIN rodada r ON r.id = p.rodada_id
         WHERE p.amistoso AND r.data = $1 ORDER BY p.apito_inicial, p.id`,
        [dia],
      )
    ).rows;
  const comoAmistoso = (p: { mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date }): Amistoso => ({ mandante: p.mandante_id, visitante: p.visitante_id, hora: horaDe(p.apito_inicial) });
  const atuais = await lista(b);
  const antes = atuais.map(comoAmistoso);
  if (!atuais.length) return { antes, depois: [], recusa: 'Nenhum Amistoso nesse dia.' };
  const primeiro = Math.min(...atuais.map((p) => new Date(p.apito_inicial).getTime()));
  if (atuais.some((p) => p.status !== 'PENDENTE') || primeiro - CORTE_MINUTOS * 60_000 <= agora.getTime()) {
    return { antes, depois: [], recusa: 'Algum Amistoso do dia já passou do Corte ou foi escalado: não dá para refazer.' };
  }
  const ids = atuais.map((p) => p.id);
  const rodadaId = atuais[0]!.rodada_id;
  try {
    return await b.transacao(async (t) => {
      // Tudo que aponta para essas Partidas (Presença, Palpite, Postura, Formação, Técnico...).
      const dependentes = (
        await t.query<{ tabela: string; coluna: string }>(
          `SELECT c.conrelid::regclass::text AS tabela, a.attname AS coluna
           FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
           WHERE c.contype = 'f' AND c.confrelid = 'partida'::regclass`,
        )
      ).rows;
      for (const d of dependentes) await t.query(`DELETE FROM ${d.tabela} WHERE ${d.coluna} = ANY($1)`, [ids]);
      await t.query(`DELETE FROM partida WHERE id = ANY($1)`, [ids]);
      await criarAmistososDoDia(t, rodadaId, agora);
      const depois = (await lista(t)).map(comoAmistoso);
      if (!o.gravar) throw new Simulacao({ antes, depois });
      return { antes, depois };
    });
  } catch (e) {
    if (e instanceof Simulacao) return e.resultado;
    throw e;
  }
}

/** Desfaz a transação na simulação, levando o resultado junto. */
class Simulacao extends Error {
  constructor(readonly resultado: { antes: Amistoso[]; depois: Amistoso[] }) {
    super('simulação');
  }
}
