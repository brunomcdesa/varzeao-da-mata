/**
 * Recupera quem saiu da Fila de espera porque a Temporada encerrou (ADR-0172): inscreve quem
 * ainda não é Jogador. Ordem: a Posição pedida (no Time pedido, depois em outro), a Posição
 * equivalente (idem) e, sem vaga em nenhuma, a Fila do Time pedido.
 */
import { LIMITE_POR_POSICAO_T4, type Posicao, type TimeId } from '@liga/shared';
import type { Banco } from './banco.js';
import { LIMITE_POR_POSICAO, inscreverDaFila, onzeAgora } from './coletar.js';
import { seriesAtivas } from './series.js';
import { entrarNaFila } from './tecnico.js';

/** O par vizinho do onze (LAT↔ZAG, VOL↔MEI, PON↔ATA). Goleiro não tem equivalente. */
const EQUIVALENTE: Readonly<Partial<Record<string, Posicao>>> = { ZAG: 'LAT', LAT: 'ZAG', VOL: 'MEI', MEI: 'VOL', PON: 'ATA', ATA: 'PON' } as Partial<Record<string, Posicao>>;

export type Recuperado = {
  username: string;
  pedido: { time: TimeId; posicao: Posicao };
  /** null = sem vaga: volta para a Fila. */
  destino: { time: TimeId; posicao: Posicao } | null;
  inscrito?: boolean;
};

export async function recuperarFila(b: Banco, o: { agora: Date; gravar: boolean }): Promise<Recuperado[]> {
  const temporada = (await b.query<{ id: number }>(`SELECT id FROM temporada WHERE status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO') ORDER BY status = 'EM_ANDAMENTO' DESC, numero LIMIT 1`)).rows[0];
  if (!temporada) throw new Error('Sem Temporada aberta: rode depois de a Pré-temporada começar.');

  // O último pedido de cada pessoa: se venceu com a Temporada e ela não é Jogador, recupera.
  const fila = (
    await b.query<{ id: number; ig_user_id: string; username: string; ref: string; time_id: TimeId; posicao: Posicao }>(
      `SELECT u.id, u.ig_user_id, u.username, u.ref, u.time_id, u.posicao
         FROM (SELECT DISTINCT ON (ig_user_id) * FROM fila_espera ORDER BY ig_user_id, entrou_em DESC, id DESC) u
         JOIN temporada t ON t.id = u.temporada_id
        WHERE u.status = 'SAIU' AND u.jogador_id IS NULL AND t.status = 'ENCERRADA'
          AND NOT EXISTS (SELECT 1 FROM jogador_todos j WHERE j.ig_user_id = u.ig_user_id OR lower(j.username) = lower(u.username))
        ORDER BY u.entrou_em, u.id`,
    )
  ).rows;

  const { series } = await seriesAtivas(b);
  const ativos: TimeId[] = [...series.A, ...series.B];
  const onze = await onzeAgora(b);
  const limites = (onze ? LIMITE_POR_POSICAO_T4 : LIMITE_POR_POSICAO) as Readonly<Record<string, number>>;

  const porVaga = new Map<string, number>();
  const porTime = new Map<string, number>();
  for (const r of (await b.query<{ time_id: TimeId; posicao: Posicao; n: string }>(`SELECT time_id, posicao, count(*) AS n FROM jogador WHERE NOT banido GROUP BY time_id, posicao`)).rows) {
    porVaga.set(`${r.time_id}:${r.posicao}`, Number(r.n));
    porTime.set(r.time_id, (porTime.get(r.time_id) ?? 0) + Number(r.n));
  }
  const na = (t: TimeId, p: Posicao) => porVaga.get(`${t}:${p}`) ?? 0;

  /** O Time pedido se tiver vaga; senão o com menos gente na Posição (e no Elenco). */
  const timeComVaga = (pedido: TimeId, p: Posicao): TimeId | undefined => {
    const livres = ativos.filter((t) => na(t, p) < (limites[p] ?? 0));
    if (livres.includes(pedido)) return pedido;
    return livres.sort((x, y) => na(x, p) - na(y, p) || (porTime.get(x) ?? 0) - (porTime.get(y) ?? 0) || x.localeCompare(y))[0];
  };

  const plano: Recuperado[] = [];
  for (const f of fila) {
    const equivalente = onze ? EQUIVALENTE[f.posicao] : undefined;
    let destino: Recuperado['destino'] = null;
    for (const posicao of equivalente ? [f.posicao, equivalente] : [f.posicao]) {
      const time = timeComVaga(f.time_id, posicao);
      if (time) {
        destino = { time, posicao };
        break;
      }
    }
    const item: Recuperado = { username: f.username, pedido: { time: f.time_id, posicao: f.posicao }, destino };
    plano.push(item);
    if (destino) {
      porVaga.set(`${destino.time}:${destino.posicao}`, na(destino.time, destino.posicao) + 1);
      porTime.set(destino.time, (porTime.get(destino.time) ?? 0) + 1);
    }
    if (!o.gravar) continue;
    if (!destino) {
      await entrarNaFila(b, { time: f.time_id, posicao: f.posicao, jogadorId: null, igUserId: f.ig_user_id, username: f.username, ref: f.ref, agora: o.agora, temporadaId: temporada.id });
      continue;
    }
    item.inscrito = !!(await inscreverDaFila(b, { igUserId: f.ig_user_id, username: f.username, ref: f.ref, ...destino }, o.agora));
    if (item.inscrito) await b.query(`UPDATE fila_espera SET status = 'CHAMADO' WHERE id = $1`, [f.id]);
  }
  return plano;
}

/** Tira alguém da Fila de espera a pedido (o site não tem como desistir). Null = não está em nenhuma Fila. */
export async function tirarDaFila(b: Banco, username: string, o: { gravar: boolean }): Promise<{ username: string; time: TimeId; posicao: Posicao } | null> {
  const f = (
    await b.query<{ id: string; username: string; time_id: TimeId; posicao: Posicao }>(
      `SELECT f.id::text AS id, f.username, f.time_id, f.posicao FROM fila_espera f LEFT JOIN jogador_todos j ON j.id = f.jogador_id
        WHERE f.status = 'ESPERANDO' AND lower(COALESCE(j.username, f.username)) = lower($1)`,
      [username.replace(/^@/, '').trim()],
    )
  ).rows;
  if (f.length > 1) throw new Error(`Há ${f.length} pessoas com esse @ na Fila.`);
  const x = f[0];
  if (!x) return null;
  if (o.gravar) await b.query(`UPDATE fila_espera SET status = 'SAIU' WHERE id = $1 AND status = 'ESPERANDO'`, [x.id]);
  return { username: x.username, time: x.time_id, posicao: x.posicao };
}
