/**
 * Técnico e Interesse (ADR-0111).
 *
 * O Técnico é uma pessoa fora do Elenco (`jogador_todos.papel = 'TECNICO'`) que cuida de um
 * Time: decide o Plano do Time e os Pedidos, Convites e Trocas casadas. Sem Técnico, quem decide
 * é o Capitão com Vínculo; sem os dois, valem as regras automáticas de antes.
 *
 * Os prazos (24 horas) são resolvidos na coleta
 * (`resolverPrazos`): o silêncio do Técnico vale como aceito.
 */
import { CORTE_MINUTOS, FALA_DO_TIME, temRegrasT3, temTecnicoObrigatorio, type Posicao, type TimeId } from '@liga/shared';

const NOME_DA_POSICAO: Record<Posicao, string> = { GOL: 'goleiro', ZAG: 'zagueiro', LAT: 'lateral', VOL: 'volante', MEI: 'meia', PON: 'ponta', ATA: 'atacante' };
const doTimeCurto = (t: TimeId) => `d${FALA_DO_TIME[t].artigo} ${FALA_DO_TIME[t].curto}`;
import { avisarPessoas, avisoDaTransferencia } from './avisosPessoais.js';
import type { Banco } from './banco.js';
import { tecnicoObrigatorioNaPartida } from './planoDoTime.js';
import { NINGUEM_ENTRA_NEM_SAI, FECHADO_NO_FIM_DA_LIGA, FECHADO_NO_MATA_MATA, FECHADO_NA_COPA, LIMITE_POR_POSICAO, limitesAgora, noTetoDoElenco, transferirJogador, trocasFechadasAgora, type Resultado } from './coletar.js';
import { seriesAtivas, seriesDaTemporada } from './series.js';
import { antesDoFimDaSupercopa } from './supercopa.js';
import { capitaoDaPartida, ordemDoCapitao, proximaPartidaDoTime, suspensos } from './temporada2.js';

/** O Técnico tem 24 horas para responder (ADR-0166). */
export const PRAZO_DO_PEDIDO_MS = 24 * 3600_000;
/** Convites e Trocas casadas abertos ao mesmo tempo, por Time ou por pessoa. */
export const CONVITES_ABERTOS = 3;
export const TROCAS_ABERTAS = 3;
/** Titulares fixados pelo Técnico (ou pelo Capitão, sem Técnico). */
export const MAXIMO_DE_FIXADOS = 3;
/** Jogos seguidos do Time sem nenhuma decisão do Técnico: perde o cargo. */
export const JOGOS_SEM_DECIDIR = 3;

const CORTE_MS = CORTE_MINUTOS * 60_000;
const iso = (d: Date) => d.toISOString();

export interface TecnicoAtivo {
  id: number;
  jogadorId: string;
  username: string;
  apelido: string | null;
  time: TimeId;
}

/** Quem decide pelo Time agora: o Técnico, ou o Capitão com Vínculo (com a Posição dele). */
export type Decisor = { tipo: 'TECNICO'; jogadorId: string; tecnicoId: number } | { tipo: 'CAPITAO'; jogadorId: string; posicao: Posicao };

export async function tecnicoDoTime(b: Banco, time: TimeId): Promise<TecnicoAtivo | null> {
  const r = (
    await b.query<{ id: number; jogador_id: string; username: string; apelido: string | null; time_id: TimeId }>(
      `SELECT t.id, t.jogador_id::text AS jogador_id, j.username, j.apelido, t.time_id FROM tecnico t JOIN jogador_todos j ON j.id = t.jogador_id
       WHERE t.time_id = $1 AND t.status = 'ATIVO'`,
      [time],
    )
  ).rows[0];
  return r ? { id: Number(r.id), jogadorId: r.jogador_id, username: r.username, apelido: r.apelido, time: r.time_id } : null;
}

/** O cargo de Técnico de uma pessoa (ativo), ou null. */
export async function cargoDe(b: Banco, jogadorId: string): Promise<TecnicoAtivo | null> {
  const r = (await b.query<{ time_id: TimeId }>(`SELECT time_id FROM tecnico WHERE jogador_id = $1 AND status = 'ATIVO'`, [jogadorId])).rows[0];
  return r ? tecnicoDoTime(b, r.time_id) : null;
}

/** Todos os Técnicos ativos (para o site e os Avisos), com quando o dono aprovou (ou, sem a data, quando pediram). */
export async function tecnicosAtivos(b: Banco): Promise<(TecnicoAtivo & { desde: string })[]> {
  return (
    await b.query<{ id: number; jogador_id: string; username: string; apelido: string | null; time_id: TimeId; desde: Date | string }>(
      `SELECT t.id, t.jogador_id::text AS jogador_id, j.username, j.apelido, t.time_id, coalesce(t.aprovado_em, t.pedido_em) AS desde FROM tecnico t JOIN jogador_todos j ON j.id = t.jogador_id
       WHERE t.status = 'ATIVO' ORDER BY t.time_id`,
    )
  ).rows.map((r) => ({ id: Number(r.id), jogadorId: r.jogador_id, username: r.username, apelido: r.apelido, time: r.time_id, desde: new Date(r.desde).toISOString() }));
}

/**
 * Quem decide pelo Time: o Técnico ativo; senão, até a T3, o Capitão do próximo jogo, se tem Vínculo
 * (só quem tem Vínculo decide pelo site); senão ninguém (valem as regras automáticas). Da T4 em
 * diante, só o Técnico (ADR-0158).
 */
export async function quemDecide(b: Banco, time: TimeId, agora: Date, comVinculo: ReadonlySet<string>): Promise<Decisor | null> {
  const t = await tecnicoDoTime(b, time);
  if (t) return { tipo: 'TECNICO', jogadorId: t.jogadorId, tecnicoId: t.id };
  const p = await proximaPartidaDoTime(b, time, agora);
  // Da T4 em diante (ADR-0158), o Capitão não decide pelo Time sem Técnico: valem as regras automáticas.
  if (p ? await tecnicoObrigatorioNaPartida(b, p.id) : temTecnicoObrigatorio((await b.query<{ n: number | null }>(`SELECT MAX(numero) AS n FROM temporada`)).rows[0]?.n ?? 0)) return null;
  let capitao: string | null;
  if (p) capitao = await capitaoDaPartida(b, p.id, time, comVinculo);
  else {
    // Antes de existir jogo do Time (Pré-temporada sem calendário): o primeiro da ordem com Vínculo.
    capitao = (await ordemDoCapitao(b, time)).find((id) => comVinculo.has(id)) ?? null;
  }
  if (!capitao || !comVinculo.has(capitao)) return null;
  const posicao = (await b.query<{ posicao: Posicao }>(`SELECT posicao FROM jogador WHERE id = $1`, [capitao])).rows[0]?.posicao;
  return posicao ? { tipo: 'CAPITAO', jogadorId: capitao, posicao } : null;
}

/**
 * Prazo de uma decisão: 24 horas (ADR-0166). Vencendo com as trocas fechadas (Copa), o que já
 * valeu como aceito fica guardado e é feito quando elas reabrem.
 */
export function prazoDaDecisao(quando: Date): Date {
  return new Date(quando.getTime() + PRAZO_DO_PEDIDO_MS);
}

/** Registra uma decisão do Técnico (3 jogos sem nenhuma, ele perde o cargo). */
export async function marcarDecisao(b: Banco, jogadorId: string, agora: Date): Promise<void> {
  await b.query(`UPDATE tecnico SET decidiu_em = $2 WHERE jogador_id = $1 AND status = 'ATIVO'`, [jogadorId, iso(agora)]);
}

// ------------------------------------------------------------------ o cargo

export interface Aprovacao {
  jogadorId: string;
  /** Seguidor que nunca jogou (ganhou uma linha nova). */
  novo: boolean;
  /** Jogador que pendurou as chuteiras para virar Técnico. */
  pendurou: boolean;
}

/**
 * Aprova um Técnico (ADR-0111): um seguidor que pediu na DM ou um Jogador que pediu pelo site
 * para pendurar as chuteiras. O Time não pode ter Técnico ativo. Quem já é Técnico de outro
 * Time muda de Time só na Janela (`naJanela`).
 */
