/**
 * Consulta de um Jogador, só leitura: para o dono responder dúvidas de Moedas e
 * Elenco sem abrir o banco. Mostra Time, Inscrição, Temporadas jogadas, se o Time recebe Salário
 * na Temporada atual, saldo e o extrato inteiro (inclusive o que ainda não está visível).
 * Quem é ou foi Técnico (ADR-0143) ganha também o histórico do cargo e, jogo a jogo, se o
 * Técnico decidiu o plano: é o que a regra de inatividade (3 jogos sem decisão) olha.
 * E as trocas de Time (Transferências, Pedidos, Convites, Trocas casadas), ADR-0148.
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
    linhas.push(...(await historicoDeTrocas(b, j.id)));
  }
  return linhas;
}

/**
 * Trocas de Time da pessoa (ADR-0148): Transferências feitas (com o comentário que as pediu,
 * quando houver), Pedidos de Transferência, Convites e Trocas casadas. Responde "quem me mudou
 * de Time?" sem abrir o banco.
 */
export async function historicoDeTrocas(b: Banco, jogadorId: string): Promise<string[]> {
  const linhas: string[] = [];
  const transf = (
    await b.query<{ feita_em: Date | string; de_time: string; para_time: string; de_posicao: string; para_posicao: string; ig_comment_id: string; janela: boolean; gratis: boolean; autor: string | null; texto: string | null; comentado_em: Date | string | null }>(
      `SELECT t.feita_em, t.de_time, t.para_time, t.de_posicao, t.para_posicao, t.ig_comment_id, t.janela, t.gratis, c.username AS autor, c.texto, c.comentado_em
         FROM transferencia t LEFT JOIN comando c ON c.ig_comment_id = t.ig_comment_id WHERE t.jogador_id = $1 ORDER BY t.feita_em, t.id`,
      [jogadorId],
    )
  ).rows;
  if (transf.length) linhas.push(`Transferências (${transf.length}):`);
  for (const t of transf) {
    const tipo = t.gratis ? ' [grátis]' : t.janela ? ' [Janela]' : '';
    const origem = t.texto !== null ? `comentário de @${t.autor} em ${fmt(t.comentado_em!)}: "${t.texto}"` : `ref ${t.ig_comment_id}`;
    linhas.push(`  ${fmt(t.feita_em)} ${t.de_posicao} ${t.de_time} → ${t.para_posicao} ${t.para_time}${tipo}; ${origem}`);
  }
  const pedidos = (
    await b.query<{ id: string; pedido_em: Date | string; de_time: string; para_time: string; posicao: string; origem: string; ref: string; status: string; decidido_em: Date | string | null; motivo: string | null; decisor: string | null }>(
      `SELECT p.id::text AS id, p.pedido_em, p.de_time, p.para_time, p.posicao, p.origem, p.ref, p.status, p.decidido_em, p.motivo, d.username AS decisor
         FROM pedido_transferencia p LEFT JOIN jogador_todos d ON d.id = p.decisor_id WHERE p.jogador_id = $1 ORDER BY p.pedido_em, p.id`,
      [jogadorId],
    )
  ).rows;
  if (pedidos.length) linhas.push(`Pedidos de Transferência (${pedidos.length}):`);
  for (const p of pedidos) {
    linhas.push(
      `  #${p.id} ${fmt(p.pedido_em)} ${p.posicao} ${p.de_time} → ${p.para_time} (${p.origem}, ref ${p.ref}): ${p.status}` +
        `${p.decisor ? `, decide @${p.decisor}` : ''}${p.decidido_em ? ` em ${fmt(p.decidido_em)}` : ''}${p.motivo ? ` (${p.motivo})` : ''}`,
    );
  }
  const convites = (
    await b.query<{ id: string; criado_em: Date | string; time_id: string; posicao: string; status: string; decidido_em: Date | string | null; autor: string; expira_em: Date | string; sem_aceite: boolean; time_origem: string | null }>(
      `SELECT c.id::text AS id, c.criado_em, c.time_id, c.posicao, c.status, c.decidido_em, a.username AS autor, c.expira_em, c.sem_aceite, c.time_origem
         FROM convite c JOIN jogador_todos a ON a.id = c.autor_id WHERE c.jogador_id = $1 ORDER BY c.criado_em, c.id`,
      [jogadorId],
    )
  ).rows;
  if (convites.length) linhas.push(`Convites (${convites.length}):`);
  for (const c of convites) {
    // Sem Vínculo (ADR-0124), o Convite vale no prazo ou quando o Time de origem libera.
    const sem = c.sem_aceite ? `, sem Vínculo (origem ${c.time_origem ?? '?'})` : '';
    linhas.push(`  #${c.id} ${fmt(c.criado_em)} de @${c.autor} para ${c.posicao} ${c.time_id}, prazo ${fmt(c.expira_em)}${sem}: ${c.status}${c.decidido_em ? ` em ${fmt(c.decidido_em)}` : ''}`);
  }
  const trocas = (
    await b.query<{ id: string; criada_em: Date | string; autor: string; a: string; b: string; time_a: string; time_b: string; posicao: string; aceite_a: boolean; aceite_b: boolean; time_a_ok: boolean | null; time_b_ok: boolean | null; status: string; decidida_em: Date | string | null }>(
      `SELECT t.id::text AS id, t.criada_em, au.username AS autor, ja.username AS a, jb.username AS b, t.time_a, t.time_b, t.posicao,
              t.aceite_a, t.aceite_b, t.time_a_ok, t.time_b_ok, t.status, t.decidida_em
         FROM troca_casada t JOIN jogador_todos au ON au.id = t.autor_id JOIN jogador_todos ja ON ja.id = t.jogador_a JOIN jogador_todos jb ON jb.id = t.jogador_b
        WHERE t.jogador_a = $1 OR t.jogador_b = $1 ORDER BY t.criada_em, t.id`,
      [jogadorId],
    )
  ).rows;
  if (trocas.length) linhas.push(`Trocas casadas (${trocas.length}):`);
  const ok = (v: boolean | null) => (v === null ? '?' : v ? 'sim' : 'não');
  for (const t of trocas) {
    linhas.push(
      `  #${t.id} ${fmt(t.criada_em)} por @${t.autor}: @${t.a} (${t.time_a}) ⇄ @${t.b} (${t.time_b}), ${t.posicao}; ` +
        `aceites: @${t.a} ${t.aceite_a ? 'sim' : 'não'}, @${t.b} ${t.aceite_b ? 'sim' : 'não'}, ${t.time_a} ${ok(t.time_a_ok)}, ${t.time_b} ${ok(t.time_b_ok)}: ` +
        `${t.status}${t.decidida_em ? ` em ${fmt(t.decidida_em)}` : ''}`,
    );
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
