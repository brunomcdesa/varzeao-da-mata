/**
 * Escalação de uma Partida (job `partida`, passo 1): 7 lugares por Time (na T2, nas vagas da
 * Formação, com quem sobrou de outra Posição jogando fora de posição, ADR-0044), com
 * rodízio do Elenco, Craque da Rodada anterior garantido, prioridade para quem confirmou
 * Presença (T2) e, no Clássico da T2, para quem tem Resenha, e Jogadores da Base completando as vagas. Só conta quem se
 * inscreveu até o Corte (30 min antes do Apito Inicial).
 */
import { congelarUniformes } from './uniforme.js';
import {
  ehClassico,
  habilidadesDoPerfil,
  ovrDasHabilidades,
  QUEM_COBRE,
  posicoesDaFormacao,
  temBonusT1,
  temRegrasT2,
  VAGAS_DA_FORMACAO,
  FORMACAO_PADRAO,
  type Canto,
  type Escalacao,
  type Especializacao,
  type Formacao,
  type HabilidadeId,
  type Habilidades,
  type Posicao,
  type Serie,
  type TimeId,
} from '@liga/shared';
import type { Banco } from './banco.js';
import { fimDaInscricaoNaSupercopa } from './supercopa.js';
import { FORMACAO, OVR_BASE, habilidadesDe } from './regras.js';
import { comSeloT1 } from './recompensaT1.js';
import { capitaoEmCampo, confirmados, formacoesDaPartida, suspensos } from './temporada2.js';
import { fixadosNoJogoAnterior, planosDaPartida } from './planoDoTime.js';
import { congelarTecnicos } from './beiraDoCampo.js';

/** O Corte mora no shared: o site usa o mesmo número na escalação provável. */
export { CORTE_MINUTOS } from '@liga/shared';
import { temVagaFlexivel, CORTE_MINUTOS, ehFormacaoT4, ehRodadaDaCopa, ehRodadaDaSupercopa, ehRodadaDoMundial, itensValidos, onzeEmCampo, temBoneco, temRegrasT3, type ItensEquipados, formacaoPadraoDoOnze, formacaoNaTemporada } from '@liga/shared';
import { craqueDaVez } from './craque.js';
import { montarEscalacaoT4 } from './escalacaoT4.js';

/**
 * Limite de Partidas Fora (ADR-0043): quem ficou esse número de Partidas seguidas do próprio
 * Time fora da Escalação, contando só as Partidas depois da Inscrição, passa na frente no
 * rodízio, no mesmo nível da Presença.
 */
export const LIMITE_FORA = 2;

export interface EscalacaoMontada {
  escalacao: Escalacao;
  /** Formação (ADR-0044): quem teria entrado no 2-2-2 e ficou fora pela Formação escolhida. */
  cortados?: string[];
  /** @ de cada lugar; null = Jogador da Base. */
  nomes: (string | null)[];
  /** Apelido de cada lugar na hora da Escalação (ADR-0014); null = sem apelido. */
  apelidos: (string | null)[];
  /** Número da camisa de cada lugar na hora da Escalação (ADR-0075); null = camisa lisa. */
  numeros: (number | null)[];
  /** Itens equipados de cada lugar na hora da Escalação (ADR-0101); null = sem Itens. */
  itens: (ItensEquipados | null)[];
  /** Boneco feminino de cada lugar na hora da Escalação (ADR-0156): o Narrador diz "a goleira". */
  femininas?: boolean[];
  /** Banco (T2, ADR-0061): @ e apelido de cada reserva, na ordem do Banco. */
  nomesDoBanco?: (string | null)[];
  apelidosDoBanco?: (string | null)[];
  numerosDoBanco?: (number | null)[];
  itensDoBanco?: (ItensEquipados | null)[];
  femininasDoBanco?: boolean[];
}

/** Joga: titular, ou reserva que entrou (ADR-0061). Para contar jogos na tabela `escalacao e`. */
export const JOGOU = `(NOT e.reserva OR e.entrou)`;

interface Disponivel {
  id: string;
  username: string;
  apelido?: string | null;
  numero?: number | null;
  itens?: ItensEquipados | null;
  feminina?: boolean;
  posicao: Posicao;
  ovr: number;
  habilidades: Habilidades;
  jogos: number;
  ultimo: Date | null;
  inscritoEm: Date;
  /** Partidas seguidas do Time fora da Escalação, desde a última jogada (ou desde a Inscrição). */
  fora?: number;
  /** T2: escolhas do site na hora da Escalação. */
  especializacao?: Especializacao | null;
  treino?: HabilidadeId | null;
  canto?: Canto | null;
}

/** T2 (ADRs 0021, 0023 e 0044): quem está suspenso, quem confirmou Presença e a Formação. */
export interface RegrasDaEscalacao {
  suspensos: ReadonlySet<string>;
  confirmados: ReadonlySet<string>;
  /** Sem Formação, 2-2-2. */
  formacao?: Formacao;
  /** Quem a Formação cortou no jogo anterior do Time: prioridade no rodízio (ADR-0044). */
  cortados?: ReadonlySet<string>;
  /** Titulares fixados pelo Técnico ou pelo Capitão (ADR-0111): na frente de todos na Posição. */
  fixados?: ReadonlySet<string>;
}