export async function aprovarTecnico(
  b: Banco,
  o: { username: string; igUserId?: string | null; time: TimeId; agora: Date; naJanela: boolean },
): Promise<Aprovacao> {
  const { series } = await seriesAtivas(b);
  if (![...series.A, ...series.B].includes(o.time)) throw new Error(`O ${o.time} não joga esta Temporada.`);
  const outro = await tecnicoDoTime(b, o.time);
  const nome = o.username.replace(/^@/, '').trim();
  const pessoa = (
    await b.query<{ id: string; papel: string; banido: boolean; time_id: TimeId }>(
      `SELECT id::text AS id, papel, banido, time_id FROM jogador_todos WHERE lower(username) = lower($1) ORDER BY (papel = 'JOGADOR') DESC, id LIMIT 1`,
      [nome],
    )
  ).rows[0];
  if (pessoa?.banido) throw new Error(`@${nome} está banido.`);
  if (outro && outro.jogadorId !== pessoa?.id) throw new Error(`O ${o.time} já tem Técnico (@${outro.username}).`);
  if (outro) throw new Error(`@${nome} já é o Técnico do ${o.time}.`);
  const temporada = (await b.query<{ id: number; numero: number }>(`SELECT id, numero FROM temporada WHERE status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') ORDER BY status = 'EM_ANDAMENTO' DESC, numero LIMIT 1`)).rows[0];

  let jogadorId: string;
  let novo = false;
  let pendurou = false;
  if (!pessoa) {
    // Seguidor que nunca jogou: uma linha fora do Elenco, só para o cargo, o Vínculo e as Moedas.
    jogadorId = (
      await b.query<{ id: string }>(
        `INSERT INTO jogador_todos (ig_user_id, username, time_id, posicao, ovr, inscrito_em, papel, nunca_jogou)
         VALUES ($1, $2, $3, 'MEI', 60, $4, 'TECNICO', true) RETURNING id::text AS id`,
        [o.igUserId || `dm-${nome.toLowerCase()}`, nome, o.time, iso(o.agora)],
      )
    ).rows[0]!.id;
    novo = true;
  } else {
    jogadorId = pessoa.id;
    const cargo = await cargoDe(b, jogadorId);
    if (cargo) {
      if (!o.naJanela) throw new Error(`@${nome} já é Técnico do ${cargo.time}: o Técnico só muda de Time na Janela.`);
      await deixarCargo(b, cargo.id, 'MUDOU_DE_TIME', o.agora);
    }
    if (pessoa.papel === 'JOGADOR') {
      // Pendura as chuteiras: sai do Elenco e guarda boneco, Carreira, Moedas e Itens.
      await b.query(`DELETE FROM capitao_a_mao WHERE jogador_id = $1`, [jogadorId]);
      await b.query(`UPDATE jogador_todos SET papel = 'TECNICO', pendurou_na_temporada = $2 WHERE id = $1`, [jogadorId, temporada?.numero ?? null]);
      await b.query(`UPDATE fila_espera SET status = 'SAIU' WHERE jogador_id = $1 AND status = 'ESPERANDO'`, [jogadorId]);
      await b.query(`UPDATE pedido_transferencia SET status = 'CAIU', motivo = 'VIROU_TECNICO', decidido_em = $2 WHERE jogador_id = $1 AND status = 'ABERTO'`, [jogadorId, iso(o.agora)]);
      pendurou = true;
    }
    // O Técnico não veste camisa (ADR-0127): o número fica livre para o Elenco do Time.
    await b.query(`UPDATE jogador_todos SET time_id = $2, numero = NULL WHERE id = $1`, [jogadorId, o.time]);
  }
  // O pedido pelo site (se houve) vira o cargo; senão, um cargo novo.
  const pedido = (await b.query<{ id: number }>(`SELECT id FROM tecnico WHERE jogador_id = $1 AND status = 'PEDIDO'`, [jogadorId])).rows[0];
  if (pedido) {
    await b.query(`UPDATE tecnico SET status = 'ATIVO', time_id = $2, aprovado_em = $3, decidiu_em = $3 WHERE id = $1`, [pedido.id, o.time, iso(o.agora)]);
  } else {
    await b.query(`INSERT INTO tecnico (jogador_id, time_id, status, pedido_em, aprovado_em, decidiu_em) VALUES ($1, $2, 'ATIVO', $3, $3, $3)`, [jogadorId, o.time, iso(o.agora)]);
  }
  // Um Técnico por Time: os outros pedidos para este Time caem, com aviso (ADR-0121).
  const outros = (
    await b.query<{ id: number }>(`SELECT id FROM tecnico WHERE time_id = $1 AND status = 'PEDIDO' AND jogador_id <> $2`, [o.time, jogadorId])
  ).rows;
  for (const x of outros) await recusarPedidoDeTecnico(b, Number(x.id), o.agora, 'TIME_COM_TECNICO');
  return { jogadorId, novo, pendurou };
}

/** Pedido para ser Técnico esperando a aprovação do dono (feito pelo site). */
export interface PedidoDeTecnico {
  id: number;
  jogadorId: string;
  username: string;
  apelido: string | null;
  /** Time em que joga hoje (null para quem já está fora do Elenco). */
  timeAtual: TimeId | null;
  time: TimeId;
  pedidoEm: string;
  /** O primeiro pedido de cada Time é o que vale (ADR-0111). */
  primeiroDoTime: boolean;
  /** O Time já ganhou Técnico depois do pedido (aprovar dá erro). */
  timeTemTecnico: boolean;
}

/** Os pedidos abertos para ser Técnico, por Time e em ordem de chegada (Painel do Dono, ADR-0121). */
export async function pedidosDeTecnico(b: Banco): Promise<PedidoDeTecnico[]> {
  const linhas = (
    await b.query<{ id: number; jogador_id: string; username: string; apelido: string | null; papel: string; time_atual: TimeId; time_id: TimeId; pedido_em: Date | string; primeiro: boolean; tem_tecnico: boolean }>(
      `SELECT t.id, t.jogador_id::text AS jogador_id, j.username, j.apelido, j.papel, j.time_id AS time_atual, t.time_id, t.pedido_em,
              row_number() OVER (PARTITION BY t.time_id ORDER BY t.pedido_em, t.id) = 1 AS primeiro,
              EXISTS (SELECT 1 FROM tecnico a WHERE a.time_id = t.time_id AND a.status = 'ATIVO') AS tem_tecnico
         FROM tecnico t JOIN jogador_todos j ON j.id = t.jogador_id
        WHERE t.status = 'PEDIDO'
        ORDER BY t.time_id, t.pedido_em, t.id`,
    )
  ).rows;
  return linhas.map((l) => ({
    id: Number(l.id),
    jogadorId: l.jogador_id,
    username: l.username,
    apelido: l.apelido,
    timeAtual: l.papel === 'JOGADOR' ? l.time_atual : null,
    time: l.time_id,
    pedidoEm: new Date(l.pedido_em).toISOString(),
    primeiroDoTime: l.primeiro,
    timeTemTecnico: l.tem_tecnico,
  }));
}

/**
 * Recusa um pedido para ser Técnico (o dono, pelo Painel, ou a aprovação de outro para o mesmo
 * Time). O Jogador segue jogando e recebe o Aviso. Devolve null se o pedido não estava aberto.
 */
export async function recusarPedidoDeTecnico(
  b: Banco,
  pedidoId: number,
  agora: Date,
  motivo: 'RECUSADO_PELA_LIGA' | 'TIME_COM_TECNICO' = 'RECUSADO_PELA_LIGA',
): Promise<{ jogadorId: string; time: TimeId } | null> {
  const r = (
    await b.query<{ jogador_id: string; time_id: TimeId }>(
      `UPDATE tecnico SET status = 'RECUSADO', saiu_em = $2, motivo = $3 WHERE id = $1 AND status = 'PEDIDO' RETURNING jogador_id::text AS jogador_id, time_id`,
      [pedidoId, iso(agora), motivo],
    )
  ).rows[0];
  if (!r) return null;
  const porque = motivo === 'TIME_COM_TECNICO' ? `${maiusculaInicial(oTimeCurto(r.time_id))} já tem Técnico` : 'A Liga não aprovou o pedido';
  await avisarPessoas(b, [r.jogador_id], {
    tipo: 'TECNICO',
    titulo: 'Pedido para ser Técnico',
    corpo: `${porque}. Você segue jogando normalmente.`,
    url: `#/jogador/${r.jogador_id}`,
  });
  return { jogadorId: r.jogador_id, time: r.time_id };
}

const maiusculaInicial = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const oTimeCurto = (t: TimeId) => `${FALA_DO_TIME[t].artigo} ${FALA_DO_TIME[t].curto}`;

/**
 * A Janela do Técnico (ADR-0111): só nela quem já é Técnico muda de Time. Vale na Pré-temporada
 * e até o Corte do primeiro jogo da Temporada; com Supercopa (ADR-0118), só depois que ela termina.
 */
export async function janelaDoTecnico(b: Banco, agora: Date): Promise<boolean> {
  const t = (
    await b.query<{ id: number; status: string; primeiro: Date | string | null }>(
      `SELECT t.id, t.status, (SELECT min(p.apito_inicial) FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = t.id AND (p.copa_etapa IS NULL OR p.copa_etapa NOT IN ('SUPERCOPA', 'MUNDIAL'))) AS primeiro
         FROM temporada t WHERE t.status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') ORDER BY t.status = 'EM_ANDAMENTO' DESC, t.numero LIMIT 1`,
    )
  ).rows[0];
  if (!t) return false;
  if (await antesDoFimDaSupercopa(b, t.id, agora)) return false;
  return t.primeiro ? agora.getTime() < new Date(t.primeiro).getTime() - CORTE_MS : t.status === 'PRE_TEMPORADA';
}

/**
 * Pedido de um Jogador, pelo site, para pendurar as chuteiras e treinar um Time sem Técnico.
 * Só vira cargo quando o dono aprova (o Jogador segue jogando até lá).
 */
export async function pedirParaSerTecnico(b: Banco, jogadorId: string, time: TimeId, agora: Date): Promise<{ ok: boolean; mensagem: string }> {
  const t = (await b.query<{ numero: number }>(`SELECT numero FROM temporada WHERE status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') ORDER BY status = 'EM_ANDAMENTO' DESC, numero LIMIT 1`)).rows[0];
  if (!t || !temRegrasT3(t.numero)) return { ok: false, mensagem: 'O Técnico chega na Temporada 3.' };
  const j = (await b.query<{ banido: boolean }>(`SELECT banido FROM jogador WHERE id = $1`, [jogadorId])).rows[0];
  if (!j || j.banido) return { ok: false, mensagem: 'Jogador não encontrado.' };
  const { series } = await seriesAtivas(b);
  if (![...series.A, ...series.B].includes(time)) return { ok: false, mensagem: 'Esse Time não joga esta Temporada.' };
  if (await tecnicoDoTime(b, time)) return { ok: false, mensagem: 'Esse Time já tem Técnico.' };
  await b.query(`DELETE FROM tecnico WHERE jogador_id = $1 AND status = 'PEDIDO'`, [jogadorId]);
  await b.query(`INSERT INTO tecnico (jogador_id, time_id, status, pedido_em) VALUES ($1, $2, 'PEDIDO', $3)`, [jogadorId, time, iso(agora)]);
  return { ok: true, mensagem: 'Pedido para ser Técnico enviado. Você segue jogando até a Liga aprovar; aprovado, pendura as chuteiras e cuida do Time.' };
}

