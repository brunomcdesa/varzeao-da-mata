/**
 * Uniforme montado pelo Time (ADR-0153), a partir da T4. O Técnico (sem Técnico, o Capitão do
 * próximo jogo) salva pelo site; vale a partir do próximo jogo escalado e fica congelado na
 * Escalação. O dono pode vetar a última troca (workflow "vetar-uniforme").
 */
import { FALA_DO_TIME, erroDoUniforme, lerUniforme, temMontador, uniformeDoCodigo, type TimeId, type UniformeDoTime } from '@liga/shared';
import { avisarPessoas } from './avisosPessoais.js';
import type { Banco } from './banco.js';
import { papelNoTime } from './planoDoTime.js';
import { tecnicoDoTime } from './tecnico.js';

type Lado = 'mandante' | 'visitante';

export interface ResultadoDoUniforme {
  ok: boolean;
  mensagem: string;
}

async function numeroDaTemporada(b: Banco): Promise<number | null> {
  return (await b.query<{ numero: number }>(`SELECT numero FROM temporada ORDER BY numero DESC LIMIT 1`)).rows[0]?.numero ?? null;
}

/** Os uniformes montados agora (só dos Times que já salvaram algum). */
export async function uniformesAtuais(b: Banco): Promise<Map<TimeId, UniformeDoTime>> {
  const r = new Map<TimeId, UniformeDoTime>();
  for (const l of (await b.query<{ time_id: TimeId; uniforme: unknown }>(`SELECT time_id, uniforme FROM uniforme_do_time`)).rows) {
    const u = lerUniforme(l.time_id, l.uniforme);
    if (u) r.set(l.time_id, u);
  }
  return r;
}

/** Salva o uniforme escolhido no site (código curto) e avisa o Elenco. */
export async function montarUniforme(b: Banco, pessoaId: string, codigo: unknown, agora: Date, comVinculo: ReadonlySet<string>): Promise<ResultadoDoUniforme> {
  const n = await numeroDaTemporada(b);
  if (n === null || !temMontador(n)) return { ok: false, mensagem: 'O uniforme montado chega na Temporada 4.' };
  const papel = await papelNoTime(b, pessoaId, agora, comVinculo);
  if (!papel) return { ok: false, mensagem: 'Não há jogo do seu Time aberto para escolher agora.' };
  if (!papel.tecnico && !(papel.capitao && !papel.temTecnico)) return { ok: false, mensagem: 'Só o Técnico monta o uniforme (sem Técnico, o Capitão).' };
  const u = uniformeDoCodigo(papel.time, String(codigo ?? ''));
  if (!u) return { ok: false, mensagem: 'Uniforme inválido.' };
  const erro = erroDoUniforme(papel.time, u);
  if (erro) return { ok: false, mensagem: erro };
  const antes = (await b.query<{ uniforme: unknown }>(`SELECT uniforme FROM uniforme_do_time WHERE time_id = $1`, [papel.time])).rows[0];
  await b.query(
    `INSERT INTO uniforme_do_time (time_id, uniforme, anterior, por_jogador_id, atualizado_em) VALUES ($1, $2, NULL, $3, $4)
     ON CONFLICT (time_id) DO UPDATE SET anterior = uniforme_do_time.uniforme, uniforme = EXCLUDED.uniforme, por_jogador_id = EXCLUDED.por_jogador_id, atualizado_em = EXCLUDED.atualizado_em`,
    [papel.time, JSON.stringify(u), pessoaId, agora.toISOString()],
  );
  if (antes && JSON.stringify(lerUniforme(papel.time, antes.uniforme)) === JSON.stringify(u)) return { ok: true, mensagem: 'Uniforme salvo (nada mudou).' };
  await avisarElenco(b, papel.time, pessoaId);
  return { ok: true, mensagem: 'Uniforme salvo. Vale a partir do próximo jogo escalado.' };
}

/** Aviso no App para o Elenco e o Técnico (menos quem montou). */
async function avisarElenco(b: Banco, time: TimeId, quem: string): Promise<void> {
  const elenco = (await b.query<{ id: string }>(`SELECT id::text AS id FROM jogador WHERE time_id = $1 AND NOT banido`, [time])).rows.map((r) => r.id);
  const tecnico = (await tecnicoDoTime(b, time))?.jogadorId;
  const f = FALA_DO_TIME[time];
  const nome = `${f.artigo === 'a' ? 'A' : 'O'} ${f.curto}`;
  await avisarPessoas(
    b,
    [...elenco, tecnico].filter((id) => id !== quem),
    { tipo: 'UNIFORME', titulo: `${nome} tem uniforme novo`, corpo: 'Estreia no próximo jogo escalado. Veja na página do Time.', url: `#/time/${time}` },
  );
}

/**
 * Veto do dono: volta o uniforme de antes da última troca (sem troca anterior, o de sempre). Sem
 * `gravar`, só diz o que faria.
 */
export async function vetarUniforme(b: Banco, time: TimeId, gravar: boolean): Promise<string> {
  const r = (await b.query<{ anterior: unknown }>(`SELECT anterior FROM uniforme_do_time WHERE time_id = $1`, [time])).rows[0];
  if (!r) return `${time}: já está com o uniforme de sempre; nada a vetar.`;
  const volta = r.anterior ? lerUniforme(time, r.anterior) : null;
  if (gravar) {
    if (volta) await b.query(`UPDATE uniforme_do_time SET uniforme = $2, anterior = NULL WHERE time_id = $1`, [time, JSON.stringify(volta)]);
    else await b.query(`DELETE FROM uniforme_do_time WHERE time_id = $1`, [time]);
  }
  return `${time}: ${gravar ? 'voltou' : 'voltaria'} para ${volta ? 'o uniforme anterior' : 'o uniforme de sempre'}. Vale a partir do próximo jogo escalado.`;
}

/** Congela na Escalação o uniforme de cada lado (só quem já montou; sem linha, o de sempre). */
export async function congelarUniformes(b: Banco, partidaId: number, times: readonly TimeId[], numero: number): Promise<void> {
  if (!temMontador(numero)) return;
  const atuais = await uniformesAtuais(b);
  for (const time of times) {
    const u = atuais.get(time);
    if (u) await b.query(`INSERT INTO uniforme_na_partida (partida_id, time_id, uniforme) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [partidaId, time, JSON.stringify(u)]);
  }
}

/** Os uniformes congelados de cada Partida, por lado. */
export async function uniformesDasPartidas(b: Banco, ids: readonly number[]): Promise<Map<number, Partial<Record<Lado, UniformeDoTime>>>> {
  const r = new Map<number, Partial<Record<Lado, UniformeDoTime>>>();
  if (!ids.length) return r;
  const linhas = (
    await b.query<{ partida_id: number; time_id: TimeId; uniforme: unknown; mandante_id: TimeId }>(
      `SELECT u.partida_id, u.time_id, u.uniforme, p.mandante_id FROM uniforme_na_partida u JOIN partida p ON p.id = u.partida_id WHERE u.partida_id = ANY($1::int[])`,
      [ids],
    )
  ).rows;
  for (const l of linhas) {
    const u = lerUniforme(l.time_id, l.uniforme);
    if (!u) continue;
    const m = r.get(l.partida_id) ?? {};
    m[l.time_id === l.mandante_id ? 'mandante' : 'visitante'] = u;
    r.set(l.partida_id, m);
  }
  return r;
}