/** Formação (ADR-0044): quem cobre a vaga sem inscrito (mora no shared, junto da escalação provável). */
export { QUEM_COBRE };

/**
 * Ordem do rodízio, por Posição: Craque da Rodada anterior primeiro; depois quem estourou o
 * Limite de Partidas Fora (ADR-0043, acima da Presença pelo ADR-0131); depois quem tem
 * prioridade (na T2, Presença, ADR-0023, Resenha no Clássico, ADR-0039, ou corte da Formação,
 * ADR-0044), no mesmo nível; depois
 * quem jogou menos na Temporada; empate, quem jogou há mais tempo (ou nunca); depois quem
 * se inscreveu antes.
 */
export function ordemDoRodizio(a: Disponivel, b: Disponivel, craque: string | null, prioridade?: ReadonlySet<string>, limite?: ReadonlySet<string>): number {
  if (craque) {
    if (a.id === craque && b.id !== craque) return -1;
    if (b.id === craque && a.id !== craque) return 1;
  }
  if (limite) {
    const la = limite.has(a.id);
    const lb = limite.has(b.id);
    if (la !== lb) return la ? -1 : 1;
  }
  if (prioridade) {
    const pa = prioridade.has(a.id);
    const pb = prioridade.has(b.id);
    if (pa !== pb) return pa ? -1 : 1;
  }
  if (a.jogos !== b.jogos) return a.jogos - b.jogos;
  const ua = a.ultimo?.getTime() ?? -Infinity;
  const ub = b.ultimo?.getTime() ?? -Infinity;
  if (ua !== ub) return ua - ub;
  if (a.inscritoEm.getTime() !== b.inscritoEm.getTime()) return a.inscritoEm.getTime() - b.inscritoEm.getTime();
  return Number(a.id) - Number(b.id);
}

/** Linha crua de quem pode ser escalado no Time (inscrito até o corte, não banido). */
export interface LinhaDisponivel { id: string; username: string; apelido: string | null; numero: number | null; itens: ItensEquipados | string | null; feminina?: boolean | null; posicao: string; ovr: number; habilidades: Record<string, number> | string | null; jogos: string; ultimo: string | Date | null; inscrito_em: string | Date; fora: string; especializacao: string | null; treino: string | null; canto: Canto | null }

/** O Elenco do Time na hora da Escalação, com jogos na Temporada, último jogo e Partidas fora. */
export async function lerDisponiveis(banco: Banco, o: { time: TimeId; temporadaId: number; corte: Date }, inscritosAte: Date): Promise<LinhaDisponivel[]> {
  return (
    await banco.query<LinhaDisponivel>(
      `WITH base AS (
         SELECT j.id, j.username, j.apelido, j.numero, j.itens, (j.visual->>'boneco') = 'FEMININO' AS feminina, j.posicao, j.ovr, j.habilidades, j.inscrito_em, j.especializacao, j.treino, j.canto,
                count(p.id) AS jogos, max(p.apito_inicial) AS ultimo
         FROM jogador j
         LEFT JOIN escalacao e ON e.jogador_id = j.id AND ${JOGOU}
         LEFT JOIN partida p ON p.id = e.partida_id
           AND p.rodada_id IN (SELECT id FROM rodada WHERE temporada_id = $2)
         WHERE j.time_id = $1 AND NOT j.banido AND j.inscrito_em <= $4
         GROUP BY j.id, j.username, j.apelido, j.numero, j.itens, j.visual, j.posicao, j.ovr, j.habilidades, j.inscrito_em, j.especializacao, j.treino, j.canto)
       SELECT b.id::text AS id, b.username, b.apelido, b.numero, b.itens, b.feminina, b.posicao, b.ovr, b.habilidades, b.inscrito_em, b.especializacao,
              -- O foco de Treino só vale até a T3; na T4 o Treino é o mini-jogo (ADR-0159).
              CASE WHEN (SELECT numero FROM temporada WHERE id = $2) >= 4 THEN NULL ELSE b.treino END AS treino, b.canto,
              b.jogos, b.ultimo,
              (SELECT count(*) FROM partida q JOIN rodada r ON r.id = q.rodada_id
               WHERE r.temporada_id = $2 AND (q.mandante_id = $1 OR q.visitante_id = $1)
                 AND q.status <> 'PENDENTE' AND q.apito_inicial < $3
                 AND q.apito_inicial - interval '${CORTE_MINUTOS} minutes' >= b.inscrito_em
                 AND (b.ultimo IS NULL OR q.apito_inicial > b.ultimo)) AS fora
       FROM base b`,
      [o.time, o.temporadaId, o.corte.toISOString(), inscritosAte.toISOString()],
    )
  ).rows;
}

/** Partidas Fora (ADR-0043) de cada Jogador do Time até a próxima Partida: a mesma conta do rodízio, para o painel. */
export async function partidasFora(b: Banco, partida: { id: number; apito: Date }, time: TimeId): Promise<Map<string, number>> {
  const temporadaId = (await b.query<{ id: number }>(`SELECT r.temporada_id AS id FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE p.id = $1`, [partida.id])).rows[0]!.id;
  const corte = new Date(partida.apito.getTime() - CORTE_MINUTOS * 60_000);
  return new Map((await lerDisponiveis(b, { time, temporadaId, corte }, corte)).map((d) => [d.id, Number(d.fora)]));
}

