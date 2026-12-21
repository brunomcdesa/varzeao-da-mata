/**
 * Supercopa (ADR-0118): jogo único entre o campeão da Série A e o campeão da Copa da Temporada
 * anterior (mesmo Time nos dois: entra o vice da Série A), no domingo às 18h, dia seguinte ao
 * nascimento da Temporada. A Janela de Transferências só abre quando ela termina, e só joga
 * quem estava no Elenco na Final da Série A da Temporada anterior. Empate vai para os pênaltis;
 * Cartões não valem nada fora dela. O campeão leva o Título da Supercopa e 20 Moedas.
 *
 * Supercopa de 4 (ADR-0202), da T6 em diante: campeões da A e da B, campeão e vice da Copa;
 * Semifinais no sábado (Rodada 99) e Final no domingo (Rodada 100); 30 Moedas ao campeão.
 */
import {
  PRIMEIRA_TEMPORADA_COM_PONTOS_CORRIDOS,
  RODADA_DA_SUPERCOPA,
  temPontosCorridos,
  temSupercopaDeQuatro,
  CORTE_MINUTOS,
  MOEDAS,
  duracaoAoVivoMs,
  temMoedas,
  temSupercopa,
  type Serie,
  type TimeId,
} from '@liga/shared';
import type { Banco } from './banco.js';
import { lancar } from './carteira.js';
import { SQL_RODADA_DA_FINAL } from './series.js';
import { tabela } from './tabela.js';

/**
 * As 4 vagas da Supercopa de 4 (ADR-0202), da Temporada anterior. Semi 1: campeão da A (manda) ×
 * campeão da Copa; Semi 2: campeão da B (manda) × vice da Copa.
 */
export interface VagasDaSupercopa {
  campeaoA: TimeId;
  campeaoB: TimeId;
  campeaoCopa: TimeId;
  viceCopa: TimeId;
}

/**
 * Preenche as vagas na ordem campeão da A, campeão da B, campeão da Copa e vice da Copa. Um Time
 * que já tem vaga deixa a seguinte para o melhor da tabela da Série dele que ainda está fora
 * (o vice; se o vice já está dentro, o 3º). Sem banco.
 */
export function vagasDaSupercopa(o: VagasDaSupercopa & { serieDe: (t: TimeId) => Serie; tabelaDa: (s: Serie) => readonly TimeId[] }): VagasDaSupercopa | null {
  const ordem = ['campeaoA', 'campeaoB', 'campeaoCopa', 'viceCopa'] as const;
  const originais = new Set(ordem.map((k) => o[k]));
  const usados = new Set<TimeId>();
  const vagas = {} as Record<(typeof ordem)[number], TimeId>;
  for (const k of ordem) {
    const t = o[k];
    const time = !usados.has(t) ? t : o.tabelaDa(o.serieDe(t)).find((x) => !usados.has(x) && !originais.has(x));
    if (!time) return null;
    usados.add(time);
    vagas[k] = time;
  }
  return vagas;
}

/** Quem manda a Final da Supercopa de 4: quem veio da Liga (o campeão da A antes do da B); se nenhum, o campeão da Copa. */
export function mandanteDaFinalDaSupercopa(vagas: Pick<VagasDaSupercopa, 'campeaoA' | 'campeaoB'>, vencedorSemi1: TimeId, vencedorSemi2: TimeId): readonly [TimeId, TimeId] {
  return vencedorSemi1 === vagas.campeaoA || vencedorSemi2 !== vagas.campeaoB ? [vencedorSemi1, vencedorSemi2] : [vencedorSemi2, vencedorSemi1];
}