/** Tira o Técnico do cargo. Os pedidos que ele decidiria passam para o Capitão (quemDecide). */
export async function deixarCargo(b: Banco, tecnicoId: number, motivo: string, agora: Date): Promise<void> {
  await b.query(`UPDATE tecnico SET status = 'SAIU', saiu_em = $2, motivo = $3 WHERE id = $1 AND status = 'ATIVO'`, [tecnicoId, iso(agora), motivo]);
  // O que estava aberto para ele decidir fica sem decisor; a coleta recalcula na hora do prazo.
  const jogador = (await b.query<{ jogador_id: string }>(`SELECT jogador_id::text AS jogador_id FROM tecnico WHERE id = $1`, [tecnicoId])).rows[0];
  if (jogador) await b.query(`UPDATE pedido_transferencia SET decisor_id = NULL WHERE decisor_id = $1 AND status = 'ABERTO'`, [jogador.jogador_id]);
}

/**
 * Técnicos sem nenhuma decisão em 3 jogos seguidos do Time (já jogados desde a última decisão)
 * perdem o cargo. O jogo em que o Técnico decidiu o plano não conta (ADR-0144): a decisão vem
 * antes do apito, então ele caía depois de só 2 jogos sem decidir. Devolve os Times que ficaram
 * sem Técnico.
 */
export async function conferirInatividade(b: Banco, agora: Date): Promise<TimeId[]> {
  const ativos = (
    await b.query<{ id: number; time_id: TimeId; jogador_id: string; desde: Date | string }>(
      `SELECT id, time_id, jogador_id::text AS jogador_id, coalesce(decidiu_em, aprovado_em, pedido_em) AS desde FROM tecnico WHERE status = 'ATIVO'`,
    )
  ).rows;
  const sairam: TimeId[] = [];
  for (const t of ativos) {
    const jogos = Number(
      (
        await b.query<{ n: string }>(
          `SELECT count(*) AS n FROM partida p WHERE (p.mandante_id = $1 OR p.visitante_id = $1) AND p.resultado IS NOT NULL AND p.apito_inicial > $2 AND p.apito_inicial <= $3
             AND NOT EXISTS (SELECT 1 FROM postura po WHERE po.partida_id = p.id AND po.time_id = $1 AND jsonb_array_length(po.do_tecnico) > 0)`,
          [t.time_id, iso(new Date(t.desde)), iso(agora)],
        )
      ).rows[0]!.n,
    );
    if (jogos >= JOGOS_SEM_DECIDIR) {
      await deixarCargo(b, Number(t.id), 'INATIVO', agora);
      await voltarDoCargo(b, t.jogador_id, agora);
      sairam.push(t.time_id);
    }
  }
  return sairam;
}

/**
 * Inscrição (ENTRO) de quem está fora do Elenco como Técnico (ADR-0111). Quem nunca jogou entra
 * como novato e perde o cargo; quem pendurou as chuteiras volta só numa Janela de Temporada
 * seguinte, com o OVR de quando parou. Devolve null quando a pessoa não é Técnico.
 */
export async function tecnicoQuerJogar(
  b: Banco,
  igUserId: string,
  agora: Date,
): Promise<{ jogadorId: string; nuncaJogou: boolean; podeVoltar: boolean; mensagem?: string } | null> {
  const p = (
    await b.query<{ id: string; nunca_jogou: boolean; pendurou_na_temporada: number | null }>(
      `SELECT id::text AS id, nunca_jogou, pendurou_na_temporada FROM jogador_todos WHERE ig_user_id = $1 AND papel = 'TECNICO'`,
      [igUserId],
    )
  ).rows[0];
  if (!p) return null;
  if (p.nunca_jogou) return { jogadorId: p.id, nuncaJogou: true, podeVoltar: true };
  const t = (
    await b.query<{ id: number; numero: number; status: string; primeiro: Date | string | null }>(
      // A Supercopa (ADR-0118) não é o "primeiro jogo": a Janela abre depois dela e fecha no Corte do primeiro jogo da Copa.
      `SELECT t.id, t.numero, t.status, (SELECT min(pa.apito_inicial) FROM partida pa JOIN rodada r ON r.id = pa.rodada_id WHERE r.temporada_id = t.id AND (pa.copa_etapa IS NULL OR pa.copa_etapa NOT IN ('SUPERCOPA', 'MUNDIAL'))) AS primeiro
         FROM temporada t WHERE t.status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') ORDER BY t.status = 'EM_ANDAMENTO' DESC, t.numero LIMIT 1`,
    )
  ).rows[0];
  const naJanela = !!t && !(await antesDoFimDaSupercopa(b, t.id, agora)) && (t.primeiro ? agora.getTime() < new Date(t.primeiro).getTime() - CORTE_MS : t.status === 'PRE_TEMPORADA');
  const seguinte = !!t && (p.pendurou_na_temporada === null || t.numero > p.pendurou_na_temporada);
  if (naJanela && seguinte) return { jogadorId: p.id, nuncaJogou: false, podeVoltar: true };
  return {
    jogadorId: p.id,
    nuncaJogou: false,
    podeVoltar: false,
    mensagem: 'você pendurou as chuteiras para ser Técnico. Dá para voltar a jogar na Janela da próxima temporada, com o OVR de quando parou. ⚽',
  };
}

/** Tira o cargo de quem voltou a jogar e põe a pessoa de volta no Elenco. */
export async function voltarAJogar(b: Banco, jogadorId: string, agora: Date): Promise<void> {
  const cargo = (await b.query<{ id: number }>(`SELECT id FROM tecnico WHERE jogador_id = $1 AND status = 'ATIVO'`, [jogadorId])).rows[0];
  if (cargo) await deixarCargo(b, Number(cargo.id), 'VOLTOU_A_JOGAR', agora);
  await b.query(`DELETE FROM tecnico WHERE jogador_id = $1 AND status = 'PEDIDO'`, [jogadorId]);
  await b.query(`UPDATE jogador_todos SET papel = 'JOGADOR', nunca_jogou = false, pendurou_na_temporada = NULL WHERE id = $1`, [jogadorId]);
}

/** Volta ao Elenco depois do cargo (ADR-0140): o Time e a Posição de onde a pessoa saiu. */
export interface VoltaDoCargo {
  jogadorId: string;
  username: string;
  time: TimeId;
  posicao: Posicao;
  /** false: a Posição estava cheia e a pessoa ficou Sem Time (o dono usa o mover-jogador). */
  voltou: boolean;
  numero: number | null;
}

/**
 * Quem pendurou as chuteiras e deixou o cargo (pedido no site, inatividade ou o dono tirou) volta
 * na hora ao Time em que jogava, na mesma Posição, se ela tiver vaga (ADR-0140). Sem vaga, fica
 * Sem Time: fora do Elenco, na listagem do site, à espera do mover-jogador. Quem nunca jogou não
 * tem para onde voltar (devolve null), nem quem ainda tem cargo.
 */
export async function voltarDoCargo(b: Banco, jogadorId: string, agora: Date): Promise<VoltaDoCargo | null> {
  const p = (
    await b.query<{ username: string; posicao: Posicao; time_id: TimeId; papel: string; nunca_jogou: boolean; banido: boolean }>(
      `SELECT username, posicao, time_id, papel, nunca_jogou, banido FROM jogador_todos WHERE id = $1`,
      [jogadorId],
    )
  ).rows[0];
  if (!p || p.papel !== 'TECNICO' || p.nunca_jogou || p.banido || (await cargoDe(b, jogadorId))) return null;
  // O Time de onde saiu é o da última Escalação (o cargo pode ter sido em outro Time).
  const ultima = (
    await b.query<{ time_id: TimeId; numero: number | null }>(
      `SELECT e.time_id, e.numero FROM escalacao e JOIN partida pa ON pa.id = e.partida_id WHERE e.jogador_id = $1 ORDER BY pa.apito_inicial DESC LIMIT 1`,
      [jogadorId],
    )
  ).rows[0];
  const { series } = await seriesAtivas(b);
  const ativos = [...series.A, ...series.B];
  const time = ultima && ativos.includes(ultima.time_id) ? ultima.time_id : p.time_id;
  if (!ativos.includes(time) || (await posicaoCheia(b, time, p.posicao))) {
    return { jogadorId, username: p.username, time, posicao: p.posicao, voltou: false, numero: null };
  }
  await voltarAJogar(b, jogadorId, agora);
  const numero =
    ultima?.numero != null && (await b.query(`SELECT 1 FROM jogador WHERE time_id = $1 AND numero = $2 AND id <> $3 AND NOT banido`, [time, ultima.numero, jogadorId])).rows.length === 0
      ? ultima.numero
      : null;
  await b.query(`UPDATE jogador_todos SET time_id = $2, numero = $3 WHERE id = $1`, [jogadorId, time, numero]);
  return { jogadorId, username: p.username, time, posicao: p.posicao, voltou: true, numero };
}