export async function montarEscalacao(
  banco: Banco,
  o: {
    time: TimeId;
    temporadaId: number;
    corte: Date;
    craque?: string | null;
    t2?: RegrasDaEscalacao;
    resenha?: ReadonlySet<string>;
    bonusT1?: ReadonlySet<string>;
    classico?: boolean;
    /** Mata-mata (ADR-0057): só entra quem se inscreveu até aqui. Sem isso, até o Corte. */
    inscritosAte?: Date;
  },
): Promise<EscalacaoMontada> {
  const inscritosAte = o.inscritosAte && o.inscritosAte < o.corte ? o.inscritosAte : o.corte;
  const disponiveis = (
    await lerDisponiveis(banco, o, inscritosAte)
  ).map(
    (r): Disponivel => ({
      id: r.id,
      username: r.username,
      apelido: r.apelido,
      numero: r.numero,
      itens: lerItens(r.itens),
      feminina: r.feminina === true,
      posicao: r.posicao as Posicao,
      ovr: r.ovr,
      habilidades: habilidadesDe(r.posicao as Posicao, r.ovr, r.habilidades as Habilidades | string | null),
      jogos: Number(r.jogos),
      ultimo: r.ultimo ? new Date(r.ultimo) : null,
      inscritoEm: new Date(r.inscrito_em),
      fora: Number(r.fora),
      ...(o.t2 ? { especializacao: r.especializacao as Especializacao | null, treino: r.treino as HabilidadeId | null, canto: r.canto } : {}),
    }),
  ).filter((d) => !o.t2?.suspensos.has(d.id));

  // Limite de Partidas Fora (ADR-0043): acima da Presença (ADR-0131), logo depois do Craque.
  const limite = new Set(disponiveis.filter((d) => (d.fora ?? 0) >= LIMITE_FORA).map((d) => d.id));
  // Prioridade no rodízio, mesmo nível: na T2, Presença sempre e Resenha só no Clássico (ADR-0039).
  const prioridade = new Set([
    ...(o.classico ? (o.resenha ?? []) : []),
    ...(o.t2?.confirmados ?? []),
    ...(o.t2?.cortados ?? []),
  ]);
  const porPosicao = new Map<Posicao, Disponivel[]>();
  for (const d of disponiveis) porPosicao.set(d.posicao, [...(porPosicao.get(d.posicao) ?? []), d]);
  // Fixados (ADR-0111) primeiro, mesmo sem Presença; o resto segue o rodízio.
  const fixados = o.t2?.fixados ?? new Set<string>();
  const comFixados = (a: Disponivel, b: Disponivel) => Number(fixados.has(b.id)) - Number(fixados.has(a.id)) || ordemDoRodizio(a, b, o.craque ?? null, prioridade, limite);
  for (const lista of porPosicao.values()) lista.sort(comFixados);
  const resenha = o.resenha ?? new Set<string>();
  const bonusT1 = o.bonusT1 ?? new Set<string>();

  // T2 (ADR-0044): as vagas vêm da Formação; na T1, a FORMACAO fixa (2-2-2), como sempre.
  const formacao = o.t2 ? (o.t2.formacao ?? FORMACAO_PADRAO) : null;
  const vagas: readonly Posicao[] = formacao ? posicoesDaFormacao(formacao) : FORMACAO;
  // Quem o 2-2-2 teria posto em campo, para saber quem a Formação cortou.
  const noPadrao = new Set(
    (['GOL', 'ZAG', 'MEI', 'ATA'] as const).flatMap((p) => (porPosicao.get(p) ?? []).slice(0, VAGAS_DA_FORMACAO[FORMACAO_PADRAO][p]).map((d) => d.id)),
  );

  const escolhidos: (Disponivel | null)[] = vagas.map((posicao) => porPosicao.get(posicao)?.shift() ?? null);
  // Vaga sem inscrito da Posição: na T2, quem sobrou de outra Posição joga fora de posição.
  const foraDePosicao = new Set<number>();
  if (formacao) {
    vagas.forEach((posicao, lugar) => {
      if (escolhidos[lugar]) return;
      for (const origem of QUEM_COBRE[posicao]) {
        const d = porPosicao.get(origem)?.shift();
        if (d) {
          escolhidos[lugar] = d;
          foraDePosicao.add(lugar);
          return;
        }
      }
    });
  }

  const jogadores: Escalacao['jogadores'][number][] = [];
  const nomes: (string | null)[] = [];
  const apelidos: (string | null)[] = [];
  const numeros: (number | null)[] = [];
  const itens: (ItensEquipados | null)[] = [];
  const femininas: boolean[] = [];
  vagas.forEach((posicao, lugar) => {
    const proximo = escolhidos[lugar];
    const fora = foraDePosicao.has(lugar);
    jogadores.push(
      proximo
        ? {
            jogadorId: proximo.id,
            posicao,
            // Fora de posição, o OVR sai pelos pesos da vaga (ADR-0044).
            ovr: fora ? ovrDasHabilidades(posicao, proximo.habilidades) : proximo.ovr,
            habilidades: proximo.habilidades,
            ...(fora ? { posicaoDeOrigem: proximo.posicao } : {}),
            ...(proximo.especializacao && !fora ? { especializacao: proximo.especializacao } : {}),
            ...(proximo.treino ? { treino: proximo.treino } : {}),
            ...(proximo.canto ? { canto: proximo.canto } : {}),
            ...(resenha.has(proximo.id) ? { resenha: true } : {}),
            ...(bonusT1.has(proximo.id) ? { bonusT1: true } : {}),
          }
        : { jogadorId: null, posicao, ovr: OVR_BASE, habilidades: habilidadesDoPerfil(posicao, OVR_BASE) },
    );
    nomes.push(proximo ? `@${proximo.username}` : null);
    apelidos.push(proximo?.apelido ?? null);
    numeros.push(proximo?.numero ?? null);
    itens.push(proximo?.itens ?? null);
    femininas.push(proximo?.feminina ?? false);
  });
  const emCampo = new Set(escolhidos.flatMap((d) => (d ? [d.id] : [])));
  const cortados = formacao ? [...noPadrao].filter((id) => !emCampo.has(id)) : [];
  // Banco (T2, ADR-0061): todos que sobraram da Escalação, na ordem da fila do rodízio.
  const reservas = formacao
    ? (['GOL', 'ZAG', 'MEI', 'ATA'] as const).flatMap((p) => porPosicao.get(p) ?? []).sort((a, b) => ordemDoRodizio(a, b, o.craque ?? null, prioridade, limite))
    : [];
  const doBanco = reservas.map((r) => ({
    jogadorId: r.id,
    posicao: r.posicao,
    ovr: r.ovr,
    habilidades: r.habilidades,
    ...(r.especializacao ? { especializacao: r.especializacao } : {}),
    ...(r.treino ? { treino: r.treino } : {}),
    ...(r.canto ? { canto: r.canto } : {}),
    ...(resenha.has(r.id) ? { resenha: true } : {}),
    ...(bonusT1.has(r.id) ? { bonusT1: true } : {}),
  }));
  return {
    escalacao: { time: o.time, jogadores, ...(doBanco.length ? { banco: doBanco } : {}) },
    nomes,
    apelidos,
    numeros,
    itens,
    femininas,
    ...(formacao ? { cortados } : {}),
    ...(doBanco.length ? { nomesDoBanco: reservas.map((r) => `@${r.username}`), apelidosDoBanco: reservas.map((r) => r.apelido ?? null), numerosDoBanco: reservas.map((r) => r.numero ?? null), itensDoBanco: reservas.map((r) => r.itens ?? null), femininasDoBanco: reservas.map((r) => r.feminina ?? false) } : {}),
  };
}

