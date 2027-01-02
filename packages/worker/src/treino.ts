/**
 * Treino jogável (ADR-0159): começar e concluir a sessão do mini-jogo, pelo Vínculo.
 * A semente sai daqui; a nota e o ganho são recalculados pelos tempos dos toques. Só a primeira
 * sessão concluída de cada dia (meia-noite de Brasília) vale e sobe a Habilidade.
 */
import {
  HABILIDADES_DO_TREINO,
  CONQUISTA_POR_CODIGO,
  DIAS_DO_TREINO_DE_OURO,
  HABILIDADES_T4,
  premioDaConquista,
  temBonusDeOuro,
  avaliarSessao,
  conferirToques,
  diaDoTreino,
  ganhoDoTreino,
  habilidadesNaViradaT4,
  montarSessao,
  ovrT4,
  sequenciaDeDias,
  treinoJogavel,
  HABILIDADE_MAX,
  type Habilidades,
  type HabilidadeT4,
  type HabilidadesT4,
  type NotaDoTreino,
  type Posicao,
  type PosicaoT4,
  type ResultadoDoToque,
  type SessaoDoTreino,
} from '@liga/shared';
import type { Banco } from './banco.js';
import { lancar } from './carteira.js';
import { habilidadesDe } from './regras.js';

export { DIAS_DO_TREINO_DE_OURO };
/** Sessão aberta há mais de 10 minutos não é aceita. */
export const VALIDADE_DA_SESSAO_MS = 10 * 60_000;

export type ComecoDoTreino =
  | { ok: true; sessaoId: string; vale: boolean; sessao: SessaoDoTreino; valor: number }
  | { ok: false; mensagem: string };

export type FimDoTreino =
  | { ok: true; vale: boolean; toques: ResultadoDoToque[]; nota: NotaDoTreino; ganho: number; antes: number; depois: number; sequencia: number; bonus: boolean; dia: string }
  | { ok: false; mensagem: string };

interface LinhaDoJogador {
  posicao: PosicaoT4;
  ovr: number;
  habilidades: HabilidadesT4 | string | null;
  banido: boolean;
}

/**
 * A Temporada mais nova, mesmo encerrada: entre o fim de uma e a criação da próxima, o Treino
 * segue aberto (ADR-0235).
 */
async function temporadaDoTreino(b: Banco): Promise<number | null> {
  const t = (await b.query<{ numero: number }>(`SELECT max(numero) AS numero FROM temporada`)).rows[0];
  return t?.numero ?? null;
}

/** Habilidades do Jogador com as 8 da T4 (quem ainda não passou pela virada é convertido). */
export function habilidadesDoTreino(posicao: PosicaoT4, ovr: number, gravadas: HabilidadesT4 | string | null): HabilidadesT4 {
  const h = (typeof gravadas === 'string' ? JSON.parse(gravadas) : gravadas) as Partial<HabilidadesT4> | null;
  if (h && HABILIDADES_T4.every((k) => typeof h[k] === 'number')) return h as HabilidadesT4;
  const antigas = habilidadesDe(posicao as Posicao, ovr, (h as never) ?? null);
  return habilidadesNaViradaT4(posicao as Posicao, antigas, ovr);
}

async function jogador(b: Banco, jogadorId: string): Promise<LinhaDoJogador | null> {
  return (await b.query<LinhaDoJogador>(`SELECT posicao, ovr, habilidades, banido FROM jogador WHERE id = $1`, [jogadorId])).rows[0] ?? null;
}

async function jaValeuHoje(b: Banco, jogadorId: string, dia: string): Promise<boolean> {
  return (await b.query(`SELECT 1 FROM treino_sessao WHERE jogador_id = $1 AND dia = $2 AND vale AND concluida_em IS NOT NULL`, [jogadorId, dia])).rows.length > 0;
}

