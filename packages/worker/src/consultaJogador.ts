/**
 * Consulta de um Jogador, só leitura: para o dono responder dúvidas de Moedas e
 * Elenco sem abrir o banco. Mostra Time, Inscrição, Temporadas jogadas, se o Time recebe Salário
 * na Temporada atual, saldo e o extrato inteiro (inclusive o que ainda não está visível).
 */
import type { Banco } from './banco.js';
import { saldo } from './carteira.js';

const fmt = (d: Date | string) => new Date(d).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

export async function consultarJogador(b: Banco, usuario: string, agora: Date): Promise<string[]> {
  const arroba = usuario.replace(/^@/, '').toLowerCase().trim();
  if (!arroba) throw new Error('Use: USUARIO=fulano pnpm liga consultar-jogador');
  const achados = (
    await b.query<{ id: string; username: string; time_id: string; posicao: string; ovr: number; banido: boolean; inscrito_em: Date | string }>(
      `SELECT id::text AS id, username, time_id, posicao, ovr, banido, inscrito_em FROM jogador_todos WHERE lower(username) = $1 ORDER BY id`,
      [arroba],
    )
  ).rows;
  if (!achados.length) {
    const parecidos = (await b.query<{ username: string }>(`SELECT username FROM jogador_todos WHERE lower(username) LIKE $1 ORDER BY username LIMIT 10`, [`%${arroba.replace(/[_%]/g, (c) => `\\${c}`)}%`])).rows;
    return [`Nenhum Jogador @${arroba}.`, ...(parecidos.length ? [`Parecidos: ${parecidos.map((p) => `@${p.username}`).join(', ')}`] : [])];
  }
  const atual = (await b.query<{ id: number; numero: number }>(`SELECT id, numero FROM temporada ORDER BY numero DESC LIMIT 1`)).rows[0];
  const linhas: string[] = [];
  for (const j of achados) {
    linhas.push(`@${j.username} (id ${j.id}): ${j.time_id}, ${j.posicao}, OVR ${j.ovr}${j.banido ? ', BANIDO' : ''}; inscrito em ${fmt(j.inscrito_em)}`);
    if (atual) {
      const serie = (await b.query<{ serie: string }>(`SELECT serie FROM serie_do_time WHERE temporada_id = $1 AND time_id = $2`, [atual.id, j.time_id])).rows[0];
      linhas.push(`Temporada ${atual.numero}: ${serie ? `Time na Série ${serie.serie} (recebe Salário)` : 'Time SEM Série nesta Temporada (não recebe Salário)'}`);
    }
    const jogos = (
      await b.query<{ numero: number; n: string }>(
        `SELECT t.numero, count(*) AS n FROM escalacao e JOIN partida p ON p.id = e.partida_id JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id
         WHERE e.jogador_id = $1 AND e.nota IS NOT NULL GROUP BY t.numero ORDER BY t.numero`,
        [j.id],
      )
    ).rows;
    linhas.push(`Partidas com Nota: ${jogos.length ? jogos.map((x) => `T${x.numero}: ${x.n}`).join(', ') : 'nenhuma'}`);
    linhas.push(`Saldo agora: ${await saldo(b, j.id, agora)} Moedas`);
    const extrato = (
      await b.query<{ tipo: string; valor: number; referencia: string; descricao: string | null; visivel_em: Date | string }>(
        `SELECT tipo, valor, referencia, descricao, visivel_em FROM lancamento_moedas WHERE jogador_id = $1 ORDER BY visivel_em, id`,
        [j.id],
      )
    ).rows;
    linhas.push(`Extrato (${extrato.length}):`);
    for (const l of extrato) {
      const futuro = new Date(l.visivel_em).getTime() > agora.getTime() ? ' [ainda não visível]' : '';
      linhas.push(`  ${fmt(l.visivel_em)}  ${l.valor >= 0 ? '+' : ''}${l.valor}  ${l.tipo} ${l.referencia}${l.descricao ? ` — ${l.descricao}` : ''}${futuro}`);
    }
  }
  return linhas;
}