/**
 * Formação (ADR-0044): quem a Formação cortou no último jogo escalado do Time antes desta
 * Partida. Ganha prioridade no rodízio (uma vez: no jogo seguinte já não conta).
 */
export async function cortadosNoJogoAnterior(b: Banco, time: TimeId, partidaId: number, apito: Date): Promise<Set<string>> {
  const anterior = (
    await b.query<{ id: number }>(
      `SELECT id FROM partida WHERE (mandante_id = $1 OR visitante_id = $1) AND id <> $2 AND status <> 'PENDENTE' AND apito_inicial < $3
       ORDER BY apito_inicial DESC LIMIT 1`,
      [time, partidaId, apito.toISOString()],
    )
  ).rows[0];
  if (!anterior) return new Set();
  const linhas = (
    await b.query<{ id: string }>(
      `SELECT c.jogador_id::text AS id FROM corte_da_formacao c JOIN jogador j ON j.id = c.jogador_id WHERE c.partida_id = $1 AND j.time_id = $2`,
      [anterior.id, time],
    )
  ).rows;
  return new Set(linhas.map((l) => l.id));
}

/**
 * Resenha (ADRs 0034 e 0039): os Jogadores do Time que comentaram, até o Corte, no Reels do
 * último jogo do Time que foi ao ar antes desta Partida. Qualquer comentário vale, e um basta.
 * Dá evolução mais rápida para quem é escalado e, no Clássico da T2, prioridade no rodízio.
 */
export async function comResenha(b: Banco, time: TimeId, apito: Date, corte: Date): Promise<Set<string>> {
  const linhas = (
    await b.query<{ id: string }>(
      `SELECT j.id::text AS id FROM jogador j
       WHERE j.time_id = $1 AND EXISTS (
         SELECT 1 FROM comando c
         WHERE c.ig_user_id = j.ig_user_id AND c.comentado_em <= $3
           AND c.ig_media_id = (
             SELECT p.ig_media_id FROM partida p
             WHERE (p.mandante_id = $1 OR p.visitante_id = $1) AND p.ig_media_id IS NOT NULL AND p.apito_inicial < $2
             ORDER BY p.apito_inicial DESC LIMIT 1))`,
      [time, apito.toISOString(), corte.toISOString()],
    )
  ).rows;
  return new Set(linhas.map((l) => l.id));
}

export interface ReservaEscalada {
  nome: string | null;
  apelido: string | null;
  numero: number | null;
  itens?: ItensEquipados | null;
  feminina?: boolean;
}