export async function comecarTreino(b: Banco, jogadorId: string, habilidade: string, agora: Date, semente = Math.floor(Math.random() * 2 ** 31)): Promise<ComecoDoTreino> {
  const temporada = await temporadaDoTreino(b);
  if (temporada === null || !treinoJogavel(temporada)) return { ok: false, mensagem: 'O Treino abre na Pré-temporada da T4.' };
  if (!(HABILIDADES_DO_TREINO as readonly string[]).includes(habilidade)) return { ok: false, mensagem: 'Habilidade desconhecida.' };
  const j = await jogador(b, jogadorId);
  if (!j || j.banido) return { ok: false, mensagem: 'Só Jogador da Liga treina.' };
  const h = habilidadesDoTreino(j.posicao, j.ovr, j.habilidades);
  const valor = h[habilidade as HabilidadeT4];
  const dia = diaDoTreino(agora);
  const vale = !(await jaValeuHoje(b, jogadorId, dia));
  const r = await b.query<{ id: string }>(
    `INSERT INTO treino_sessao (jogador_id, dia, habilidade, valor_antes, semente, vale, iniciada_em) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id::text AS id`,
    [jogadorId, dia, habilidade, valor, semente, vale, agora.toISOString()],
  );
  return { ok: true, sessaoId: r.rows[0]!.id, vale, sessao: montarSessao(habilidade as HabilidadeT4, valor, semente), valor };
}

export async function concluirTreino(b: Banco, jogadorId: string, sessaoId: string, tempos: unknown, agora: Date): Promise<FimDoTreino> {
  return b.transacao(async (t) => {
    const s = (
      await t.query<{ habilidade: HabilidadeT4; valor_antes: string; semente: string; vale: boolean; iniciada_em: Date | string; concluida_em: Date | null; dia: Date | string }>(
        `SELECT habilidade, valor_antes, semente, vale, iniciada_em, concluida_em, dia FROM treino_sessao WHERE id = $1 AND jogador_id = $2 FOR UPDATE`,
        [sessaoId, jogadorId],
      )
    ).rows[0];
    if (!s) return { ok: false, mensagem: 'Sessão de Treino não encontrada.' };
    if (s.concluida_em) return { ok: false, mensagem: 'Essa sessão já foi concluída.' };
    const duracao = agora.getTime() - new Date(s.iniciada_em).getTime();
    if (duracao > VALIDADE_DA_SESSAO_MS) return { ok: false, mensagem: 'A sessão expirou. Comece outro Treino.' };
    const sessao = montarSessao(s.habilidade, Number(s.valor_antes), Number(s.semente));
    const lista = Array.isArray(tempos) ? (tempos as number[]) : [];
    const erro = conferirToques(sessao, lista, duracao);
    if (erro) return { ok: false, mensagem: erro === 'QUANTIDADE' ? 'Toques incompletos.' : 'Toques rápidos demais para valer.' };
    const { toques, nota } = avaliarSessao(sessao, lista);
    const dia = typeof s.dia === 'string' ? s.dia.slice(0, 10) : s.dia.toISOString().slice(0, 10);
    // Outra sessão que vale pode ter sido concluída entre começar e concluir esta.
    const vale = s.vale && !(await jaValeuHoje(t, jogadorId, dia));
    let antes = Number(s.valor_antes);
    let depois = antes;
    let ganho = 0;
    let bonus = false;
    const hoje = diaDoTreino(agora);
    // Sequência de Ouro contando esta sessão (abaixo de Ouro zera).
    const ouros = vale && nota === 'OURO' ? sequenciaDeDias([...(await diasComTreino(t, jogadorId, 'OURO')), dia], dia, await diasComTreino(t, jogadorId)) : 0;
    if (vale) {
      const j = (await t.query<LinhaDoJogador>(`SELECT posicao, ovr, habilidades, banido FROM jogador WHERE id = $1 FOR UPDATE`, [jogadorId])).rows[0];
      if (!j || j.banido) return { ok: false, mensagem: 'Só Jogador da Liga treina.' };
      const h = habilidadesDoTreino(j.posicao, j.ovr, j.habilidades);
      antes = h[s.habilidade];
      bonus = temBonusDeOuro(ouros);
      ganho = ganhoDoTreino(nota, antes, bonus);
      depois = Math.round((antes + ganho) * 10) / 10;
      const novas = { ...h, [s.habilidade]: depois };
      await t.query(`UPDATE jogador SET habilidades = $2, ovr = $3 WHERE id = $1`, [jogadorId, JSON.stringify(novas), ovrT4(j.posicao, novas)]);
    }
    await t.query(
      `UPDATE treino_sessao SET concluida_em = $2, tempos = $3, toques = $4, nota = $5, ganho = $6, vale = $7 WHERE id = $1`,
      [sessaoId, agora.toISOString(), JSON.stringify(lista), JSON.stringify(toques), nota, ganho, vale],
    );
    const sequencia = sequenciaDeDias(await diasComTreino(t, jogadorId), hoje);
    // Conquista "Treino de ouro" (7 dias seguidos com Ouro): paga uma vez só (ADR-0195).
    if (ouros >= DIAS_DO_TREINO_DE_OURO) {
      const temporada = (await temporadaDoTreino(t)) ?? 0;
      const nova = await t.query(`INSERT INTO conquista (jogador_id, codigo, partida_id, temporada, pagou, em) VALUES ($1, 'TREINO_DE_OURO', NULL, $2, true, $3) ON CONFLICT DO NOTHING RETURNING codigo`, [jogadorId, temporada, agora.toISOString()]);
      if (nova.rows.length) {
        const q = CONQUISTA_POR_CODIGO.get('TREINO_DE_OURO')!;
        await lancar(t, { jogadorId, tipo: 'CONQUISTA', referencia: q.codigo, valor: premioDaConquista(q), descricao: `Conquista: ${q.nome}`, visivelEm: agora });
      }
    }
    return { ok: true, vale, toques, nota, ganho, antes, depois, sequencia, bonus, dia };
  });
}