/** Sem Time (ADR-0140): pendurou as chuteiras, já não é Técnico e não voltou ao Elenco. */
export async function semTime(b: Banco): Promise<string[]> {
  return (
    await b.query<{ id: string }>(
      `SELECT j.id::text AS id FROM jogador_todos j WHERE j.papel = 'TECNICO' AND NOT j.nunca_jogou AND NOT j.banido
         AND NOT EXISTS (SELECT 1 FROM tecnico t WHERE t.jogador_id = j.id AND t.status = 'ATIVO') ORDER BY j.id`,
    )
  ).rows.map((r) => r.id);
}

export interface Desfeito {
  jogadorId: string;
  username: string;
  posicao: Posicao;
  /** Número da camisa de volta (o da última Escalação pelo Time, se ainda estiver livre). */
  numero: number | null;
  capitao: boolean;
  /** A Posição já passou do Limite com a volta (só aviso: a volta não é Inscrição nova). */
  acimaDoLimite: boolean;
}

/**
 * Desfaz o Técnico aprovado sem querer (ADR-0130): quem pendurou as chuteiras volta ao Elenco do
 * mesmo Time e na mesma Posição na hora, sem esperar a Janela, e o Time fica sem Técnico (o
 * Capitão volta a decidir). O número da camisa volta se ainda estiver livre; com `capitao`, a
 * pessoa leva a faixa à mão de novo. Quem nunca jogou não tem para onde voltar.
 */
export async function desfazerTecnico(b: Banco, o: { time: TimeId; agora: Date; capitao: boolean }): Promise<Desfeito> {
  const cargo = await tecnicoDoTime(b, o.time);
  if (!cargo) throw new Error(`O ${o.time} não tem Técnico.`);
  const p = (
    await b.query<{ username: string; posicao: Posicao; nunca_jogou: boolean }>(`SELECT username, posicao, nunca_jogou FROM jogador_todos WHERE id = $1`, [cargo.jogadorId])
  ).rows[0]!;
  if (p.nunca_jogou) throw new Error(`@${p.username} nunca jogou: não há Jogador para voltar. Use o tecnico sem @ para só tirar o cargo.`);
  await deixarCargo(b, cargo.id, 'DESFEITO', o.agora);
  await voltarAJogar(b, cargo.jogadorId, o.agora);
  await b.query(`UPDATE jogador_todos SET time_id = $2 WHERE id = $1`, [cargo.jogadorId, o.time]);
  const ultimo = (
    await b.query<{ numero: number | null }>(
      `SELECT e.numero FROM escalacao e JOIN partida pa ON pa.id = e.partida_id WHERE e.jogador_id = $1 AND e.time_id = $2 AND e.numero IS NOT NULL ORDER BY pa.apito_inicial DESC LIMIT 1`,
      [cargo.jogadorId, o.time],
    )
  ).rows[0]?.numero ?? null;
  const ocupado = ultimo !== null && (await b.query(`SELECT 1 FROM jogador WHERE time_id = $1 AND numero = $2 AND NOT banido AND id <> $3`, [o.time, ultimo, cargo.jogadorId])).rows.length > 0;
  const numero = ultimo !== null && !ocupado ? ultimo : null;
  if (numero !== null) await b.query(`UPDATE jogador_todos SET numero = $2 WHERE id = $1`, [cargo.jogadorId, numero]);
  if (o.capitao) {
    await b.query(`DELETE FROM capitao_a_mao WHERE time_id = $1 OR jogador_id = $2`, [o.time, cargo.jogadorId]);
    await b.query(`INSERT INTO capitao_a_mao (time_id, jogador_id, escolhido_em) VALUES ($1, $2, $3)`, [o.time, cargo.jogadorId, iso(o.agora)]);
  }
  const n = Number((await b.query<{ n: string }>(`SELECT count(*) AS n FROM jogador WHERE time_id = $1 AND posicao = $2 AND NOT banido`, [o.time, p.posicao])).rows[0]!.n);
  return { jogadorId: cargo.jogadorId, username: p.username, posicao: p.posicao, numero, capitao: o.capitao, acimaDoLimite: n > (await limitesAgora(b))[p.posicao] };
}

// ------------------------------------------------------------------ Pedido de Transferência

/**
 * Se a troca precisa do aceite do Time de destino, devolve quem decide (null quando decide o
 * prazo: o Capitão da mesma Posição do pedido) e o prazo. Sem decisor nenhum, ou nas exceções,
 * a troca é direta (devolve null).
 */
export async function aceiteNecessario(
  b: Banco,
  o: { de: TimeId; para: TimeId; posicao: Posicao; temporadaId: number; janela: boolean; gratis: boolean; quando: Date; comVinculo: ReadonlySet<string> },
): Promise<{ decisorId: string | null; prazo: Date } | null> {
  const t = (await b.query<{ numero: number }>(`SELECT numero FROM temporada WHERE id = $1`, [o.temporadaId])).rows[0];
  if (!t || !temRegrasT3(t.numero)) return null;
  // Quem caiu na T2 (os Times da Série B da T3) troca direto para a Série A na Janela da T3 (ADR-0062).
  if (o.janela && t.numero === 3) {
    const s = await seriesDaTemporada(b, o.temporadaId);
    if (s.B.includes(o.de) && s.A.includes(o.para)) return null;
  }
  const d = await quemDecide(b, o.para, o.quando, o.comVinculo);
  if (!d) return null;
  const prazo = prazoDaDecisao(o.quando);
  // O Capitão não decide pedido da própria Posição: vale o prazo.
  const decisorId = d.tipo === 'CAPITAO' && d.posicao === o.posicao ? null : d.jogadorId;
  return { decisorId, prazo };
}

export async function abrirPedido(
  b: Banco,
  o: { jogadorId: string; temporadaId: number; de: TimeId; para: TimeId; posicao: Posicao; ref: string; quando: Date; prazo: Date; decisorId: string | null; origem?: 'PEDIDO' | 'FILA' },
): Promise<number> {
  // Um pedido aberto por Jogador: o novo substitui o anterior.
  await b.query(`UPDATE pedido_transferencia SET status = 'CAIU', motivo = 'NOVO_PEDIDO', decidido_em = $2 WHERE jogador_id = $1 AND status = 'ABERTO'`, [o.jogadorId, iso(o.quando)]);
  const id = Number(
    (
      await b.query<{ id: number }>(
        `INSERT INTO pedido_transferencia (jogador_id, temporada_id, de_time, para_time, posicao, origem, ref, pedido_em, prazo, decisor_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
        [o.jogadorId, o.temporadaId, o.de, o.para, o.posicao, o.origem ?? 'PEDIDO', o.ref, iso(o.quando), iso(o.prazo), o.decisorId],
      )
    ).rows[0]!.id,
  );
  // Aviso pessoal para quem decide (ADR-0111).
  if (o.decisorId) {
    const quem = (await b.query<{ nome: string }>(`SELECT coalesce(apelido, '@' || username) AS nome FROM jogador_todos WHERE id = $1`, [o.jogadorId])).rows[0]?.nome ?? 'Um Jogador';
    await avisarPessoas(b, [o.decisorId], {
      tipo: 'PEDIDO',
      titulo: 'Pedido de Transferência',
      corpo: `${quem} (${NOME_DA_POSICAO[o.posicao]}) quer jogar no seu Time. Sem resposta até o prazo, vale como aceito.`,
      url: `#/time/${o.para}`,
    });
  }
  return id;
}

/** Aviso de uma decisão para quem pediu: a resposta no comentário (ref) ou no site. */
export interface AvisoDoPedido {
  jogadorId: string;
  ref: string;
  mensagem: string;
}

interface PedidoAberto {
  id: number;
  jogador_id: string;
  para_time: TimeId;
  posicao: Posicao;
  ref: string;
  pedido_em: Date | string;
  decisor_id: string | null;
  motivo?: string | null;
}

/** Aceito (ou vencido) com as trocas fechadas: espera a Final da Copa (ADR-0166) ou o fim da Supercopa (ADR-0237). */
const AGUARDA_COPA = 'AGUARDA_COPA';
const DEPOIS_DA = { COPA: 'depois da Final da Copa', SUPERCOPA: 'quando o Time sair do Mundial ou a Supercopa acabar' } as const;
const avisoDaEspera = (f: 'COPA' | 'SUPERCOPA') => `o pedido foi aceito: a troca acontece ${DEPOIS_DA[f]}. ⚽`;

/** O Time de um Jogador agora (para saber se ele está travado). */
async function timeDe(b: Banco, jogadorId: string): Promise<TimeId[]> {
  return (await b.query<{ time_id: TimeId }>(`SELECT time_id FROM jogador WHERE id = $1`, [jogadorId])).rows.map((x) => x.time_id);
}

/** Avisos pessoais (no App) das respostas de Pedido, Troca casada e Fila. */
async function avisarTransferencias(b: Banco, avisos: readonly AvisoDoPedido[]): Promise<void> {
  for (const a of avisos) await avisarPessoas(b, [a.jogadorId], avisoDaTransferencia(a.jogadorId, a.mensagem));
}

/** Aplica um Pedido aceito: a Transferência de verdade, conferindo tudo de novo. */
async function efetivarPedido(b: Banco, p: PedidoAberto, agora: Date, comoAceito: string): Promise<AvisoDoPedido> {
  // A Janela vale pela hora do pedido; a Copa em andamento, pela hora do aceite (ADR-0088).
  const r = await transferirJogador(b, p.jogador_id, { times: [p.para_time], posicao: p.posicao }, { quando: new Date(p.pedido_em), efetivaEm: agora, ref: p.ref, semAceite: true, origemFila: true });
  const ok = r.resultado === 'TRANSFERIDO';
  await b.query(`UPDATE pedido_transferencia SET status = $2, decidido_em = $3, motivo = $4 WHERE id = $1`, [p.id, ok ? 'ACEITO' : 'CAIU', iso(agora), ok ? comoAceito : r.resultado]);
  return {
    jogadorId: p.jogador_id,
    ref: p.ref,
    mensagem: ok ? `o pedido foi aceito: ${r.mensagem ?? ''}`.trim() : `o pedido para o time ${p.para_time} caiu (${motivoDaQueda(r.resultado, r.mensagem)}). Não gastou a sua troca. ⚽`,
  };
}