export interface PartidaEscalada {
  partidaId: number;
  escalacoes: { mandante: Escalacao; visitante: Escalacao };
  nomes: { mandante: (string | null)[]; visitante: (string | null)[] };
  apelidos: { mandante: (string | null)[]; visitante: (string | null)[] };
  /** Número da camisa de cada lugar na hora da Escalação (ADR-0075); null = camisa lisa. */
  numeros: { mandante: (number | null)[]; visitante: (number | null)[] };
  /** Itens equipados de cada lugar na hora da Escalação (ADR-0101). */
  itens: { mandante: (ItensEquipados | null)[]; visitante: (ItensEquipados | null)[] };
  /** Boneco feminino de cada lugar na hora da Escalação (ADR-0156). */
  femininas?: { mandante: boolean[]; visitante: boolean[] };
  /** Banco (T2, ADR-0061): @, apelido e número de cada reserva, na ordem do Banco. */
  banco?: { mandante: ReservaEscalada[]; visitante: ReservaEscalada[] };
}

/**
 * Escala as duas equipes de uma Partida e grava em `escalacao` (status → ESCALADA).
 * Se a Partida já foi escalada, devolve a Escalação gravada: reexecutar retoma de onde parou.
 */
/**
 * Mata-mata (ADR-0057): só joga quem já podia jogar o último jogo do Time na Fase de Liga,
 * isto é, quem se inscreveu até o Corte desse jogo. Quem entra depois fica no Elenco e estreia
 * na próxima Temporada. Sem jogo na Fase de Liga, null (vale só o Corte da Partida).
 */
/** Até quando a inscrição vale para a Copa (ADR-0088): o fechamento da Janela, no Corte do primeiro jogo dela. */
export async function fimDaInscricaoNaCopa(b: Banco, temporadaId: number): Promise<Date | null> {
  const r = (
    await b.query<{ apito: string | Date | null }>(
      `SELECT min(p.apito_inicial) AS apito FROM partida p JOIN rodada r ON r.id = p.rodada_id WHERE r.temporada_id = $1 AND p.copa_etapa IS NOT NULL AND p.copa_etapa NOT IN ('SUPERCOPA', 'MUNDIAL')`,
      [temporadaId],
    )
  ).rows[0];
  return r?.apito ? new Date(new Date(r.apito).getTime() - CORTE_MINUTOS * 60_000) : null;
}

export async function fimDaInscricaoNoMataMata(b: Banco, temporadaId: number, time: TimeId): Promise<Date | null> {
  const r = (
    await b.query<{ apito: string | Date | null }>(
      `SELECT max(p.apito_inicial) AS apito FROM partida p JOIN rodada r ON r.id = p.rodada_id
       WHERE r.temporada_id = $1 AND r.fase = 'LIGA' AND (p.mandante_id = $2 OR p.visitante_id = $2)`,
      [temporadaId, time],
    )
  ).rows[0];
  return r?.apito ? new Date(new Date(r.apito).getTime() - CORTE_MINUTOS * 60_000) : null;
}

/**
 * Até quando a inscrição vale para uma Partida: null na Fase de Liga (vale o Corte dela). A mesma
 * conta serve à Escalação e ao painel do Técnico, para ninguém fixar quem não pode jogar.
 */
export async function fimDaInscricaoNaPartida(b: Banco, p: { temporada_id: number; rodada: number; fase: 'LIGA' | 'MATA_MATA'; amistoso?: boolean }, time: TimeId): Promise<Date | null> {
  // Amistoso (ADR-0201): fora de Tabela, então o novato estreia nele, mesmo com o Time ainda na Copa ou no Mata-mata.
  if (p.amistoso) return null;
  if (p.fase !== 'MATA_MATA') return null;
  // Mundial da Mata (ADR-0211): como na Supercopa, só joga o Elenco do fim da Temporada anterior.
  if (ehRodadaDaSupercopa(p.rodada) || ehRodadaDoMundial(p.rodada)) return fimDaInscricaoNaSupercopa(b, p.temporada_id);
  return ehRodadaDaCopa(p.rodada) ? fimDaInscricaoNaCopa(b, p.temporada_id) : fimDaInscricaoNoMataMata(b, p.temporada_id, time);
}

/** O que a Escalação precisa saber da Partida. */
interface PartidaParaEscalar { mandante_id: TimeId; visitante_id: TimeId; apito_inicial: string | Date; status: string; temporada_id: number; numero: number; rodada: number; fase: 'LIGA' | 'MATA_MATA'; amistoso: boolean }

/**
 * As regras de uma Partida (Plano, Suspensão, Presença, Resenha, limites de Inscrição) e a função
 * que monta cada Time. Só lê: serve à Escalação de verdade e à escalação provável (ADR-0216).
 */