/** Um Treino que valeu, com a hora em que terminou. */
export interface GanhoDeTreino {
  habilidade: HabilidadeT4;
  ganho: number;
  em: Date;
}

/** Treinos que valeram e terminaram depois de `desde`, por Jogador (ADR-0242). */
export async function ganhosDeTreinoDesde(b: Banco, desde: Date, jogadores?: readonly string[]): Promise<Map<string, GanhoDeTreino[]>> {
  const linhas = (
    await b.query<{ jogador_id: string; habilidade: HabilidadeT4; ganho: string; concluida_em: Date | string }>(
      `SELECT jogador_id::text AS jogador_id, habilidade, ganho, concluida_em FROM treino_sessao
       WHERE vale AND concluida_em > $1 ${jogadores ? 'AND jogador_id = ANY($2::bigint[])' : ''} ORDER BY concluida_em`,
      jogadores ? [desde.toISOString(), jogadores] : [desde.toISOString()],
    )
  ).rows;
  const por = new Map<string, GanhoDeTreino[]>();
  for (const l of linhas) por.set(l.jogador_id, [...(por.get(l.jogador_id) ?? []), { habilidade: l.habilidade, ganho: Number(l.ganho), em: new Date(l.concluida_em) }]);
  return por;
}

/** As Habilidades com os ganhos de Treino somados, sem passar do máximo. */
export function comGanhosDeTreino<H extends Habilidades | HabilidadesT4>(h: H, ganhos: readonly Pick<GanhoDeTreino, 'habilidade' | 'ganho'>[]): H {
  const novas = { ...h } as Record<string, number>;
  for (const g of ganhos) {
    const v = novas[g.habilidade];
    if (typeof v === 'number') novas[g.habilidade] = Math.min(HABILIDADE_MAX, Math.round((v + g.ganho) * 10) / 10);
  }
  return novas as unknown as H;
}

async function diasComTreino(b: Banco, jogadorId: string, nota?: NotaDoTreino): Promise<string[]> {
  return (
    await b.query<{ dia: string }>(
      `SELECT to_char(dia, 'YYYY-MM-DD') AS dia FROM treino_sessao WHERE jogador_id = $1 AND vale AND concluida_em IS NOT NULL ${nota ? 'AND nota = $2' : ''}`,
      nota ? [jogadorId, nota] : [jogadorId],
    )
  ).rows.map((r) => r.dia);
}

