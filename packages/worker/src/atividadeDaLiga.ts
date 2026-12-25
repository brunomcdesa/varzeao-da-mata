/**
 * Atividade da Liga, só leitura: todos os Jogadores que jogam hoje, do parado há mais tempo ao
 * mais ativo (as mesmas ações de `atividadeDoJogador`), e as Posições em que cada Time tem menos
 * gente do que vagas no campo. Serve para o dono escolher quem mover; não move ninguém.
 */
import { POSICOES, POSICOES_T4, type Posicao, type TimeId } from '@liga/shared';
import { ACOES, donosDosVinculos } from './atividadeDoJogador.js';
import type { Banco } from './banco.js';
import { limitesAgora, onzeAgora } from './coletar.js';
import type { Agenda } from './nuvem.js';

export async function atividadeDaLiga(b: Banco, agenda?: Agenda | null, agora = new Date()): Promise<string[]> {
  const uniao = [...ACOES.map(([, sql]) => sql), `SELECT jogador_id, em FROM capitao_escolha`].join(' UNION ALL ');
  const jogadores = (
    await b.query<{ id: string; username: string; time_id: TimeId; posicao: Posicao; ovr: number; inscrito_em: Date | string; acoes: number; ultima: Date | string | null }>(
      `SELECT j.id::text AS id, j.username, j.time_id, j.posicao, j.ovr, j.inscrito_em, count(x.em)::int AS acoes, max(x.em) AS ultima
         FROM jogador j LEFT JOIN (${uniao}) x ON x.jogador_id = j.id
        WHERE NOT j.banido
        GROUP BY j.id, j.username, j.time_id, j.posicao, j.ovr, j.inscrito_em
        ORDER BY max(x.em) NULLS FIRST, count(x.em), j.id`,
    )
  ).rows;
  const vinculos = agenda ? await donosDosVinculos(agenda) : null;
  const linhas = [`Atividade da Liga: ${jogadores.length} Jogadores, do parado há mais tempo ao mais ativo`, 'dias parado | ações | @ | Time Posição OVR | inscrito em | Vínculo'];
  for (const j of jogadores) {
    const dias = j.ultima ? String(Math.max(0, Math.floor((agora.getTime() - new Date(j.ultima).getTime()) / 86_400_000))) : 'sem ação';
    const vinculo = vinculos ? (vinculos.has(j.id) ? 'sim' : 'não') : '?';
    linhas.push(`${dias} | ${j.acoes} | @${j.username} | ${j.time_id} ${j.posicao} ${j.ovr} | ${new Date(j.inscrito_em).toISOString().slice(0, 10)} | ${vinculo}`);
  }

  const onze = await onzeAgora(b);
  const limites = await limitesAgora(b);
  const times = (await b.query<{ id: TimeId }>(`SELECT id FROM time ORDER BY id`)).rows;
  linhas.push('', 'Times (Jogadores/vagas no campo por Posição; o Limite por Posição é o dobro):');
  for (const t of times) {
    const doTime = jogadores.filter((j) => j.time_id === t.id);
    const faltas: string[] = [];
    const partes = ((onze ? POSICOES_T4 : POSICOES) as readonly Posicao[]).map((p) => {
      const n = doTime.filter((j) => j.posicao === p).length;
      const vagas = limites[p] / 2;
      if (n < vagas) faltas.push(`${vagas - n} ${p}`);
      return `${p} ${n}/${vagas}`;
    });
    linhas.push(`  ${t.id} (${doTime.length}): ${partes.join(' · ')}${faltas.length ? ` · FALTA ${faltas.join(', ')}` : ''}`);
  }
  return linhas;
}