/** As vagas da Supercopa de 4 da Temporada `numero` (da T6 em diante), pelos resultados da anterior. */
export async function vagasDaSupercopaNoBanco(b: Banco, numero: number): Promise<VagasDaSupercopa | null> {
  if (!temSupercopaDeQuatro(numero)) return null;
  const ant = (
    await b.query<{ id: number; a: TimeId | null; b: TimeId | null; copa: TimeId | null }>(
      `SELECT id, campeao_id AS a, campeao_b_id AS b, campeao_copa_id AS copa FROM temporada WHERE numero = $1`,
      [numero - 1],
    )
  ).rows[0];
  if (!ant?.a || !ant.b || !ant.copa) return null;
  const final = (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId }>(
      `SELECT p.mandante_id, p.visitante_id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.copa_etapa = 'FINAL' AND NOT p.amistoso LIMIT 1`,
      [ant.id],
    )
  ).rows[0];
  if (!final) return null;
  const viceCopa = final.mandante_id === ant.copa ? final.visitante_id : final.mandante_id;
  const series = new Map((await b.query<{ time_id: TimeId; serie: Serie }>(`SELECT time_id, serie FROM serie_do_time WHERE temporada_id = $1`, [ant.id])).rows.map((x) => [x.time_id, x.serie] as const));
  const tabelas = { A: (await tabela(b, ant.id, 'A')).map((l) => l.time), B: (await tabela(b, ant.id, 'B')).map((l) => l.time) };
  return vagasDaSupercopa({ campeaoA: ant.a, campeaoB: ant.b, campeaoCopa: ant.copa, viceCopa, serieDe: (t) => series.get(t) ?? 'A', tabelaDa: (x) => tabelas[x] });
}

/** Os dois Times da Supercopa da Temporada `numero`: [campeão da Série A, campeão da Copa (ou o vice da A)]. */
export async function timesDaSupercopa(b: Banco, numero: number): Promise<readonly [TimeId, TimeId] | null> {
  if (!temSupercopa(numero)) return null;
  const ant = (
    await b.query<{ id: number; liga: TimeId | null; copa: TimeId | null }>(`SELECT id, campeao_id AS liga, campeao_copa_id AS copa FROM temporada WHERE numero = $1`, [numero - 1])
  ).rows[0];
  if (!ant?.liga || !ant.copa) return null;
  if (ant.liga !== ant.copa) return [ant.liga, ant.copa];
  // Pontos corridos (ADR-0187): o vice é o 2º da tabela.
  if (temPontosCorridos(numero - 1)) {
    const vice = (await tabela(b, ant.id, 'A')).map((l) => l.time).find((t) => t !== ant.liga);
    return vice ? [ant.liga, vice] : null;
  }
  // O mesmo Time ganhou a Série A e a Copa: entra o vice da Série A (quem perdeu a Final dela).
  const final = (
    await b.query<{ mandante_id: TimeId; visitante_id: TimeId }>(
      `SELECT p.mandante_id, p.visitante_id FROM partida p JOIN rodada r ON r.id = p.rodada_id
       WHERE r.temporada_id = $1 AND r.fase = 'MATA_MATA' AND r.numero = ${SQL_RODADA_DA_FINAL()} AND p.serie = 'A' LIMIT 1`,
      [ant.id],
    )
  ).rows[0];
  if (!final) return null;
  return [ant.liga, final.mandante_id === ant.liga ? final.visitante_id : final.mandante_id];
}

/** A próxima Temporada (`numero`) vai ter Supercopa? (Pré-temporada um dia maior: a Copa começa na terça.) */
export async function haveraSupercopa(b: Banco, numero: number): Promise<boolean> {
  if (temSupercopaDeQuatro(numero)) return (await vagasDaSupercopaNoBanco(b, numero)) !== null;
  return (await timesDaSupercopa(b, numero)) !== null;
}

/**
 * Antes do fim da Supercopa da Temporada (o fim do Ao Vivo dela): a Janela ainda não abriu.
 * Falso quando a Temporada não tem Supercopa.
 */
export async function antesDoFimDaSupercopa(b: Banco, temporadaId: number, quando: Date): Promise<boolean> {
  const ps = (
    await b.query<{ apito: Date | string; numero: number; rodada: number }>(
      `SELECT p.apito_inicial AS apito, t.numero, r.numero AS rodada FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id
       WHERE r.temporada_id = $1 AND p.copa_etapa = 'SUPERCOPA' ORDER BY p.apito_inicial DESC`,
      [temporadaId],
    )
  ).rows;
  if (!ps.length) return false;
  // Supercopa de 4 (ADR-0202): com as Semifinais e ainda sem a Final, a Janela segue fechada.
  if (!ps.some((p) => p.rodada === RODADA_DA_SUPERCOPA)) return true;
  const p = ps[0]!;
  return quando.getTime() < new Date(p.apito).getTime() + duracaoAoVivoMs('MATA_MATA', p.numero);
}