/** Para a Carreira: as sessões que valeram (mais novas primeiro), a sequência e se já treinou hoje. */
export async function treinosDoJogador(b: Banco, jogadorId: string, agora: Date): Promise<{
  sessoes: { dia: string; habilidade: HabilidadeT4; nota: NotaDoTreino; ganho: number }[];
  sequencia: number;
  sequenciaDeOuro: number;
  treinouHoje: boolean;
}> {
  const sessoes = (
    await b.query<{ dia: string; habilidade: HabilidadeT4; nota: NotaDoTreino; ganho: string }>(
      `SELECT to_char(dia, 'YYYY-MM-DD') AS dia, habilidade, nota, ganho FROM treino_sessao
       WHERE jogador_id = $1 AND vale AND concluida_em IS NOT NULL ORDER BY dia DESC`,
      [jogadorId],
    )
  ).rows.map((r) => ({ ...r, ganho: Number(r.ganho) }));
  const hoje = diaDoTreino(agora);
  return {
    sessoes,
    sequencia: sequenciaDeDias(sessoes.map((s) => s.dia), hoje),
    sequenciaDeOuro: sequenciaDeDias(sessoes.filter((s) => s.nota === 'OURO').map((s) => s.dia), hoje, sessoes.map((s) => s.dia)),
    treinouHoje: sessoes.some((s) => s.dia === hoje),
  };
}

/** O que a Carreira mostra do Treino (ADR-0159): sequência de dias e os últimos que valeram. */
export interface ResumoDoTreino {
  sequencia: number;
  ultimos: { dia: string; habilidade: HabilidadeT4; nota: NotaDoTreino; ganho: number }[];
}
export const TREINOS_NA_CARREIRA = 5;

/** Resumo de todos os Jogadores que já treinaram, numa consulta só (exportação do site). */
export async function resumoDosTreinos(b: Banco, agora: Date): Promise<Map<string, ResumoDoTreino>> {
  const linhas = (
    await b.query<{ jogador_id: string; dia: string; habilidade: HabilidadeT4; nota: NotaDoTreino; ganho: string }>(
      `SELECT jogador_id::text AS jogador_id, to_char(dia, 'YYYY-MM-DD') AS dia, habilidade, nota, ganho FROM treino_sessao
       WHERE vale AND concluida_em IS NOT NULL ORDER BY jogador_id, dia DESC`,
    )
  ).rows;
  const hoje = diaDoTreino(agora);
  const porJogador = new Map<string, typeof linhas>();
  for (const l of linhas) porJogador.set(l.jogador_id, [...(porJogador.get(l.jogador_id) ?? []), l]);
  return new Map(
    [...porJogador].map(([id, ls]) => [
      id,
      {
        sequencia: sequenciaDeDias(ls.map((l) => l.dia), hoje),
        ultimos: ls.slice(0, TREINOS_NA_CARREIRA).map((l) => ({ dia: l.dia, habilidade: l.habilidade, nota: l.nota, ganho: Number(l.ganho) })),
      },
    ]),
  );
}

/** Hora do Aviso "Hora do Treino" (Brasília): depois do último jogo do dia. */
export const HORA_DO_AVISO_DO_TREINO = 19;

/**
 * Aviso diário "Hora do Treino" (ADR-0159): só para quem ligou no aparelho e ainda não treinou
 * hoje. Um por pessoa e por dia, mesmo que o cron chame de novo.
 */
export async function avisarHoraDoTreino(b: Banco, agora: Date): Promise<number> {
  const temporada = await temporadaDoTreino(b);
  if (temporada === null || !treinoJogavel(temporada)) return 0;
  const hoje = diaDoTreino(agora);
  const ids = (
    await b.query<{ id: string }>(
      `SELECT DISTINCT a.jogador_id::text AS id FROM aviso_aparelho a
       WHERE a.aviso_treino AND a.jogador_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM treino_sessao t WHERE t.jogador_id = a.jogador_id AND t.dia = $1 AND t.vale AND t.concluida_em IS NOT NULL)
         AND NOT EXISTS (SELECT 1 FROM aviso_pessoal p WHERE p.jogador_id = a.jogador_id AND p.tipo = 'TREINO' AND (p.criado_em - interval '3 hours')::date = $1::date)`,
      [hoje],
    )
  ).rows.map((r) => r.id);
  // Direto na fila, com a hora do cron (o "uma vez por dia" conta por ela); a borda marca o envio.
  for (const id of ids) {
    await b.query(`INSERT INTO aviso_pessoal (jogador_id, tipo, titulo, corpo, url, criado_em) VALUES ($1, 'TREINO', $2, $3, $4, $5)`, [
      id,
      'Hora do Treino',
      'Seu Treino de hoje ainda vale: um minuto e a Habilidade sobe.',
      `#/jogador/${id}`,
      agora.toISOString(),
    ]);
  }
  return ids.length;
}
