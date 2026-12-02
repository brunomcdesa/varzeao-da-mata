/**
 * Consulta de um Jogador, só leitura: para o dono responder dúvidas de Moedas e
 * Elenco sem abrir o banco. Mostra Time, Inscrição, Temporadas jogadas, se o Time recebe Salário
 * na Temporada atual, saldo e o extrato inteiro (inclusive o que ainda não está visível).
 * Quem é ou foi Técnico (ADR-0143) ganha também o histórico do cargo e, jogo a jogo, se o
 * Técnico decidiu o plano: é o que a regra de inatividade (3 jogos sem decisão) olha.
 */
import type { Banco } from './banco.js';
import { saldo } from './carteira.js';
import { JOGOS_SEM_DECIDIR } from './tecnico.js';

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
    linhas.push(...(await historicoDeTecnico(b, j.id, agora)));
  }
  return linhas;
}

/** Jogos mostrados por cargo (os mais recentes). */
const JOGOS_POR_CARGO = 12;

/**
 * Cargos de Técnico da pessoa (ADR-0143) e, em cada um, os jogos do Time com o que o Técnico
 * decidiu. "Contou na inatividade" = jogo já jogado depois da última decisão.
 */
export async function historicoDeTecnico(b: Banco, jogadorId: string, agora: Date): Promise<string[]> {
  const cargos = (
    await b.query<{ id: string; time_id: string; status: string; pedido_em: Date | string; aprovado_em: Date | string | null; saiu_em: Date | string | null; motivo: string | null; decidiu_em: Date | string | null }>(
      `SELECT id::text AS id, time_id, status, pedido_em, aprovado_em, saiu_em, motivo, decidiu_em FROM tecnico WHERE jogador_id = $1 ORDER BY pedido_em, id`,
      [jogadorId],
    )
  ).rows;
  if (!cargos.length) return [];
  const linhas = [`Técnico (${cargos.length} registro${cargos.length > 1 ? 's' : ''}):`];
  for (const c of cargos) {
    linhas.push(
      `  #${c.id} ${c.time_id} ${c.status}: pedido ${fmt(c.pedido_em)}${c.aprovado_em ? `, aprovado ${fmt(c.aprovado_em)}` : ''}` +
        `${c.decidiu_em ? `, última decisão ${fmt(c.decidiu_em)}` : ', sem decisão'}${c.saiu_em ? `, saiu ${fmt(c.saiu_em)} (${c.motivo ?? '?'})` : ''}`,
    );
    if (!c.aprovado_em) continue;
    const fim = c.saiu_em ? new Date(c.saiu_em) : new Date(agora.getTime() + 2 * 86_400_000);
    const desde = new Date(c.decidiu_em ?? c.aprovado_em);
    const jogos = (
      await b.query<{
        id: number; apito_inicial: Date | string; mandante_id: string; visitante_id: string; amistoso: boolean; copa_etapa: string | null; jogada: boolean;
        do_tecnico: string[] | null; formacao: string | null; postura: string | null; sugestao: Record<string, unknown> | null; escolhida_em: Date | string | null; tem_plano: boolean;
      }>(
        `SELECT p.id, p.apito_inicial, p.mandante_id, p.visitante_id, coalesce(p.amistoso, false) AS amistoso, p.copa_etapa, p.resultado IS NOT NULL AS jogada,
                po.do_tecnico, po.formacao, po.postura, po.sugestao, po.escolhida_em, po.partida_id IS NOT NULL AS tem_plano
           FROM partida p LEFT JOIN postura po ON po.partida_id = p.id AND po.time_id = $1
          WHERE (p.mandante_id = $1 OR p.visitante_id = $1) AND p.apito_inicial > $2 AND p.apito_inicial <= $3
          ORDER BY p.apito_inicial DESC LIMIT $4`,
        [c.time_id, new Date(c.aprovado_em).toISOString(), fim.toISOString(), JOGOS_POR_CARGO],
      )
    ).rows.reverse();
    let contados = 0;
    for (const p of jogos) {
      const rival = p.mandante_id === c.time_id ? p.visitante_id : p.mandante_id;
      const tipo = p.amistoso ? 'Amistoso' : p.copa_etapa ? `Copa ${p.copa_etapa}` : 'Liga';
      const decidiu = p.do_tecnico ?? [];
      const plano = decidiu.length
        ? `Técnico decidiu ${decidiu.join('+')} (${p.formacao ?? '?'}, ${p.postura ?? '?'}; linha em ${p.escolhida_em ? fmt(p.escolhida_em) : '?'})`
        : p.tem_plano
          ? `sem decisão do Técnico${p.sugestao && Object.keys(p.sugestao).length ? ' (valeu a Sugestão do Capitão)' : ''}`
          : 'sem decisão do Técnico (plano padrão)';
      // Igual ao conferirInatividade: jogo com decisão do Técnico não conta (ADR-0144).
      const conta = p.jogada && !decidiu.length && new Date(p.apito_inicial).getTime() > desde.getTime();
      if (conta) contados++;
      linhas.push(`    ${fmt(p.apito_inicial)} p${p.id} ${tipo} × ${rival}${p.jogada ? '' : ' [a jogar]'}: ${plano}${conta ? ' [contou na inatividade]' : ''}`);
    }
    if (c.status === 'ATIVO') linhas.push(`    Jogos sem decisão desde a última: ${contados} de ${JOGOS_SEM_DECIDIR}`);
  }
  return linhas;
}