/** Até quando a inscrição vale para a Supercopa: o Corte da Final da Série A da Temporada anterior (o Elenco campeão); nos pontos corridos, o do último jogo da A. */
export async function fimDaInscricaoNaSupercopa(b: Banco, temporadaId: number): Promise<Date | null> {
  const r = (
    await b.query<{ apito: Date | string | null }>(
      `SELECT max(p.apito_inicial) AS apito FROM partida p JOIN rodada r ON r.id = p.rodada_id
       JOIN temporada ant ON ant.id = r.temporada_id JOIN temporada t ON t.numero = ant.numero + 1
       WHERE t.id = $1 AND (r.fase = 'MATA_MATA' OR ant.numero >= ${PRIMEIRA_TEMPORADA_COM_PONTOS_CORRIDOS}) AND p.copa_etapa IS NULL AND p.serie = 'A'`,
      [temporadaId],
    )
  ).rows[0];
  return r?.apito ? new Date(new Date(r.apito).getTime() - CORTE_MINUTOS * 60_000) : null;
}

/**
 * Fecha a Supercopa já jogada e ainda sem campeão (os jobs `escalar` e `resumo` chamam): grava o
 * campeão e paga o Título (20 Moedas para quem entrou em campo pelo campeão e para o Técnico ativo).
 */
export async function fecharSupercopaPendente(b: Banco): Promise<TimeId | null> {
  const p = (
    await b.query<{ temporada_id: number; numero: number; campeao: TimeId | null; apito: Date | string; desempenhos: { jogadorId: string | null; slot: { lado: 'mandante' | 'visitante' } }[] }>(
      `SELECT r.temporada_id, t.numero, p.resultado->'times'->>(p.resultado->>'vencedor') AS campeao, p.apito_inicial AS apito, p.resultado->'desempenhos' AS desempenhos
       FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id
       WHERE p.copa_etapa = 'SUPERCOPA' AND r.numero = ${RODADA_DA_SUPERCOPA} AND p.resultado IS NOT NULL AND t.campeao_supercopa_id IS NULL
       ORDER BY t.numero LIMIT 1`,
    )
  ).rows[0];
  if (!p?.campeao) return null;
  const r = await b.query(`UPDATE temporada SET campeao_supercopa_id = $2 WHERE id = $1 AND campeao_supercopa_id IS NULL RETURNING id`, [p.temporada_id, p.campeao]);
  if (!r.rows.length) return null;
  if (temMoedas(p.numero)) {
    const resultado = (await b.query<{ times: Record<'mandante' | 'visitante', TimeId> }>(`SELECT p.resultado->'times' AS times FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND r.numero = ${RODADA_DA_SUPERCOPA} AND p.copa_etapa = 'SUPERCOPA'`, [p.temporada_id])).rows[0]!;
    const lado = resultado.times.mandante === p.campeao ? 'mandante' : 'visitante';
    const jogaram = new Set(p.desempenhos.filter((d) => d.jogadorId && d.slot.lado === lado).map((d) => d.jogadorId!));
    const tecnicos = (await b.query<{ id: string }>(`SELECT jogador_id::text AS id FROM tecnico WHERE time_id = $1 AND status = 'ATIVO'`, [p.campeao])).rows.map((x) => x.id);
    const visivelEm = new Date(new Date(p.apito).getTime() + duracaoAoVivoMs('MATA_MATA', p.numero));
    for (const id of [...jogaram, ...tecnicos]) {
      await lancar(b, { jogadorId: id, tipo: 'TITULO_SUPERCOPA', referencia: `s${p.temporada_id}`, valor: temSupercopaDeQuatro(p.numero) ? MOEDAS.TITULO_SUPERCOPA_DE_QUATRO : MOEDAS.TITULO_SUPERCOPA, descricao: 'Título da Supercopa', visivelEm });
    }
  }
  return p.campeao;
}

/** A Supercopa da Temporada `numero` (Times e dia; na de 4, a Final), para a legenda do Resumo da Temporada anterior. */
export async function supercopaDaTemporada(b: Banco, numero: number): Promise<{ mandante: TimeId; visitante: TimeId; dia: string } | null> {
  const p = (
    await b.query<{ mandante: TimeId; visitante: TimeId; dia: string }>(
      `SELECT p.mandante_id AS mandante, p.visitante_id AS visitante, to_char(r.data, 'YYYY-MM-DD') AS dia FROM partida p JOIN rodada r ON r.id = p.rodada_id
       JOIN temporada t ON t.id = r.temporada_id WHERE t.numero = $1 AND p.copa_etapa = 'SUPERCOPA' AND r.numero = ${RODADA_DA_SUPERCOPA} LIMIT 1`,
      [numero],
    )
  ).rows[0];
  return p ?? null;
}