function motivoDaQueda(r: Resultado, mensagem?: string): string {
  if (mensagem === FECHADO_NA_COPA) return 'a Copa começou: durante a Copa ninguém troca de time, dá para pedir de novo depois da Final da Copa';
  if (mensagem === FECHADO_NO_MATA_MATA) return 'o Mata-mata começou';
  if (mensagem === FECHADO_NO_FIM_DA_LIGA) return 'a Liga chegou ao fim';
  if (mensagem?.includes(NINGUEM_ENTRA_NEM_SAI)) return 'um dos times está travado pelo Mundial ou pela Supercopa';
  // Teto do Elenco (ADR-0227): diz que é o Elenco, e não a Posição, que está completo.
  const noTeto = mensagem?.match(/^o elenco .+ já está completo \(\d+ jogadores\)/)?.[0];
  if (noTeto) return noTeto;
  if (r === 'DESTINO_CHEIO') return 'a vaga acabou enquanto esperava';
  if (r === 'TRANSFERENCIA_USADA') return 'você já tinha usado a troca';
  if (r === 'TRANSFERENCIA_FECHADA') return 'as transferências fecharam';
  return 'não deu mais para trocar';
}

/**
 * Decisão do Técnico (ou do Capitão) sobre um Pedido do Time dele. Recusa não gasta a troca.
 */
export async function decidirPedido(
  b: Banco,
  decisorId: string,
  pedidoId: number,
  aceitar: boolean,
  agora: Date,
  comVinculo: ReadonlySet<string>,
): Promise<{ ok: boolean; mensagem: string; aviso?: AvisoDoPedido }> {
  const p = (
    await b.query<PedidoAberto & { prazo: Date | string }>(
      `SELECT id, jogador_id::text AS jogador_id, para_time, posicao, ref, pedido_em, decisor_id::text AS decisor_id, motivo, prazo FROM pedido_transferencia WHERE id = $1 AND status = 'ABERTO'`,
      [pedidoId],
    )
  ).rows[0];
  if (!p || p.motivo === AGUARDA_COPA || new Date(p.prazo).getTime() <= agora.getTime()) return { ok: false, mensagem: 'Esse pedido já foi decidido.' };
  const d = await quemDecide(b, p.para_time, agora, comVinculo);
  if (!d || d.jogadorId !== decisorId) return { ok: false, mensagem: 'Só o Técnico (ou o Capitão, sem Técnico) do Time decide os pedidos.' };
  if (d.tipo === 'CAPITAO' && d.posicao === p.posicao) return { ok: false, mensagem: 'O Capitão não decide pedido da própria Posição: vale o prazo.' };
  await marcarDecisao(b, decisorId, agora);
  if (!aceitar) {
    await b.query(`UPDATE pedido_transferencia SET status = 'RECUSADO', decidido_em = $2, motivo = 'RECUSADO' WHERE id = $1`, [p.id, iso(agora)]);
    const recusa = { jogadorId: p.jogador_id, ref: p.ref, mensagem: `o time ${p.para_time} recusou o pedido. Não gastou a sua troca: dá para pedir outro time. ⚽` };
    await avisarTransferencias(b, [recusa]);
    return { ok: true, mensagem: 'Pedido recusado.', aviso: recusa };
  }
  const fechadas = await trocasFechadasAgora(b, agora, [p.para_time, ...(await timeDe(b, p.jogador_id))]);
  if (fechadas) {
    await b.query(`UPDATE pedido_transferencia SET motivo = $2, prazo = $3 WHERE id = $1`, [p.id, AGUARDA_COPA, iso(agora)]);
    await avisarTransferencias(b, [{ jogadorId: p.jogador_id, ref: p.ref, mensagem: avisoDaEspera(fechadas) }]);
    return { ok: true, mensagem: `Pedido aceito: a troca acontece ${DEPOIS_DA[fechadas]}.` };
  }
  const aviso = await efetivarPedido(b, p, agora, 'ACEITO');
  await avisarTransferencias(b, [aviso]);
  return { ok: true, mensagem: aviso.mensagem.startsWith('o pedido foi aceito') ? 'Pedido aceito: o Jogador já é do Time.' : 'Não deu para aceitar: o pedido caiu.', aviso };
}

/**
 * Prazos vencidos (na coleta): o Pedido sem resposta vale como aceito; o Convite para quem não tem
 * Vínculo vale como aceito (ADR-0124) e os outros expiram; a Troca casada com os dois Jogadores de
 * acordo é feita; a Fila chama quem tem vaga.
 */
export async function resolverPrazos(b: Banco, agora: Date): Promise<AvisoDoPedido[]> {
  const avisos: AvisoDoPedido[] = [];
  // Na Copa ninguém troca (ADR-0088), e os Times do Mundial e da Supercopa esperam ela acabar
  // (ADR-0237): o que venceu fica guardado até lá (ADR-0166).
  const vencidos = (
    await b.query<PedidoAberto>(
      `SELECT id, jogador_id::text AS jogador_id, para_time, posicao, ref, pedido_em, decisor_id::text AS decisor_id, motivo FROM pedido_transferencia
       WHERE status = 'ABERTO' AND prazo <= $1 ORDER BY pedido_em`,
      [iso(agora)],
    )
  ).rows;
  for (const p of vencidos) {
    const fechadas = await trocasFechadasAgora(b, agora, [p.para_time, ...(await timeDe(b, p.jogador_id))]);
    if (!fechadas) {
      avisos.push(await efetivarPedido(b, p, agora, p.motivo === AGUARDA_COPA ? 'ACEITO' : 'PRAZO'));
    } else if (p.motivo !== AGUARDA_COPA) {
      await b.query(`UPDATE pedido_transferencia SET motivo = $2 WHERE id = $1`, [p.id, AGUARDA_COPA]);
      await avisarTransferencias(b, [{ jogadorId: p.jogador_id, ref: p.ref, mensagem: avisoDaEspera(fechadas) }]);
    }
  }
  const semAceite = (
    await b.query<ConviteAberto>(
      `SELECT id, jogador_id::text AS jogador_id, autor_id::text AS autor_id, time_id, posicao FROM convite c
        WHERE status = 'ABERTO' AND sem_aceite AND expira_em <= $1
          -- Se ele já mudou de Time no meio, o Convite não leva ele do Time novo.
          AND (time_origem IS NULL OR EXISTS (SELECT 1 FROM jogador j WHERE j.id = c.jogador_id AND j.time_id = c.time_origem))
        ORDER BY criado_em, id`,
      [iso(agora)],
    )
  ).rows;
  const guardados: number[] = [];
  for (const c of semAceite) {
    if (await trocasFechadasAgora(b, agora, [c.time_id, ...(await timeDe(b, c.jogador_id))])) {
      guardados.push(Number(c.id));
      continue;
    }
    // Pode ter caído no meio (outro Convite do mesmo Jogador passou antes).
    const aberto = (await b.query(`SELECT 1 FROM convite WHERE id = $1 AND status = 'ABERTO'`, [c.id])).rows.length;
    if (!aberto) continue;
    const r = await aceitarConvite(b, c, agora);
    avisos.push({ jogadorId: c.jogador_id, ref: `convite:${c.id}`, mensagem: r.ok ? `${r.mensagem} (sem resposta até o prazo, o Convite valeu). ⚽` : `o Convite ${doTimeCurto(c.time_id)} caiu: ${r.mensagem}` });
    await avisarPessoas(b, [c.autor_id], { tipo: 'CONVITE', titulo: 'Convite', corpo: r.ok ? 'Sem resposta até o prazo, o Convite valeu: o Jogador já é do Time.' : `O Convite caiu: ${r.mensagem}`, url: '#/meu-time' });
  }
  await b.query(`UPDATE convite SET status = 'EXPIRADO', decidido_em = $1 WHERE status = 'ABERTO' AND expira_em <= $1 AND NOT (id = ANY($2::bigint[]))`, [iso(agora), guardados]);
  avisos.push(...(await resolverTrocasVencidas(b, agora)));
  avisos.push(...(await chamarFila(b, agora)));
  await avisarTransferencias(b, avisos);
  return avisos;
}

// ------------------------------------------------------------------ Convite

/** Posição cheia num Time (Limite por Posição), sem contar `menos`. */
export async function posicaoCheia(b: Banco, time: TimeId, posicao: Posicao, menos?: string): Promise<boolean> {
  const n = Number(
    (await b.query<{ n: string }>(`SELECT count(*) AS n FROM jogador WHERE time_id = $1 AND posicao = $2 AND NOT banido AND id::text <> $3`, [time, posicao, menos ?? '-1'])).rows[0]!.n,
  );
  return n >= (await limitesAgora(b))[posicao];
}

