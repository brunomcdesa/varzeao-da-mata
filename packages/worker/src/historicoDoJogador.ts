/**
 * Histórico de um Jogador, só leitura: Transferências, Convites e Trocas casadas, com quem
 * propôs, os prazos, as respostas e os Avisos pessoais que saíram; e o OVR e as Habilidades
 * Partida a Partida; e a Atividade (o que a própria pessoa fez e quando foi a última vez). Serve para o dono responder "quem levou meu Jogador e por que eu não vi"
 * e "joguei e não evoluí" sem abrir o banco.
 */
import { HABILIDADES, type Habilidades } from '@liga/shared';
import { atividadeDoJogador } from './atividadeDoJogador.js';
import type { Banco } from './banco.js';
import type { Agenda } from './nuvem.js';

const fmt = (d: Date | string | null) => (d ? new Date(d).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '—');
const lerHab = (h: Habilidades | string | null): Habilidades | null => (h === null ? null : typeof h === 'string' ? (JSON.parse(h) as Habilidades) : h);
const umaCasa = (x: number) => Math.round(x * 10) / 10;
/** Só as Habilidades que mudaram, com sinal ("FIN +0.4 DEF +0.2"); "sem mudança" se nenhuma. */
function mudancas(antes: Habilidades | null, depois: Habilidades | null): string {
  if (!antes || !depois) return 'Habilidades não gravadas';
  const partes = HABILIDADES.flatMap((h) => {
    const d = umaCasa((depois[h] ?? 0) - (antes[h] ?? 0));
    return d === 0 ? [] : [`${h} ${d > 0 ? '+' : ''}${d}`];
  });
  return partes.length ? partes.join(' ') : 'Habilidades sem mudança';
}
const resposta = (x: boolean | null) => (x === true ? 'aceitou' : x === false ? 'recusou' : 'em silêncio');

export async function historicoDoJogador(b: Banco, usuario: string, agenda?: Agenda | null): Promise<string[]> {
  const arroba = usuario.replace(/^@/, '').toLowerCase().trim();
  if (!arroba) throw new Error('Use: USUARIO=fulano pnpm liga historico-do-jogador');
  const achados = (
    await b.query<{ id: string; username: string; time_id: string; posicao: string; ovr: number }>(
      `SELECT id::text AS id, username, time_id, posicao, ovr FROM jogador_todos WHERE lower(username) = $1 ORDER BY id`,
      [arroba],
    )
  ).rows;
  if (!achados.length) return [`Nenhum Jogador @${arroba}.`];
  const nomes = new Map<string, string>();
  const nome = async (id: string | null): Promise<string> => {
    if (!id) return '—';
    if (!nomes.has(id)) {
      const r = (await b.query<{ username: string }>(`SELECT username FROM jogador_todos WHERE id = $1`, [id])).rows[0];
      nomes.set(id, r ? `@${r.username}` : `id ${id}`);
    }
    return nomes.get(id)!;
  };
  const avisosPerto = async (tipo: string, em: Date | string): Promise<string> => {
    const r = (
      await b.query<{ jogador_id: string; enviado_em: Date | string | null }>(
        `SELECT jogador_id::text AS jogador_id, enviado_em FROM aviso_pessoal
          WHERE tipo = $1 AND criado_em BETWEEN $2::timestamptz - interval '2 minutes' AND $2::timestamptz + interval '2 minutes' ORDER BY id`,
        [tipo, new Date(em).toISOString()],
      )
    ).rows;
    if (!r.length) return 'nenhum Aviso pessoal';
    const partes = await Promise.all(r.map(async (x) => `${await nome(x.jogador_id)} (${x.enviado_em ? `enviado ${fmt(x.enviado_em)}` : 'não enviado: sem aparelho ligado'})`));
    return `Avisos: ${partes.join(', ')}`;
  };

  const linhas: string[] = [];
  for (const j of achados) {
    nomes.set(j.id, `@${j.username}`);
    linhas.push(`@${j.username} (id ${j.id}): hoje ${j.time_id}, ${j.posicao}, OVR ${j.ovr}`);
    linhas.push(...(await atividadeDoJogador(b, j.id, agenda)));
    linhas.push(...(await partidasDoJogador(b, j.id, j.ovr)));

    const transf = (
      await b.query<{ de_time: string; para_time: string; de_posicao: string; para_posicao: string; ig_comment_id: string; feita_em: Date | string; janela: boolean }>(
        `SELECT de_time, para_time, de_posicao, para_posicao, ig_comment_id, feita_em, janela FROM transferencia WHERE jogador_id = $1 ORDER BY feita_em`,
        [j.id],
      )
    ).rows;
    linhas.push(`Transferências (${transf.length}):`);
    for (const t of transf)
      linhas.push(`  ${fmt(t.feita_em)} ${t.de_time} ${t.de_posicao} → ${t.para_time} ${t.para_posicao}${t.janela ? ' (Janela)' : ''} · origem ${t.ig_comment_id}`);

    const trocas = (
      await b.query<{
        id: string; autor_id: string; jogador_a: string; jogador_b: string; time_a: string; time_b: string; posicao: string;
        criada_em: Date | string; expira_em: Date | string; aceite_a: boolean; aceite_b: boolean; time_a_ok: boolean | null; time_b_ok: boolean | null; status: string; decidida_em: Date | string | null;
      }>(
        `SELECT id::text AS id, autor_id::text AS autor_id, jogador_a::text AS jogador_a, jogador_b::text AS jogador_b, time_a, time_b, posicao, criada_em, expira_em,
                aceite_a, aceite_b, time_a_ok, time_b_ok, status, decidida_em
           FROM troca_casada WHERE jogador_a = $1 OR jogador_b = $1 ORDER BY criada_em`,
        [j.id],
      )
    ).rows;
    linhas.push(`Trocas casadas (${trocas.length}):`);
    for (const t of trocas) {
      linhas.push(
        `  #${t.id} ${t.status}: ${await nome(t.jogador_a)} (${t.time_a}) ⇄ ${await nome(t.jogador_b)} (${t.time_b}), ${t.posicao}; proposta por ${await nome(t.autor_id)} em ${fmt(t.criada_em)}, prazo ${fmt(t.expira_em)}, decidida ${fmt(t.decidida_em)}`,
      );
      linhas.push(`     Jogadores: ${t.aceite_a ? 'sim' : 'não'}/${t.aceite_b ? 'sim' : 'não'} · ${t.time_a} ${resposta(t.time_a_ok)} · ${t.time_b} ${resposta(t.time_b_ok)} · ${await avisosPerto('TROCA', t.criada_em)}`);
    }

    const convites = (
      await b.query<{ id: string; time_id: string; autor_id: string; criado_em: Date | string; expira_em: Date | string; status: string; decidido_em: Date | string | null; sem_aceite: boolean; time_origem: string | null }>(
        `SELECT id::text AS id, time_id, autor_id::text AS autor_id, criado_em, expira_em, status, decidido_em, sem_aceite, time_origem FROM convite WHERE jogador_id = $1 ORDER BY criado_em`,
        [j.id],
      )
    ).rows;
    linhas.push(`Convites (${convites.length}):`);
    for (const c of convites)
      linhas.push(
        `  #${c.id} ${c.status}: ${c.time_origem ?? '?'} → ${c.time_id}, por ${await nome(c.autor_id)} em ${fmt(c.criado_em)}, prazo ${fmt(c.expira_em)}, decidido ${fmt(c.decidido_em)}${c.sem_aceite ? ' · sem Vínculo (vale no prazo)' : ''} · ${await avisosPerto('CONVITE', c.criado_em)}`,
      );
    linhas.push('');
  }
  return linhas;
}

