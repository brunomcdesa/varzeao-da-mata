/**
 * Perfil do Time (ADR-0100): o Instagram que um Jogador criou para o Time e que o dono
 * reconheceu como oficial pela DM. Ganha link na página do Time e entra como colaborador
 * em todo Reels de Partida do Time. Roda pelo workflow `perfil-do-time` (ou
 * `pnpm liga perfil-do-time`); sem `gravar`, é a simulação.
 */
import type { TimeId } from '@liga/shared';
import type { Banco } from './banco.js';

/** @ do Instagram: letras, números, ponto e sublinhado, até 30 (regra do Instagram). */
const USUARIO_VALIDO = /^[a-z0-9._]{1,30}$/i;

export function limparUsuario(texto: string): string {
  return texto.trim().replace(/^@/, '').trim();
}

/** Os Perfis do Time oficiais, por Time. */
export async function perfisDosTimes(b: Banco): Promise<Map<TimeId, string>> {
  const linhas = (await b.query<{ time_id: TimeId; usuario: string }>(`SELECT time_id, usuario FROM perfil_do_time`)).rows;
  return new Map(linhas.map((l) => [l.time_id, l.usuario]));
}

/** Os colaboradores do Reels de uma Partida: o Perfil do Time de cada lado que tiver um. */
export function colaboradoresDaPartida(perfis: Map<TimeId, string>, mandante: TimeId, visitante: TimeId): string[] {
  return [perfis.get(mandante), perfis.get(visitante)].filter((u): u is string => !!u);
}

export interface ResultadoDoPerfil {
  time: TimeId;
  antes: string | null;
  depois: string | null;
  gravado: boolean;
}

/**
 * Reconhece `usuario` como o Perfil do Time de `time`. Se o Time já tem outro perfil, recusa,
 * porque fica o primeiro que pediu; `trocar` passa por cima disso (decisão do dono).
 */
export async function definirPerfilDoTime(b: Banco, time: TimeId, usuario: string, o: { gravar: boolean; trocar?: boolean; agora?: Date }): Promise<ResultadoDoPerfil> {
  const u = limparUsuario(usuario);
  if (!USUARIO_VALIDO.test(u)) throw new Error(`"${usuario}" não é um @ válido do Instagram.`);
  const atual = (await b.query<{ usuario: string }>(`SELECT usuario FROM perfil_do_time WHERE time_id = $1`, [time])).rows[0]?.usuario ?? null;
  if (atual && atual.toLowerCase() !== u.toLowerCase() && !o.trocar) {
    throw new Error(`O ${time} já tem Perfil do Time: @${atual}. Fica o primeiro que pediu; para trocar mesmo assim, marque "trocar".`);
  }
  const outro = (await b.query<{ time_id: TimeId }>(`SELECT time_id FROM perfil_do_time WHERE lower(usuario) = lower($1) AND time_id <> $2`, [u, time])).rows[0];
  if (outro) throw new Error(`@${u} já é o Perfil do Time do ${outro.time_id}.`);
  if (o.gravar) {
    // ADR-0145: o Perfil do Time não vira Jogador, nem depois de deixar de ser o perfil oficial.
    await b.query(`INSERT INTO historico_perfil_do_time (usuario, time_id, desde) VALUES (lower($1), $2, $3) ON CONFLICT (usuario) DO NOTHING`, [u, time, o.agora ?? new Date()]);
    await b.query(
      `INSERT INTO perfil_do_time (time_id, usuario, oficial_desde) VALUES ($1, $2, $3)
       ON CONFLICT (time_id) DO UPDATE SET usuario = EXCLUDED.usuario,
         oficial_desde = CASE WHEN lower(perfil_do_time.usuario) = lower(EXCLUDED.usuario) THEN perfil_do_time.oficial_desde ELSE EXCLUDED.oficial_desde END`,
      [time, u, o.agora ?? new Date()],
    );
  }
  return { time, antes: atual, depois: u, gravado: o.gravar };
}

/** Tira o Perfil do Time (perdeu os requisitos ou o dono pediu). */
export async function tirarPerfilDoTime(b: Banco, time: TimeId, o: { gravar: boolean }): Promise<ResultadoDoPerfil> {
  const atual = (await b.query<{ usuario: string }>(`SELECT usuario FROM perfil_do_time WHERE time_id = $1`, [time])).rows[0]?.usuario ?? null;
  if (o.gravar) await b.query(`DELETE FROM perfil_do_time WHERE time_id = $1`, [time]);
  return { time, antes: atual, depois: null, gravado: o.gravar };
}

/** ADR-0145: o @ é ou já foi Perfil do Time (atual ou antigo). Não vira Jogador. */
export async function jaFoiPerfilDoTime(b: Banco, usuario: string): Promise<boolean> {
  const u = limparUsuario(usuario).toLowerCase();
  if (!u) return false;
  return (await b.query(`SELECT 1 FROM historico_perfil_do_time WHERE usuario = $1`, [u])).rows.length > 0;
}

export interface PerfilDoTimeAfastado {
  id: string;
  username: string;
  time: TimeId;
  posicao: string;
  /** REMOVIDO: nunca foi escalado, apagado. BANIDO: tem histórico, sai do Elenco e fica no passado. */
  acao: 'REMOVIDO' | 'BANIDO';
}

/**
 * Tira do jogo todo Jogador cujo @ é ou já foi Perfil do Time (ADR-0145). Quem nunca foi escalado é
 * apagado; quem já foi fica banido (Partidas jogadas nunca mudam, e o banido não é mais
 * escalado nem aparece no Elenco). Sem `gravar`, é a simulação.
 */
export async function afastarPerfisDoTime(b: Banco, o: { gravar: boolean; usuario?: string }): Promise<PerfilDoTimeAfastado[]> {
  const achados = (
    await b.query<{ id: string; username: string; time_id: TimeId; posicao: string; usos: string }>(
      `SELECT j.id::text AS id, j.username, j.time_id, j.posicao,
              (SELECT count(*) FROM escalacao e WHERE e.jogador_id = j.id) + (SELECT count(*) FROM candidato c WHERE c.jogador_id = j.id) AS usos
         FROM jogador_todos j JOIN historico_perfil_do_time t ON t.usuario = lower(j.username)
        WHERE NOT j.banido AND ($1::text IS NULL OR t.usuario = lower($1)) ORDER BY j.id`,
      [o.usuario ? limparUsuario(o.usuario) : null],
    )
  ).rows;
  const r: PerfilDoTimeAfastado[] = achados.map((j) => ({ id: j.id, username: j.username, time: j.time_id, posicao: j.posicao, acao: Number(j.usos) > 0 ? 'BANIDO' : 'REMOVIDO' }));
  if (!o.gravar) return r;
  await b.transacao(async (t) => {
    for (const j of r) {
      if (j.acao === 'BANIDO') {
        await t.query(`UPDATE jogador_todos SET banido = true WHERE id = $1`, [j.id]);
        continue;
      }
      await t.query(`DELETE FROM voto WHERE jogador_id = $1`, [j.id]);
      await t.query(`DELETE FROM voto_site WHERE jogador_id = $1`, [j.id]);
      await t.query(`DELETE FROM jogador_todos WHERE id = $1`, [j.id]);
    }
  });
  return r;
}