export async function convidar(
  b: Banco,
  o: { autorId: string; jogadorId: string; agora: Date; comVinculo: ReadonlySet<string> },
): Promise<{ ok: boolean; mensagem: string }> {
  const alvo = (await b.query<{ time_id: TimeId; posicao: Posicao; banido: boolean }>(`SELECT time_id, posicao, banido FROM jogador WHERE id = $1`, [o.jogadorId])).rows[0];
  if (!alvo || alvo.banido) return { ok: false, mensagem: 'Jogador não encontrado.' };
  const cargo = await cargoDe(b, o.autorId);
  const time =
    cargo?.time ?? (await b.query<{ time_id: TimeId }>(`SELECT time_id FROM jogador WHERE id = $1`, [o.autorId])).rows[0]?.time_id;
  if (!time) return { ok: false, mensagem: 'Você não cuida de nenhum Time.' };
  const fechadas = await trocasFechadasAgora(b, o.agora, [time, alvo.time_id]);
  if (fechadas) return { ok: false, mensagem: fechadas === 'COPA' ? 'Durante a Copa ninguém troca de time: os Convites voltam depois da Final da Copa.' : 'Um dos dois Times está travado pelo Mundial ou pela Supercopa: o Convite fica para quando ele for liberado.' };
  const d = await quemDecide(b, time, o.agora, o.comVinculo);
  if (!d || d.jogadorId !== o.autorId) return { ok: false, mensagem: 'Só o Técnico (ou o Capitão, sem Técnico) convida.' };
  if (alvo.time_id === time) return { ok: false, mensagem: 'Esse Jogador já é do seu Time.' };
  if (await posicaoCheia(b, time, alvo.posicao)) return { ok: false, mensagem: 'A Posição dele está cheia no seu Time: proponha uma Troca casada.' };
  // Teto do Elenco (ADR-0227): o Convite cairia no aceite, então nem nasce.
  if (await noTetoDoElenco(b, time, alvo.posicao)) return { ok: false, mensagem: 'O Elenco do seu Time já está completo: só entra quem joga numa Posição em que o Time não tem ninguém. Proponha uma Troca casada.' };
  const abertos = Number((await b.query<{ n: string }>(`SELECT count(*) AS n FROM convite WHERE time_id = $1 AND status = 'ABERTO'`, [time])).rows[0]!.n);
  if (abertos >= CONVITES_ABERTOS) return { ok: false, mensagem: `O Time já tem ${CONVITES_ABERTOS} Convites abertos.` };
  // Sem Vínculo (ADR-0124), ele não responde pelo site: no fim do prazo, o Convite vale como aceito.
  const semAceite = !o.comVinculo.has(o.jogadorId);
  // Só se o Time dele tiver quem possa segurar (ADR-0151): sem ninguém, o Convite nem nasce.
  const origem = semAceite ? await quemDecide(b, alvo.time_id, o.agora, o.comVinculo) : null;
  if (semAceite && !origem)
    return { ok: false, mensagem: `Ele não tem Vínculo, e o Time dele não tem Técnico nem Capitão com Vínculo para segurar: esse Convite não pode ser feito.` };
  const expira = prazoDaDecisao(o.agora);
  await b.query(
    `INSERT INTO convite (time_id, autor_id, jogador_id, posicao, criado_em, expira_em, sem_aceite, time_origem) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (time_id, jogador_id) WHERE status = 'ABERTO' DO NOTHING`,
    [time, o.autorId, o.jogadorId, alvo.posicao, iso(o.agora), iso(expira), semAceite, semAceite ? alvo.time_id : null],
  );
  // A trava (ADR-0124): quem decide no Time de origem pode liberar ou segurar até o prazo.
  if (origem) {
    const nome = (await b.query<{ nome: string }>(`SELECT coalesce(apelido, '@' || username) AS nome FROM jogador WHERE id = $1`, [o.jogadorId])).rows[0]?.nome ?? 'um Jogador';
    await avisarPessoas(b, [origem.jogadorId], {
      tipo: 'CONVITE',
      titulo: `Convite ${doTimeCurto(time)}`,
      corpo: `${maiusculaInicial(oTimeCurto(time))} quer levar ${nome}, que não tem Vínculo. Libere ou segure no site; sem resposta até o prazo, ele vai.`,
      url: '#/meu-time',
    });
  }
  await marcarDecisao(b, o.autorId, o.agora);
  await avisarPessoas(b, [o.jogadorId], {
    tipo: 'CONVITE',
    titulo: `Convite ${doTimeCurto(time)}`,
    corpo: `${cargo ? 'O Técnico' : 'O Capitão'} ${doTimeCurto(time)} quer você no Time. Responda no site: vale 24 horas.`,
    url: `#/jogador/${o.jogadorId}`,
  });
  return {
    ok: true,
    mensagem: semAceite
      ? `Convite enviado. Ele não tem Vínculo: sem resposta até o prazo (24 horas), ele vem para o Time${origem ? `, a não ser que ${oTimeCurto(alvo.time_id)} segure` : ''}.`
      : 'Convite enviado. Vale 24 horas.',
  };
}

interface ConviteAberto {
  id: number;
  jogador_id: string;
  autor_id: string;
  time_id: TimeId;
  posicao: Posicao;
}

/**
 * A trava do Time de origem (ADR-0124): quem decide no Time de quem não tem Vínculo libera (a
 * transferência acontece na hora) ou segura (o Convite cai e o Jogador fica).
 */
export async function responderConviteDaOrigem(
  b: Banco,
  o: { pessoaId: string; conviteId: number; liberar: boolean; agora: Date; comVinculo: ReadonlySet<string> },
): Promise<{ ok: boolean; mensagem: string }> {
  const c = (
    await b.query<ConviteAberto & { time_origem: TimeId }>(
      `SELECT c.id, c.jogador_id::text AS jogador_id, c.autor_id::text AS autor_id, c.time_id, c.posicao, c.time_origem FROM convite c JOIN jogador j ON j.id = c.jogador_id
        WHERE c.id = $1 AND c.status = 'ABERTO' AND c.sem_aceite AND c.expira_em > $2 AND j.time_id = c.time_origem`,
      [o.conviteId, iso(o.agora)],
    )
  ).rows[0];
  if (!c) return { ok: false, mensagem: 'Esse Convite não vale mais.' };
  const d = await quemDecide(b, c.time_origem, o.agora, o.comVinculo);
  if (d?.jogadorId !== o.pessoaId) return { ok: false, mensagem: 'Só quem decide pelo Time dele responde.' };
  await marcarDecisao(b, o.pessoaId, o.agora);
  if (!o.liberar) {
    await b.query(`UPDATE convite SET status = 'RECUSADO', decidido_em = $2 WHERE id = $1`, [c.id, iso(o.agora)]);
    await avisarPessoas(b, [c.autor_id], { tipo: 'CONVITE', titulo: 'Convite', corpo: `${maiusculaInicial(oTimeCurto(c.time_origem))} segurou o Jogador: o Convite caiu.`, url: '#/meu-time' });
    return { ok: true, mensagem: 'Você segurou o Jogador: o Convite caiu.' };
  }
  const r = await aceitarConvite(b, c, o.agora);
  await avisarPessoas(b, [c.autor_id], { tipo: 'CONVITE', titulo: 'Convite', corpo: r.ok ? `${maiusculaInicial(oTimeCurto(c.time_origem))} liberou: o Jogador já é do Time.` : `O Convite caiu: ${r.mensagem}`, url: '#/meu-time' });
  if (r.ok) await avisarPessoas(b, [c.jogador_id], avisoDaTransferencia(c.jogador_id, r.mensagem));
  return { ok: r.ok, mensagem: r.ok ? 'Liberado: o Jogador já foi.' : `Não deu: ${r.mensagem}.` };
}

/** Aceita o Convite: troca na hora, usando a troca dele; os outros Convites dele caem. */
async function aceitarConvite(b: Banco, c: Pick<ConviteAberto, 'id' | 'jogador_id' | 'time_id' | 'posicao'>, agora: Date): Promise<{ ok: boolean; mensagem: string }> {
  const r = await transferirJogador(b, c.jogador_id, { times: [c.time_id], posicao: c.posicao }, { quando: new Date((await b.query<{ criado_em: Date | string }>(`SELECT criado_em FROM convite WHERE id = $1`, [c.id])).rows[0]!.criado_em), efetivaEm: agora, ref: `convite:${c.id}`, semAceite: true, origemFila: true });
  const ok = r.resultado === 'TRANSFERIDO';
  await b.query(`UPDATE convite SET status = $2, decidido_em = $3 WHERE id = $1`, [c.id, ok ? 'ACEITO' : 'CAIU', iso(agora)]);
  if (ok) await b.query(`UPDATE convite SET status = 'CAIU', decidido_em = $2 WHERE jogador_id = $1 AND status = 'ABERTO'`, [c.jogador_id, iso(agora)]);
  return { ok, mensagem: ok ? (r.mensagem ?? 'transferido') : motivoDaQueda(r.resultado, r.mensagem) };
}

/** O Jogador responde a um Convite. Aceito, troca na hora, usando a troca dele. */
export async function responderConvite(b: Banco, jogadorId: string, conviteId: number, aceitar: boolean, agora: Date): Promise<{ ok: boolean; mensagem: string }> {
  const c = (
    await b.query<{ id: number; time_id: TimeId; posicao: Posicao }>(`SELECT id, time_id, posicao FROM convite WHERE id = $1 AND jogador_id = $2 AND status = 'ABERTO' AND expira_em > $3`, [
      conviteId,
      jogadorId,
      iso(agora),
    ])
  ).rows[0];
  if (!c) return { ok: false, mensagem: 'Esse Convite não vale mais.' };
  if (!aceitar) {
    await b.query(`UPDATE convite SET status = 'RECUSADO', decidido_em = $2 WHERE id = $1`, [c.id, iso(agora)]);
    return { ok: true, mensagem: 'Convite recusado.' };
  }
  const fechadas = await trocasFechadasAgora(b, agora, [c.time_id, ...(await timeDe(b, jogadorId))]);
  if (fechadas) {
    await b.query(`UPDATE convite SET sem_aceite = true, expira_em = $2 WHERE id = $1`, [c.id, iso(agora)]);
    return { ok: true, mensagem: `Convite aceito: a troca acontece ${DEPOIS_DA[fechadas]}.` };
  }
  const r = await aceitarConvite(b, { id: c.id, jogador_id: jogadorId, time_id: c.time_id, posicao: c.posicao }, agora);
  return { ok: r.ok, mensagem: r.ok ? `Convite aceito: ${r.mensagem}`.trim() : `Não deu: ${r.mensagem}.` };
}

