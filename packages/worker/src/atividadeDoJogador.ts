/**
 * Atividade de um Jogador, só leitura: o que a própria pessoa fez (comentar, confirmar Presença,
 * treinar, palpitar, votar, comprar, pedir Transferência...), com a quantidade e a última vez.
 * Ser escalado, receber Moedas ou ser movido pela Liga não conta: acontece sem a pessoa agir.
 */
import type { Banco } from './banco.js';
import type { Agenda } from './nuvem.js';

const fmt = (d: Date | string) => new Date(d).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

/** Cada ação da pessoa: `jogador_id` e `em` (quando). */
export const ACOES: readonly (readonly [string, string])[] = [
  ['Comentários lidos', `SELECT j.id AS jogador_id, c.comentado_em AS em FROM comando c JOIN jogador_todos j ON j.ig_user_id = c.ig_user_id`],
  ['Presenças confirmadas', `SELECT jogador_id, confirmado_em AS em FROM presenca`],
  ['Treinos concluídos', `SELECT jogador_id, concluida_em AS em FROM treino_sessao WHERE concluida_em IS NOT NULL`],
  ['Palpites', `SELECT jogador_id, feito_em AS em FROM palpite`],
  ['Votos no Craque por comentário', `SELECT j.id AS jogador_id, v.votado_em AS em FROM voto v JOIN jogador_todos j ON j.ig_user_id = v.ig_user_id`],
  ['Compras', `SELECT jogador_id, criado_em AS em FROM lancamento_moedas WHERE tipo = 'COMPRA'`],
  ['Transferências feitas pelo site', `SELECT jogador_id, feita_em AS em FROM transferencia WHERE ig_comment_id LIKE 'site:%'`],
  ['Pedidos de Transferência', `SELECT jogador_id, pedido_em AS em FROM pedido_transferencia WHERE origem = 'PEDIDO'`],
  ['Convites enviados', `SELECT autor_id AS jogador_id, criado_em AS em FROM convite`],
  ['Trocas casadas propostas', `SELECT autor_id AS jogador_id, criada_em AS em FROM troca_casada`],
];

export async function atividadeDoJogador(b: Banco, id: string, agenda?: Agenda | null, agora = new Date()): Promise<string[]> {
  const contagens = await Promise.all(
    ACOES.map(async ([nome, sql]) => {
      const r = (await b.query<{ n: number; ultima: Date | string | null }>(`SELECT count(*)::int AS n, max(em) AS ultima FROM (${sql}) x WHERE jogador_id = $1`, [id])).rows[0]!;
      return { nome, n: Number(r.n), ultima: r.ultima };
    }),
  );
  // Só a última escolha de Capitão fica guardada, sem a quantidade.
  const capitao = (await b.query<{ em: Date | string }>(`SELECT em FROM capitao_escolha WHERE jogador_id = $1`, [id])).rows[0]?.em ?? null;
  const aparelhos = (await b.query<{ n: number }>(`SELECT count(*)::int AS n FROM aviso_aparelho WHERE jogador_id = $1`, [id])).rows[0]!.n;

  const linhas = ['Atividade (o que a própria pessoa fez):'];
  for (const c of contagens) linhas.push(`  ${c.nome}: ${c.n}${c.ultima ? ` (última em ${fmt(c.ultima)})` : ''}`);
  linhas.push(`  Última escolha de Capitão: ${capitao ? fmt(capitao) : 'nenhuma'}`);
  linhas.push(`  Aparelhos com Avisos ligados: ${aparelhos}`);
  linhas.push(`  Vínculo: ${agenda ? await vinculoDoJogador(agenda, id) : 'não consultado (sem Cloudflare)'}`);

  const ultima = [...contagens.map((c) => ({ nome: c.nome, em: c.ultima })), { nome: 'Escolha de Capitão', em: capitao }]
    .flatMap((x) => (x.em ? [{ nome: x.nome, em: new Date(x.em) }] : []))
    .sort((x, y) => y.em.getTime() - x.em.getTime())[0];
  linhas.push(
    ultima
      ? `  ÚLTIMA AÇÃO: ${fmt(ultima.em)} (${ultima.nome}), há ${Math.max(0, Math.floor((agora.getTime() - ultima.em.getTime()) / 86_400_000))} dia(s)`
      : '  ÚLTIMA AÇÃO: nenhuma registrada',
  );
  return linhas;
}

/** Navegadores com Vínculo e a data do mais novo. Não usa `jogadoresComVinculo`, que grava a cópia da lista. */
async function vinculoDoJogador(agenda: Agenda, id: string): Promise<string> {
  const chaves = await agenda.listarComMetadados<{ jogadorId?: string }>('vinculo/sessao/');
  // Sessão antiga pode não ter metadados: só nela é preciso abrir o valor para saber de quem é.
  const candidatas = chaves.filter((c) => !c.metadados?.jogadorId || c.metadados.jogadorId === id);
  const datas: string[] = [];
  let n = 0;
  for (const c of candidatas) {
    const s = await agenda.ler<{ jogadorId?: string; vinculadoEm?: string }>(c.nome);
    if (s?.jogadorId !== id) continue;
    n++;
    if (s.vinculadoEm) datas.push(s.vinculadoEm);
  }
  if (!n) return 'nenhum navegador';
  const nova = datas.sort().at(-1);
  return `${n} navegador(es)${nova ? `, o mais novo em ${fmt(nova)}` : ''}`;
}

/** Ids de quem tem Vínculo, sem gravar nada. */
export async function donosDosVinculos(agenda: Agenda): Promise<Set<string>> {
  const donos = new Set<string>();
  for (const c of await agenda.listarComMetadados<{ jogadorId?: string }>('vinculo/sessao/')) {
    const id = c.metadados?.jogadorId ?? (await agenda.ler<{ jogadorId?: string }>(c.nome))?.jogadorId;
    if (id) donos.add(id);
  }
  return donos;
}