async function prepararEscalacao(b: Banco, partidaId: number, p: PartidaParaEscalar, times: readonly TimeId[], craque: string | null): Promise<{ planos: Awaited<ReturnType<typeof planosDaPartida>> | null; montar: (time: TimeId) => Promise<EscalacaoMontada> }> {
  const apito = new Date(p.apito_inicial);
  const corte = new Date(apito.getTime() - CORTE_MINUTOS * 60_000);
  // Formação (ADR-0044): escolhida até o Corte; quem ela cortou no jogo anterior tem prioridade.
  const formacoes = temRegrasT2(p.numero) ? await formacoesDaPartida(b, partidaId, p.mandante_id, p.visitante_id) : null;
  // T3 (ADR-0111): titulares fixados pelo Técnico (ou pelo Capitão).
  const planos = temRegrasT3(p.numero) ? await planosDaPartida(b, partidaId) : null;
  // Uma vez a cada 2 jogos (ADR-0111): quem foi fixado no jogo anterior entra pelo rodízio.
  for (const time of times) {
    const pl = planos?.get(time);
    if (!pl?.fixados.length) continue;
    const descanso = await fixadosNoJogoAnterior(b, time, partidaId);
    pl.fixados = pl.fixados.filter((id) => !descanso.has(id));
  }
  // T2: Suspensão e Presença entram na Escalação (ADRs 0021 e 0023).
  const regras = async (time: TimeId): Promise<RegrasDaEscalacao | undefined> => {
    if (!temRegrasT2(p.numero)) return undefined;
    const formacao = time === p.mandante_id ? formacoes?.mandante : formacoes?.visitante;
    return {
      suspensos: await suspensos(b, time, partidaId),
      confirmados: await confirmados(b, partidaId),
      ...(formacao ? { formacao } : {}),
      cortados: await cortadosNoJogoAnterior(b, time, partidaId, apito),
      ...(planos?.get(time)?.fixados.length ? { fixados: new Set(planos.get(time)!.fixados) } : {}),
    };
  };
  // Resenha (ADRs 0034 e 0039): a evolução vale nas duas Temporadas; a prioridade no rodízio, só no Clássico da T2.
  // Amistoso (ADR-0129): o Clássico fica só na tela, sem a prioridade da Resenha.
  const classico = temRegrasT2(p.numero) && !p.amistoso && ehClassico(p.mandante_id, p.visitante_id);
  // Bônus da Temporada 1 (ADR-0047): só nas primeiras Rodadas da Fase de Liga da T2.
  const bonusT1 = temBonusT1(p.numero, p.rodada, p.fase) ? await comSeloT1(b) : new Set<string>();
  // Onze em campo (T4, ADR-0148): 11 nas vagas da Formação de 11; sem Formação da T4, a 4-4-2.
  const onze = onzeEmCampo(p.numero);
  const montar = async (time: TimeId): Promise<EscalacaoMontada> => {
    const regrasDoTime = await regras(time);
    const resenha = await comResenha(b, time, apito, corte);
    // Mata-mata (ADR-0057): quem chegou depois do último jogo do Time na Fase de Liga estreia na próxima Temporada.
    // A Copa (ADR-0088): só joga quem se inscreveu até a Janela fechar; quem chega durante a Copa estreia na Liga.
    // A Supercopa (ADR-0118): só o Elenco da Final da Série A da Temporada anterior.
    const inscritosAte = await fimDaInscricaoNaPartida(b, p, time);
    const comum = { time, temporadaId: p.temporada_id, corte, craque, resenha, classico, ...(inscritosAte ? { inscritosAte } : {}) };
    if (onze && regrasDoTime) {
      const f = planos?.get(time)?.formacao;
      const { formacao: _f, ...resto } = regrasDoTime;
      return montarEscalacaoT4(b, { ...comum, regras: { ...resto, formacao: formacaoNaTemporada(f, p.numero) }, formacaoPadrao: formacaoPadraoDoOnze(p.numero), flexivel: temVagaFlexivel(p.numero) });
    }
    return montarEscalacao(b, { ...comum, bonusT1, ...(regrasDoTime ? { t2: regrasDoTime } : {}) });
  };
  return { planos, montar };
}

/** A escalação provável do Time (ADR-0216): titulares nas vagas da Formação e o Banco, na ordem da fila. */
export interface EscalacaoProvavelDoTime {
  titulares: { posicao: Posicao; jogadorId: string | null; ovr: number }[];
  banco: string[];
}

/**
 * Como a Escalação sairia se o Corte fosse agora (ADR-0216): a mesma conta de `escalarPartida`
 * (Craque, Partidas Fora, Presença, fixados...), sem gravar nada. null se a Partida já foi escalada.
 */
export async function provavelDaPartida(b: Banco, partidaId: number, time: TimeId): Promise<EscalacaoProvavelDoTime | null> {
  const p = (
    await b.query<PartidaParaEscalar & { rodada_id: number; serie: Serie }>(
      `SELECT p.mandante_id, p.visitante_id, p.apito_inicial, p.status, p.rodada_id, p.serie, r.temporada_id, t.numero, r.numero AS rodada, r.fase, p.amistoso
       FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id WHERE p.id = $1`,
      [partidaId],
    )
  ).rows[0];
  if (!p || p.status !== 'PENDENTE') return null;
  const craque = (await craqueDaVez(b, p))?.id ?? null;
  const { escalacao } = await (await prepararEscalacao(b, partidaId, p, [time], craque)).montar(time);
  return {
    titulares: escalacao.jogadores.map((j) => ({ posicao: j.posicao, jogadorId: j.jogadorId, ovr: j.ovr })),
    banco: (escalacao.banco ?? []).flatMap((j) => (j.jogadorId ? [j.jogadorId] : [])),
  };
}