// ------------------------------------------------------------------ Troca casada

/**
 * Propõe uma Troca casada: o autor é um dos dois Jogadores, ou o Técnico (ou o Capitão) do Time
 * de um deles. Os dois precisam ter a mesma Posição e a troca ainda não usada. Quem não tem Vínculo
 * (ADR-0124) não responde pelo site: o aceite dele já conta, e valem só os Times até o prazo.
 */
export async function proporTroca(
  b: Banco,
  o: { autorId: string; jogadorA: string; jogadorB: string; agora: Date; comVinculo: ReadonlySet<string>; trocaUsada: (jogadorId: string) => Promise<boolean> },
): Promise<{ ok: boolean; mensagem: string }> {
  const [a, bb] = await Promise.all(
    [o.jogadorA, o.jogadorB].map(async (id) => (await b.query<{ id: string; time_id: TimeId; posicao: Posicao }>(`SELECT id::text AS id, time_id, posicao FROM jogador WHERE id = $1 AND NOT banido`, [id])).rows[0]),
  );
  if (!a || !bb) return { ok: false, mensagem: 'Jogador não encontrado.' };
  if (a.time_id === bb.time_id) return { ok: false, mensagem: 'Os dois já são do mesmo Time.' };
  if (a.posicao !== bb.posicao) return { ok: false, mensagem: 'A Troca casada é entre Jogadores da mesma Posição.' };
  const fechadas = await trocasFechadasAgora(b, o.agora, [a.time_id, bb.time_id]);
  if (fechadas) return { ok: false, mensagem: fechadas === 'COPA' ? 'Durante a Copa ninguém troca de time: as Trocas casadas voltam depois da Final da Copa.' : 'Um dos dois Times está travado pelo Mundial ou pela Supercopa: a Troca casada fica para quando ele for liberado.' };
  const ehJogador = o.autorId === a.id || o.autorId === bb.id;
  if (!ehJogador) {
    const [da, db] = await Promise.all([quemDecide(b, a.time_id, o.agora, o.comVinculo), quemDecide(b, bb.time_id, o.agora, o.comVinculo)]);
    if (da?.jogadorId !== o.autorId && db?.jogadorId !== o.autorId) return { ok: false, mensagem: 'Só um dos Jogadores ou o Técnico de um dos Times propõe.' };
  }
  if ((await o.trocaUsada(a.id)) || (await o.trocaUsada(bb.id))) return { ok: false, mensagem: 'Um dos dois já usou a troca.' };
  // Quem não tem Vínculo não responde pelo site: só troca se o Time dele tiver quem possa recusar
  // por ele (Técnico ou Capitão com Vínculo). Sem ninguém, a troca nem nasce (ADR-0149).
  for (const j of [a, bb]) {
    if (o.comVinculo.has(j.id) || j.id === o.autorId) continue;
    if (!(await quemDecide(b, j.time_id, o.agora, o.comVinculo)))
      return { ok: false, mensagem: `O Jogador ${doTimeCurto(j.time_id)} não tem Vínculo, e o Time não tem Técnico nem Capitão com Vínculo para responder por ele: essa Troca casada não pode ser proposta.` };
  }
  const abertas = Number((await b.query<{ n: string }>(`SELECT count(*) AS n FROM troca_casada WHERE autor_id = $1 AND status = 'ABERTA'`, [o.autorId])).rows[0]!.n);
  if (abertas >= TROCAS_ABERTAS) return { ok: false, mensagem: `Você já tem ${TROCAS_ABERTAS} propostas abertas.` };
  const expira = prazoDaDecisao(o.agora);
  await b.query(
    `INSERT INTO troca_casada (autor_id, jogador_a, jogador_b, time_a, time_b, posicao, criada_em, expira_em, aceite_a, aceite_b) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [o.autorId, a.id, bb.id, a.time_id, bb.time_id, a.posicao, iso(o.agora), iso(expira), o.autorId === a.id || !o.comVinculo.has(a.id), o.autorId === bb.id || !o.comVinculo.has(bb.id)],
  );
  if (!ehJogador) await marcarDecisao(b, o.autorId, o.agora);
  // Avisos pessoais: os dois Jogadores e quem decide em cada Time (menos quem propôs).
  const [da, db] = await Promise.all([quemDecide(b, a.time_id, o.agora, o.comVinculo), quemDecide(b, bb.time_id, o.agora, o.comVinculo)]);
  const avisar = [a.id, bb.id, da?.jogadorId, db?.jogadorId].filter((x) => x && x !== o.autorId);
  await avisarPessoas(b, avisar, (id) => ({
    tipo: 'TROCA',
    titulo: 'Troca casada',
    corpo: `Proposta: ${NOME_DA_POSICAO[a.posicao]} ${doTimeCurto(a.time_id)} ⇄ ${doTimeCurto(bb.time_id)}. Responda no site até o prazo.`,
    url: id === a.id || id === bb.id ? `#/jogador/${id}` : `#/time/${id === da?.jogadorId ? a.time_id : bb.time_id}`,
  }));
  const semVinculo = [a.id, bb.id].filter((id) => !o.comVinculo.has(id)).length;
  return {
    ok: true,
    mensagem: semVinculo
      ? `Troca casada proposta. ${semVinculo === 2 ? 'Os dois não têm' : 'Um dos dois não tem'} Vínculo: o aceite ${semVinculo === 2 ? 'deles' : 'dele'} já conta. Sem recusa até o prazo, ela acontece.`
      : 'Troca casada proposta. Os dois Jogadores precisam aceitar; os Times têm até o prazo.',
  };
}

interface TrocaAberta {
  id: number;
  jogador_a: string;
  jogador_b: string;
  time_a: TimeId;
  time_b: TimeId;
  posicao: Posicao;
  aceite_a: boolean;
  aceite_b: boolean;
  time_a_ok: boolean | null;
  time_b_ok: boolean | null;
  expira_em: Date | string;
  criada_em: Date | string;
}

const SELECT_TROCA = `SELECT id, jogador_a::text AS jogador_a, jogador_b::text AS jogador_b, time_a, time_b, posicao, aceite_a, aceite_b, time_a_ok, time_b_ok, expira_em, criada_em FROM troca_casada`;

/**
 * Resposta a uma Troca casada: de um dos Jogadores (explícita) ou do Técnico/Capitão de um dos
 * Times. Com os dois Jogadores e os dois Times de acordo, a troca acontece na hora.
 */
export async function responderTroca(
  b: Banco,
  o: { pessoaId: string; trocaId: number; aceitar: boolean; agora: Date; comVinculo: ReadonlySet<string> },
): Promise<{ ok: boolean; mensagem: string; avisos?: AvisoDoPedido[] }> {
  const t = (await b.query<TrocaAberta>(`${SELECT_TROCA} WHERE id = $1 AND status = 'ABERTA' AND expira_em > $2`, [o.trocaId, iso(o.agora)])).rows[0];
  if (!t) return { ok: false, mensagem: 'Essa Troca casada não vale mais.' };
  const campos: string[] = [];
  if (o.pessoaId === t.jogador_a) campos.push('aceite_a');
  if (o.pessoaId === t.jogador_b) campos.push('aceite_b');
  let soRecusa = false;
  for (const [lado, time] of [['time_a_ok', t.time_a], ['time_b_ok', t.time_b]] as const) {
    const d = await quemDecide(b, time, o.agora, o.comVinculo);
    if (d?.jogadorId !== o.pessoaId) continue;
    // Na própria Posição, o Capitão só pode recusar: aceitar fica com o prazo (ADR-0149).
    if (d.tipo === 'CAPITAO' && d.posicao === t.posicao && o.aceitar) soRecusa = true;
    else campos.push(lado);
  }
  if (!campos.length && soRecusa) return { ok: false, mensagem: 'Na sua Posição, você só pode recusar a Troca casada. Sem recusa, ela vale no prazo.' };
  if (!campos.length) return { ok: false, mensagem: 'Essa Troca casada não é sua para responder.' };
  if (!o.aceitar) {
    await b.query(`UPDATE troca_casada SET status = 'RECUSADA', decidida_em = $2 WHERE id = $1`, [t.id, iso(o.agora)]);
    if (campos.some((c) => c.startsWith('time'))) await marcarDecisao(b, o.pessoaId, o.agora);
    return { ok: true, mensagem: 'Troca casada recusada.' };
  }
  await b.query(`UPDATE troca_casada SET ${campos.map((c) => `${c} = true`).join(', ')} WHERE id = $1`, [t.id]);
  if (campos.some((c) => c.startsWith('time'))) await marcarDecisao(b, o.pessoaId, o.agora);
  const atual = (await b.query<TrocaAberta>(`${SELECT_TROCA} WHERE id = $1`, [t.id])).rows[0]!;
  if (atual.aceite_a && atual.aceite_b && atual.time_a_ok === true && atual.time_b_ok === true) {
    const fechadas = await trocasFechadasAgora(b, o.agora, [atual.time_a, atual.time_b]);
    if (fechadas) {
      await b.query(`UPDATE troca_casada SET expira_em = $2 WHERE id = $1`, [t.id, iso(o.agora)]);
      return { ok: true, mensagem: `Troca casada aceita: acontece ${DEPOIS_DA[fechadas]}.` };
    }
    const { feita, avisos } = await fazerTroca(b, atual, o.agora);
    await avisarTransferencias(b, avisos);
    return feita ? { ok: true, mensagem: 'Troca casada feita.', avisos } : { ok: false, mensagem: avisos[0]?.mensagem ?? 'A Troca casada caiu.', avisos };
  }
  return { ok: true, mensagem: 'Resposta salva. A troca acontece quando todos aceitarem (ou no prazo, se os Times não responderem).' };
}