/**
 * OVR e Habilidades Partida a Partida (titular ou reserva que entrou). Avisa quando o OVR de hoje
 * não é o que saiu do último jogo: algo mexeu no Jogador fora da Partida.
 */
async function partidasDoJogador(b: Banco, id: string, ovrAtual: number): Promise<string[]> {
  const jogos = (
    await b.query<{
      temporada: number; rodada: number; amistoso: boolean; status: string; apito: Date | string; vaga: string; origem: string | null; posicao: string;
      reserva: boolean; entrou: boolean; ovr_antes: number; ovr_depois: number | null; habilidades_antes: Habilidades | string | null; habilidades_depois: Habilidades | string | null;
    }>(
      `SELECT t.numero AS temporada, r.numero AS rodada, p.amistoso, p.status, p.apito_inicial AS apito, e.posicao AS vaga, e.posicao_de_origem AS origem, j.posicao,
              e.reserva, e.entrou, e.ovr_antes, e.ovr_depois, e.habilidades_antes, e.habilidades_depois
         FROM escalacao e
         JOIN jogador_todos j ON j.id = e.jogador_id
         JOIN partida p ON p.id = e.partida_id
         JOIN rodada r ON r.id = p.rodada_id
         JOIN temporada t ON t.id = r.temporada_id
        WHERE e.jogador_id = $1
        ORDER BY p.apito_inicial`,
      [id],
    )
  ).rows;
  const linhas = [`Partidas (${jogos.filter((x) => x.ovr_depois !== null && (!x.reserva || x.entrou)).length} jogadas):`];
  for (const x of jogos) {
    const quando = `T${x.temporada} R${x.rodada}${x.amistoso ? ' Amistoso' : ''} ${fmt(x.apito)}`;
    // Reserva que não entrou não tem desempenho (ovr_depois fica vazio mesmo com a Partida jogada).
    if (x.reserva && !x.entrou) {
      linhas.push(`  ${quando}: no Banco, não entrou`);
      continue;
    }
    if (x.ovr_depois === null) {
      linhas.push(`  ${quando}: escalado, Partida ${x.status}${x.status === 'ESCALADA' ? ' (ainda não simulada)' : ', sem desempenho gravado'}`);
      continue;
    }
    const fora = x.vaga !== (x.origem ?? x.posicao) ? ` (fora de posição: jogou de ${x.vaga})` : '';
    linhas.push(`  ${quando}: OVR ${x.ovr_antes} → ${x.ovr_depois}${fora} · ${mudancas(lerHab(x.habilidades_antes), lerHab(x.habilidades_depois))}`);
  }
  const ultimo = [...jogos].reverse().find((x) => x.ovr_depois !== null && (!x.reserva || x.entrou));
  if (ultimo && ultimo.vaga === (ultimo.origem ?? ultimo.posicao) && ultimo.ovr_depois !== ovrAtual)
    linhas.push(`  ATENÇÃO: OVR de hoje (${ovrAtual}) diferente do que saiu do último jogo (${ultimo.ovr_depois})`);
  return linhas;
}