export async function escalarPartida(banco: Banco, partidaId: number, o: { craque?: string | null; vinculos?: ReadonlySet<string> } = {}): Promise<PartidaEscalada> {
  return banco.transacao(async (b) => {
    const p = (
      await b.query<PartidaParaEscalar>(
        `SELECT p.mandante_id, p.visitante_id, p.apito_inicial, p.status, r.temporada_id, t.numero, r.numero AS rodada, r.fase, p.amistoso
         FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id WHERE p.id = $1 FOR UPDATE OF p`,
        [partidaId],
      )
    ).rows[0];
    if (!p) throw new Error(`Partida ${partidaId} não existe`);

    if (p.status !== 'PENDENTE') return lerEscalacao(b, partidaId, p.mandante_id, p.visitante_id);

    const { planos, montar } = await prepararEscalacao(b, partidaId, p, [p.mandante_id, p.visitante_id], o.craque ?? null);
    // A hora de verdade, antes de ler os Jogadores: o Treino feito depois dela entra à parte (ADR-0242).
    await b.query(`UPDATE partida SET escalada_em = clock_timestamp() WHERE id = $1`, [partidaId]);
    const mandante = await montar(p.mandante_id);
    const visitante = await montar(p.visitante_id);
    for (const m of [mandante, visitante]) {
      for (const [lugar, j] of m.escalacao.jogadores.entries()) {
        await b.query(
          `INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes, habilidades_antes, apelido, especializacao, treino, canto, resenha, posicao_de_origem, bonus_t1, numero, itens, feminina) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
          [partidaId, m.escalacao.time, lugar, j.jogadorId, j.posicao, j.ovr, JSON.stringify(j.habilidades), m.apelidos[lugar] ?? null, j.especializacao ?? null, j.treino ?? null, j.canto ?? null, j.resenha ?? false, j.posicaoDeOrigem ?? null, j.bonusT1 ?? false, m.numeros[lugar] ?? null, jsonDosItens(m.itens[lugar]), temBoneco(p.numero) && (m.femininas?.[lugar] ?? false)],
        );
      }
      // Banco (ADR-0061): nos lugares depois dos titulares, marcados como reserva.
      for (const [k, j] of (m.escalacao.banco ?? []).entries()) {
        const lugar = m.escalacao.jogadores.length + k;
        await b.query(
          `INSERT INTO escalacao (partida_id, time_id, lugar, jogador_id, posicao, ovr_antes, habilidades_antes, apelido, especializacao, treino, canto, resenha, bonus_t1, reserva, numero, itens, feminina) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true, $14, $15, $16)`,
          [partidaId, m.escalacao.time, lugar, j.jogadorId, j.posicao, j.ovr, JSON.stringify(j.habilidades), m.apelidosDoBanco?.[k] ?? null, j.especializacao ?? null, j.treino ?? null, j.canto ?? null, j.resenha ?? false, j.bonusT1 ?? false, m.numerosDoBanco?.[k] ?? null, jsonDosItens(m.itensDoBanco?.[k]), temBoneco(p.numero) && (m.femininasDoBanco?.[k] ?? false)],
        );
      }
      // Marca na Escalação quem entrou por ter sido fixado (a cartela mostra).
      const fixadosDoTime = planos?.get(m.escalacao.time)?.fixados ?? [];
      if (fixadosDoTime.length) await b.query(`UPDATE escalacao SET fixado = true WHERE partida_id = $1 AND time_id = $2 AND NOT reserva AND jogador_id::text = ANY($3)`, [partidaId, m.escalacao.time, fixadosDoTime]);
      for (const id of m.cortados ?? []) {
        await b.query(`INSERT INTO corte_da_formacao (partida_id, jogador_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [partidaId, id]);
      }
    }
    // T2: a faixa de Capitão fica com quem está em campo (ADR-0020).
    if (temRegrasT2(p.numero)) {
      for (const m of [mandante, visitante]) {
        const time = m.escalacao.time;
        const emCampo = new Set(m.escalacao.jogadores.map((j) => j.jogadorId).filter((id): id is string => id !== null));
        const c = await capitaoEmCampo(b, partidaId, time, emCampo, o.vinculos ?? new Set());
        if (c) await b.query(`UPDATE escalacao SET capitao = true WHERE partida_id = $1 AND time_id = $2 AND jogador_id = $3`, [partidaId, time, c]);
      }
    }
    // Técnico à beira do campo (ADR-0111): fica congelado na Escalação, com os Itens dele.
    if (temRegrasT3(p.numero)) await congelarTecnicos(b, partidaId, [p.mandante_id, p.visitante_id], new Date(p.apito_inicial));
    // Uniforme montado (ADR-0153): o de cada Time na hora da Escalação.
    await congelarUniformes(b, partidaId, [p.mandante_id, p.visitante_id], p.numero);
    await b.query(`UPDATE partida SET status = 'ESCALADA' WHERE id = $1`, [partidaId]);
    const doBanco = (m: EscalacaoMontada) => (m.nomesDoBanco ?? []).map((nome, k) => ({ nome, apelido: m.apelidosDoBanco?.[k] ?? null, numero: m.numerosDoBanco?.[k] ?? null, itens: m.itensDoBanco?.[k] ?? null, feminina: temBoneco(p.numero) && (m.femininasDoBanco?.[k] ?? false) }));
    return {
      partidaId,
      escalacoes: { mandante: mandante.escalacao, visitante: visitante.escalacao },
      nomes: { mandante: mandante.nomes, visitante: visitante.nomes },
      apelidos: { mandante: mandante.apelidos, visitante: visitante.apelidos },
      numeros: { mandante: mandante.numeros, visitante: visitante.numeros },
      itens: { mandante: mandante.itens, visitante: visitante.itens },
      // Boneco feminino (ADR-0156): só a partir da T4.
      femininas: { mandante: (mandante.femininas ?? []).map((f) => temBoneco(p.numero) && f), visitante: (visitante.femininas ?? []).map((f) => temBoneco(p.numero) && f) },
      ...(mandante.nomesDoBanco || visitante.nomesDoBanco ? { banco: { mandante: doBanco(mandante), visitante: doBanco(visitante) } } : {}),
    };
  });
}