/**
 * Faz a Troca casada: cada um vai para o Time do outro, gastando a troca de cada um. Se cair
 * (por exemplo, durante a Copa), os dois Jogadores são avisados.
 */
async function fazerTroca(banco: Banco, t: TrocaAberta, agora: Date): Promise<{ feita: boolean; avisos: AvisoDoPedido[] }> {
  return banco.transacao((b) => fazerTrocaNaTransacao(b, t, agora));
}

async function fazerTrocaNaTransacao(b: Banco, t: TrocaAberta, agora: Date): Promise<{ feita: boolean; avisos: AvisoDoPedido[] }> {
  // As vagas se compensam: cada Time perde e ganha um Jogador da mesma Posição. Primeiro um
  // sai (vai temporariamente sem conferir a vaga), depois o outro entra no lugar.
  const ref = `troca:${t.id}`;
  // Se uma das metades não passar, a troca cai inteira: ninguém muda e ninguém gasta a troca
  // (ADR-0147). Antes, a segunda metade falhando travava o coletar a cada execução.
  await b.executar(`SAVEPOINT troca_casada`);
  const cair = async (r: { resultado: Resultado; mensagem?: string }) => {
    await b.executar(`ROLLBACK TO SAVEPOINT troca_casada`);
    await b.query(`UPDATE troca_casada SET status = 'CAIU', decidida_em = $2 WHERE id = $1`, [t.id, iso(agora)]);
    const motivo = r.resultado === 'TRANSFERENCIA_USADA' ? 'um dos dois já tinha usado a troca' : motivoDaQueda(r.resultado, r.mensagem);
    const mensagem = `a Troca casada caiu (${motivo}). Não gastou a sua troca. ⚽`;
    return { feita: false, avisos: [t.jogador_a, t.jogador_b].map((jogadorId) => ({ jogadorId, ref, mensagem })) };
  };
  const ra = await transferirJogador(b, t.jogador_a, { times: [t.time_b], posicao: t.posicao }, { quando: new Date(t.criada_em), efetivaEm: agora, ref, semAceite: true, ignorarLimite: true });
  if (ra.resultado !== 'TRANSFERIDO') return cair(ra);
  const rb = await transferirJogador(b, t.jogador_b, { times: [t.time_a], posicao: t.posicao }, { quando: new Date(t.criada_em), efetivaEm: agora, ref, semAceite: true, ignorarLimite: true });
  if (rb.resultado !== 'TRANSFERIDO') return cair(rb);
  await b.query(`UPDATE troca_casada SET status = 'FEITA', decidida_em = $2 WHERE id = $1`, [t.id, iso(agora)]);
  return {
    feita: true,
    avisos: [
      { jogadorId: t.jogador_a, ref, mensagem: `Troca casada feita: ${ra.mensagem ?? ''}`.trim() },
      { jogadorId: t.jogador_b, ref, mensagem: `Troca casada feita: ${rb.mensagem ?? ''}`.trim() },
    ],
  };
}

/** Prazo da Troca casada: os dois Jogadores de acordo e os Times sem recusar, ela acontece. */
async function resolverTrocasVencidas(b: Banco, agora: Date): Promise<AvisoDoPedido[]> {
  const vencidas = (await b.query<TrocaAberta>(`${SELECT_TROCA} WHERE status = 'ABERTA' AND expira_em <= $1 ORDER BY id`, [iso(agora)])).rows;
  const avisos: AvisoDoPedido[] = [];
  for (const t of vencidas) {
    if (t.aceite_a && t.aceite_b && t.time_a_ok !== false && t.time_b_ok !== false) {
      // Na Copa, fica aberta e é feita quando as trocas reabrem (ADR-0166).
      if ((await trocasFechadasAgora(b, agora, [t.time_a, t.time_b])) === null) avisos.push(...(await fazerTroca(b, t, agora)).avisos);
    }
    else await b.query(`UPDATE troca_casada SET status = 'EXPIRADA', decidida_em = $2 WHERE id = $1`, [t.id, iso(agora)]);
  }
  return avisos;
}

// ------------------------------------------------------------------ Fila de espera

/** Entra na Fila (uma por pessoa: a nova substitui a anterior). Devolve a vez. */
export async function entrarNaFila(
  b: Banco,
  o: { time: TimeId; posicao: Posicao; jogadorId: string | null; igUserId: string; username: string; ref: string; agora: Date; temporadaId: number },
): Promise<number> {
  await b.query(`UPDATE fila_espera SET status = 'SAIU' WHERE ig_user_id = $1 AND status = 'ESPERANDO'`, [o.igUserId]);
  await b.query(
    `INSERT INTO fila_espera (time_id, posicao, jogador_id, ig_user_id, username, ref, entrou_em, temporada_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [o.time, o.posicao, o.jogadorId, o.igUserId, o.username, o.ref, iso(o.agora), o.temporadaId],
  );
  return vezNaFila(b, o.igUserId);
}

export async function vezNaFila(b: Banco, igUserId: string): Promise<number> {
  const r = (
    await b.query<{ vez: string }>(
      `SELECT count(*) AS vez FROM fila_espera f JOIN fila_espera eu ON eu.ig_user_id = $1 AND eu.status = 'ESPERANDO'
       WHERE f.status = 'ESPERANDO' AND f.time_id = eu.time_id AND f.posicao = eu.posicao AND f.entrou_em <= eu.entrou_em`,
      [igUserId],
    )
  ).rows[0];
  return Number(r?.vez ?? 0);
}

/** Quem a Fila chama agora: veterano vira Pedido (ou troca direto sem decisor); novato entra. */
export type ChamadaDaFila = { novato: { igUserId: string; username: string; ref: string; time: TimeId; posicao: Posicao } } | AvisoDoPedido;
/** Chama o primeiro da Fila de cada Time e Posição que tem vaga. */
async function chamarFila(b: Banco, agora: Date): Promise<AvisoDoPedido[]> {
  // A Fila passa de uma Temporada para a outra (ADR-0172). Entre duas Temporadas ninguém é chamado.
  if (!(await b.query(`SELECT 1 FROM temporada WHERE status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') LIMIT 1`)).rows.length) return [];
  const grupos = (await b.query<{ time_id: TimeId; posicao: Posicao }>(`SELECT DISTINCT time_id, posicao FROM fila_espera WHERE status = 'ESPERANDO'`)).rows;
  const avisos: AvisoDoPedido[] = [];
  for (const g of grupos) {
    if (await posicaoCheia(b, g.time_id, g.posicao)) continue;
    // Time no teto do Elenco (ADR-0227): a Fila dele espera, com o lugar guardado.
    if (await noTetoDoElenco(b, g.time_id, g.posicao)) continue;
    // Já existe um pedido da Fila esperando o Técnico nessa vaga: espera ele.
    const esperando = (await b.query(`SELECT 1 FROM pedido_transferencia WHERE para_time = $1 AND posicao = $2 AND origem = 'FILA' AND status = 'ABERTO'`, [g.time_id, g.posicao])).rows.length;
    if (esperando) continue;
    const prox = (
      await b.query<{ id: number; jogador_id: string | null; ig_user_id: string; username: string; ref: string; temporada_id: number }>(
        `SELECT id, jogador_id::text AS jogador_id, ig_user_id, username, ref, temporada_id FROM fila_espera WHERE status = 'ESPERANDO' AND time_id = $1 AND posicao = $2 ORDER BY entrou_em LIMIT 1`,
        [g.time_id, g.posicao],
      )
    ).rows[0];
    if (!prox) continue;
    // Durante a Copa (ADR-0088), ou com um dos Times travado até a Supercopa (ADR-0237), o veterano da vez espera, com o lugar guardado.
    if (prox.jogador_id && (await trocasFechadasAgora(b, agora, [g.time_id, ...(await timeDe(b, prox.jogador_id))]))) continue;
    await b.query(`UPDATE fila_espera SET status = 'CHAMADO' WHERE id = $1`, [prox.id]);
    if (!prox.jogador_id) {
      const { inscreverDaFila } = await import('./coletar.js');
      const a = await inscreverDaFila(b, { igUserId: prox.ig_user_id, username: prox.username, ref: prox.ref, time: g.time_id, posicao: g.posicao }, agora);
      if (a) avisos.push(a);
      continue;
    }
    // Veterano: o mesmo caminho do TRANSFERIR (vira Pedido se o Time tem quem decida).
    const r = await transferirJogador(b, prox.jogador_id, { times: [g.time_id], posicao: g.posicao }, { quando: agora, ref: prox.ref, origemFila: true });
    avisos.push({ jogadorId: prox.jogador_id, ref: prox.ref, mensagem: `abriu vaga na Fila: ${r.mensagem ?? r.resultado}` });
  }
  return avisos;
}
