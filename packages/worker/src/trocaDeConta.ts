/**
 * Troca de Conta (ADR-0125): o seguidor trocou de Instagram e o Jogador dele passa para a conta
 * nova com tudo (Time, Posição, OVR, Habilidades, Partidas, gols, Notas, Selos, Moedas, Apoio).
 * É o mesmo Jogador (mesmo id): só muda a conta. A conta antiga deixa de ser Jogador e fica livre
 * para uma Inscrição nova. Roda pelo workflow `troca-de-conta`; sem `gravar`, é só simulação.
 */
import type { Posicao, TimeId } from '@liga/shared';
import type { Banco } from './banco.js';

const limpar = (u: string) => u.replace(/^@/, '').trim();

export interface ResultadoDaTroca {
  jogadorId: string;
  de: string;
  para: string;
  time: TimeId;
  posicao: Posicao;
  ovr: number;
  /** Sem o id da conta nova: fica "dm-<@>" e o primeiro comentário do @ novo assume o Jogador. */
  idProvisorio: boolean;
  /** Períodos de Apoio que foram junto para o @ novo. */
  apoios: number;
  gravado: boolean;
}

export async function trocarDeConta(
  b: Banco,
  antigo: string,
  novo: string,
  opcoes: { gravar: boolean; id?: string; igUserIdNovo?: string | null; agora?: Date },
): Promise<ResultadoDaTroca> {
  const de = limpar(antigo);
  const para = limpar(novo);
  if (!de || !para) throw new Error('Informe o @ antigo e o @ novo.');
  if (de.toLowerCase() === para.toLowerCase()) throw new Error('O @ novo é igual ao antigo. Se a pessoa só mudou o @ da mesma conta, não precisa fazer nada: a coleta atualiza sozinha.');

  const achados = (
    await b.query<{ id: string; username: string; ig_user_id: string; time_id: TimeId; posicao: Posicao; ovr: number; banido: boolean }>(
      `SELECT id::text AS id, username, ig_user_id, time_id, posicao, ovr, banido FROM jogador_todos WHERE lower(username) = lower($1) AND ($2::text IS NULL OR id::text = $2)`,
      [de, opcoes.id || null],
    )
  ).rows;
  if (achados.length > 1) throw new Error(`Há ${achados.length} Jogadores @${de} (ids ${achados.map((x) => x.id).join(', ')}): informe o ID.`);
  const j = achados[0];
  if (!j) throw new Error(`Nenhum Jogador @${de}.`);
  if (j.banido) throw new Error(`@${de} está banido: a Troca de Conta não vale para banidos.`);

  // A conta nova já é Jogador (ou Técnico): para e avisa, para não juntar duas histórias.
  const igNovo = opcoes.igUserIdNovo || `dm-${para.toLowerCase()}`;
  const ocupado = (
    await b.query<{ id: string; username: string; time_id: TimeId; posicao: Posicao }>(
      `SELECT id::text AS id, username, time_id, posicao FROM jogador_todos WHERE id <> $1 AND (lower(username) = lower($2) OR ig_user_id = $3)`,
      [j.id, para, igNovo],
    )
  ).rows[0];
  if (ocupado) {
    throw new Error(
      `@${ocupado.username} já joga (${ocupado.posicao} do ${ocupado.time_id}, id ${ocupado.id}). Se for o duplicado da conta nova, remova com o remover-jogador e rode a Troca de Conta de novo.`,
    );
  }

  // Apoios (ADR-0155) e os períodos antigos do Apoia-se passam junto com o Jogador.
  const apoios = Number(
    (await b.query<{ n: string }>(`SELECT (SELECT count(*) FROM apoio WHERE username = lower($1)) + (SELECT count(*) FROM apoio_avulso WHERE username = lower($1)) AS n`, [de])).rows[0]!.n,
  );

  const r: ResultadoDaTroca = {
    jogadorId: j.id,
    de: j.username,
    para,
    time: j.time_id,
    posicao: j.posicao,
    ovr: j.ovr,
    idProvisorio: !opcoes.igUserIdNovo,
    apoios,
    gravado: false,
  };
  if (!opcoes.gravar) return r;

  await b.transacao(async (t) => {
    await t.query(`UPDATE jogador_todos SET ig_user_id = $2, username = $3 WHERE id = $1`, [j.id, igNovo, para]);
    // Sem apoio mensal desde o ADR-0155: período antigo ainda aberto fecha (evita dois abertos no mesmo @).
    await t.query(`UPDATE apoio SET fim = now(), temporada_fim = temporada_inicio WHERE username = lower($1) AND fim IS NULL`, [de]);
    await t.query(`UPDATE apoio SET username = lower($2) WHERE username = lower($1)`, [de, para]);
    await t.query(`UPDATE apoio_avulso SET username = lower($2) WHERE username = lower($1)`, [de, para]);
    await t.query(
      `INSERT INTO troca_de_conta (jogador_id, username_antigo, ig_user_id_antigo, username_novo, ig_user_id_novo, feita_em) VALUES ($1, $2, $3, $4, $5, $6)`,
      [j.id, j.username, j.ig_user_id, para, igNovo, opcoes.agora ?? new Date()],
    );
  });
  return { ...r, gravado: true };
}

/**
 * Comentário da conta antiga feito antes da Troca de Conta: não volta a ser lido (senão um
 * comentário velho, relido, inscreveria a conta antiga sozinha).
 */
export async function comentarioDeAntesDaTroca(b: Banco, igUserId: string, comentadoEm: Date): Promise<boolean> {
  return (await b.query(`SELECT 1 FROM troca_de_conta WHERE ig_user_id_antigo = $1 AND feita_em > $2`, [igUserId, comentadoEm])).rows.length > 0;
}