async function lerEscalacao(b: Banco, partidaId: number, mandante: TimeId, visitante: TimeId): Promise<PartidaEscalada> {
  const linhas = (
    await b.query<{ time_id: TimeId; jogador_id: string | null; posicao: Posicao; ovr_antes: number; habilidades_antes: Habilidades | string | null; username: string | null; apelido: string | null; numero: number | null; itens: ItensEquipados | string | null; feminina: boolean | null; especializacao: Especializacao | null; treino: HabilidadeId | null; canto: Canto | null; resenha: boolean; posicao_de_origem: Posicao | null; bonus_t1: boolean; reserva: boolean }>(
      `SELECT e.time_id, e.jogador_id::text AS jogador_id, e.posicao, e.ovr_antes, e.habilidades_antes, j.username, e.apelido, e.numero, e.itens, e.feminina, e.especializacao, e.treino, e.canto, e.resenha, e.posicao_de_origem, e.bonus_t1, e.reserva
       FROM escalacao e LEFT JOIN jogador_todos j ON j.id = e.jogador_id
       WHERE e.partida_id = $1 ORDER BY e.lugar`,
      [partidaId],
    )
  ).rows;
  const jogadorDaLinha = (l: (typeof linhas)[number]) => ({
    jogadorId: l.jogador_id,
    posicao: l.posicao,
    ovr: l.ovr_antes,
    habilidades: habilidadesDe(l.posicao, l.ovr_antes, l.habilidades_antes),
    ...(l.especializacao ? { especializacao: l.especializacao } : {}),
    ...(l.treino ? { treino: l.treino } : {}),
    ...(l.canto ? { canto: l.canto } : {}),
    ...(l.resenha ? { resenha: true } : {}),
    ...(l.bonus_t1 ? { bonusT1: true } : {}),
    ...(l.posicao_de_origem ? { posicaoDeOrigem: l.posicao_de_origem } : {}),
  });
  const reservasDe = (time: TimeId) => linhas.filter((l) => l.time_id === time && l.reserva);
  const de = (time: TimeId) => {
    const minhas = linhas.filter((l) => l.time_id === time && !l.reserva);
    const reservas = reservasDe(time);
    return {
      escalacao: {
        time,
        ...(reservas.length ? { banco: reservas.map(jogadorDaLinha) } : {}),
        jogadores: minhas.map((l) => ({
          jogadorId: l.jogador_id,
          posicao: l.posicao,
          ovr: l.ovr_antes,
          habilidades: habilidadesDe(l.posicao, l.ovr_antes, l.habilidades_antes),
          ...(l.especializacao ? { especializacao: l.especializacao } : {}),
          ...(l.treino ? { treino: l.treino } : {}),
          ...(l.canto ? { canto: l.canto } : {}),
          ...(l.resenha ? { resenha: true } : {}),
          ...(l.bonus_t1 ? { bonusT1: true } : {}),
          ...(l.posicao_de_origem ? { posicaoDeOrigem: l.posicao_de_origem } : {}),
        })),
      } as Escalacao,
      nomes: minhas.map((l) => (l.username ? `@${l.username}` : null)),
      apelidos: minhas.map((l) => l.apelido ?? null),
      numeros: minhas.map((l) => l.numero ?? null),
      itens: minhas.map((l) => lerItens(l.itens)),
      femininas: minhas.map((l) => l.feminina === true),
    };
  };
  const m = de(mandante);
  const v = de(visitante);
  const nomesDoBanco = (time: TimeId) => reservasDe(time).map((l) => ({ nome: l.username ? `@${l.username}` : null, apelido: l.apelido ?? null, numero: l.numero ?? null, itens: lerItens(l.itens), feminina: l.feminina === true }));
  const comBanco = reservasDe(mandante).length || reservasDe(visitante).length;
  return {
    partidaId,
    escalacoes: { mandante: m.escalacao, visitante: v.escalacao },
    nomes: { mandante: m.nomes, visitante: v.nomes },
    apelidos: { mandante: m.apelidos, visitante: v.apelidos },
    numeros: { mandante: m.numeros, visitante: v.numeros },
    itens: { mandante: m.itens, visitante: v.itens },
    femininas: { mandante: m.femininas, visitante: v.femininas },
    ...(comBanco ? { banco: { mandante: nomesDoBanco(mandante), visitante: nomesDoBanco(visitante) } } : {}),
  };
}

/** Itens do banco (jsonb chega como objeto ou texto); vazio ou inválido vira null. */
export function lerItens(v: ItensEquipados | string | null | undefined): ItensEquipados | null {
  const x = typeof v === 'string' ? (JSON.parse(v) as unknown) : v;
  return itensValidos(x) && Object.keys(x).length ? x : null;
}
const jsonDosItens = (v: ItensEquipados | null | undefined) => (v && Object.keys(v).length ? JSON.stringify(v) : null);
