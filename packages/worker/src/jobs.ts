/**
 * Os jobs do GitHub Actions (docs/arquitetura.md). Tudo é retomável: rodar de novo
 * continua de onde parou e nunca publica duas vezes.
 *
 *   coletar  (de hora em hora)  renova o token, sincroniza o que a borda publicou, lê os
 *                               comentários (ENTRO / voto por número), traz os votos do site e atualiza os dados do site.
 *   escalar  (35 min antes)     espera o Corte, escala, simula, guarda para o Ao Vivo e publica
 *                               as Escalações no site, sem vídeo (ADR-0038).
 *   partida  (35 min antes)     espera o Corte (escala se o escalar não fez), grava o Reels, sobe para o
 *                               R2, cria o container e agenda a publicação para o fim do Ao Vivo.
 *   resumo   (18h10)            fecha a Rodada, grava o Resumo e agenda para as 19h.
 */
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { edicaoDoMundial, ehRodadaDoMundial, NOME_DO_PREMIO_DO_MUNDIAL, MARCA_DO_MURAL_DE_IDEIAS, temPontosCorridos, FALA_DO_TIME, IDENTIDADE, ehRodadaDaFinalDaCopa, rankingPorSaldoNaCopa, TIMES_DA_EXPANSAO, doTime, ehRodadaDaSupercopa, PRIMEIRA_TEMPORADA_COM_REGRAS_T2, temMoedas, type LigaPublica, type PartidaPublica, duracaoAoVivoMs, PRIMEIRA_TEMPORADA_COM_INTERVALO, ehRodadaDaCopa, etapaDa, nomeDaRodada, nomeDaRodadaDaCopa, nomeDoClassico, type Posicao, type Serie, type TimeId } from '@liga/shared';
import { temExpansao } from './expansao.js';
import { colaboradoresDaPartida, perfisDosTimes } from './perfilDoTime.js';
import { acessoEQueda, momentosDoAoVivo, ocupanteNoLance, titularesDoResultado } from '@liga/renderer';
import { creditosDaTemporada } from './apoiador.js';
import { recompensarT1 } from './recompensaT1.js';
import { CHAVE_AVISO_PESSOAL, houveAvisoPessoal } from './avisosPessoais.js';
import { conferirCapitaes } from './capitaoAtivo.js';
import type { Banco } from './banco.js';
import { FUSO_BRASILIA, criarTemporada, somarDias } from './calendario.js';
import { comentariosALer, processarComentario, type Comentario, type Resultado } from './coletar.js';
import { interpretar } from './comandos.js';
import { CORTE_MINUTOS } from './escalacao.js';
import { Instagram, ErroInstagram } from './instagram.js';
import { CHAVE_TOKEN, gravarNaAgenda, type Agenda, type Armazenamento, type ItemDaAgenda } from './nuvem.js';
import { ajustarUltimaRodada, avancarMataMata, estrelasNoBanco, estruturaDaTemporada } from './mataMata.js';
import { avancarCopaPendente } from './copa.js';
import { criarAmistososPendentes } from './amistosos.js';
import { avancarMundialPendente, diasDoMundialNoBanco, timesDoMundialNoBanco } from './mundial.js';
import { fecharSupercopaPendente, haveraSupercopa, supercopaDaTemporada } from './supercopa.js';
import { pagarRodada, pagarTitulos } from './moedas.js';
import { rebalancear } from './rebalanceamento.js';
import { destaquesDaTemporadaNoBanco } from './destaques.js';
import { SQL_RODADA_DECISIVA, seriesDaTemporada } from './series.js';
import { rodarPartida, type DadosDoVideo } from './partida.js';
import { craqueDaVez } from './craque.js';
import { craqueDaRodada, dadosDoResumo, fecharRodada, HORA_DO_RESUMO, type DadosDoResumo } from './resumo.js';
import { exportarSite } from './site.js';
import { jogadoresComVinculo } from './temporada2.js';
import { conferirInatividade, resolverPrazos } from './tecnico.js';
import { contextoDaVotacao, importarVotosDoSite, sincronizarVotacao } from './votoSite.js';
import { processarPedidosDoSite } from './pedidosSite.js';
import { coletarAudiencia } from './audiencia.js';
import { tomarPendencias } from './pendencias.js';
import { aparenciasEscolhidas } from './perfil.js';
import { itensEquipadosAtuais } from './loja.js';

export interface ContextoDoJob {
  banco: Banco;
  armazenamento: Armazenamento;
  agenda: Agenda;
  /** null: sem Instagram configurado (só grava e sobe; não agenda). */
  ig: Instagram | null;
  gravarReels?: (dados: DadosDoVideo, saida: string) => Promise<void>;
  /** Narração do Ao Vivo do site (o jogo inteiro), em .m4a. */
  gravarAoVivo?: (dados: DadosDoVideo, saida: string) => Promise<void>;
  gravarResumo?: (dados: DadosDoResumo, saida: string) => Promise<void>;
  agora?: () => Date;
  dormir?: (ms: number) => Promise<void>;
  log?: (msg: string) => void;
}

const agoraDe = (c: ContextoDoJob) => (c.agora ? c.agora() : new Date());
const logDe = (c: ContextoDoJob) => c.log ?? ((m: string) => console.log(m));

// ------------------------------------------------------------------ token

/** Renova o token quando ele tem mais de 7 dias (vale 60). */
export const RENOVAR_TOKEN_A_CADA_MS = 7 * 86400_000;

interface TokenGuardado {
  token: string;
  renovadoEm: string;
  expiraEm: string;
}

/** Token mais novo: o do banco (renovado pelo job) ou, na primeira vez, o do ambiente. */
export async function tokenGuardado(banco: Banco): Promise<TokenGuardado | null> {
  const r = (await banco.query<{ valor: TokenGuardado }>(`SELECT valor FROM config WHERE chave = 'ig_token'`)).rows[0];
  return r?.valor ?? null;
}

export async function renovarTokenSePreciso(c: ContextoDoJob): Promise<void> {
  if (!c.ig) return;
  const guardado = await tokenGuardado(c.banco);
  const agora = agoraDe(c);
  if (guardado && agora.getTime() - Date.parse(guardado.renovadoEm) < RENOVAR_TOKEN_A_CADA_MS) return;
  try {
    const novo = await c.ig.renovarToken();
    const valor: TokenGuardado = { token: novo.token, renovadoEm: agora.toISOString(), expiraEm: novo.expiraEm.toISOString() };
    await c.banco.query(
      `INSERT INTO config (chave, valor) VALUES ('ig_token', $1) ON CONFLICT (chave) DO UPDATE SET valor = $1, atualizado_em = now()`,
      [JSON.stringify(valor)],
    );
    await c.agenda.gravar(CHAVE_TOKEN, { token: novo.token });
    logDe(c)(`Token do Instagram renovado (vale até ${valor.expiraEm.slice(0, 10)}).`);
  } catch (e) {
    // Token novo demais (< 24 h) não renova; segue com o atual.
    logDe(c)(`Não renovou o token agora: ${(e as Error).message}`);
    if (!guardado) await c.agenda.gravar(CHAVE_TOKEN, { token: c.ig.token });
  }
}

// ------------------------------------------------------------------ coletar

export interface RelatorioColeta {
  comentarios: number;
  resultados: Partial<Record<Resultado, number>>;
  /** Votos do site trazidos do KV nesta coleta. */
  votosDoSite: number;
  /** Pedidos feitos pelo site (Transferência) aplicados nesta coleta. */
  pedidosDoSite: number;
  publicados: number;
  /** Resumos de audiência do Ao Vivo trazidos do KV nesta coleta. */
  audiencia: number;
  arquivosDoSite: number;
}

/** Atualiza no banco o que o worker da borda já publicou e limpa a agenda antiga. */
export async function sincronizarPublicados(c: ContextoDoJob): Promise<number> {
  let n = 0;
  const agora = agoraDe(c).getTime();
  for (const chave of await c.agenda.listar('agenda/')) {
    const item = await c.agenda.ler<ItemDaAgenda>(chave);
    if (!item?.publicadoEm || !item.mediaId) continue;
    if (item.tipo === 'PARTIDA') {
      const r = await c.banco.query(`UPDATE partida SET status = 'PUBLICADA', ig_media_id = $2 WHERE id = $1 AND status <> 'PUBLICADA' RETURNING id`, [item.ref, item.mediaId]);
      n += r.rows.length;
    } else if (item.tipo === 'APRESENTACAO') {
      n += (await guardarPostDeInscricao(c.banco, item.mediaId)) ? 1 : 0;
    } else if (item.tipo === 'AGRADECIMENTO') {
      const r = await c.banco.query(`UPDATE temporada SET agradecimento_status = 'PUBLICADO', agradecimento_ig_media_id = $2 WHERE id = $1 AND agradecimento_status IS DISTINCT FROM 'PUBLICADO' RETURNING id`, [item.ref, item.mediaId]);
      n += r.rows.length;
    } else if (item.tipo === 'CRAQUE') {
      const r = await c.banco.query(`UPDATE temporada SET craque_status = 'PUBLICADO', craque_ig_media_id = $2 WHERE id = $1 AND craque_status <> 'PUBLICADO' RETURNING id`, [item.ref, item.mediaId]);
      n += r.rows.length;
    } else {
      const r = await c.banco.query(`UPDATE rodada SET resumo_status = 'PUBLICADO', resumo_ig_media_id = $2 WHERE id = $1 AND resumo_status <> 'PUBLICADO' RETURNING id`, [item.ref, item.mediaId]);
      n += r.rows.length;
    }
    if (agora - Date.parse(item.publicadoEm) > 2 * 86400_000) await c.agenda.apagar(chave);
  }
  return n;
}

/** Resposta a um comentário pelo Instagram; uma falha só vira log (a Inscrição já foi feita). */
function responderComentario(c: ContextoDoJob): (igCommentId: string, texto: string) => Promise<void> {
  return async (id, texto) => {
    if (!c.ig) return;
    try {
      await c.ig.responder(id, texto);
    } catch (e) {
      logDe(c)(`Não respondeu o comentário ${id}: ${(e as Error).message}`);
    }
  };
}

/**
 * Posts de inscrição (o Reels de apresentação): o coletar lê os comentários deles sempre,
 * não só nos primeiros dias, porque é neles que a maioria vai comentar ENTRO.
 */
export async function postsDeInscricao(banco: Banco): Promise<string[]> {
  const r = (await banco.query<{ valor: string[] }>(`SELECT valor FROM config WHERE chave = 'posts_de_inscricao'`)).rows[0];
  return r?.valor ?? [];
}

/** Guarda o post na lista de inscrição. Devolve false se já estava. */
export async function guardarPostDeInscricao(banco: Banco, mediaId: string): Promise<boolean> {
  const atuais = await postsDeInscricao(banco);
  if (atuais.includes(mediaId)) return false;
  await banco.query(
    `INSERT INTO config (chave, valor) VALUES ('posts_de_inscricao', $1) ON CONFLICT (chave) DO UPDATE SET valor = $1, atualizado_em = now()`,
    [JSON.stringify([...atuais, mediaId])],
  );
  return true;
}

/** Lê os comentários dos posts dos últimos dias e dos posts de inscrição (idempotente pelo id do comentário). */
export async function coletarComentarios(c: ContextoDoJob, o: { dias?: number } = {}): Promise<Comentario[]> {
  if (!c.ig) return [];
  const desde = new Date(agoraDe(c).getTime() - (o.dias ?? 3) * 86400_000);
  // O mural de ideias (ADR-0196) é só conversa: nada ali vira comando.
  const midias = (await c.ig.midiasDesde(desde)).filter((m) => !m.caption?.startsWith(MARCA_DO_MURAL_DE_IDEIAS)).map((m) => m.id);
  for (const id of await postsDeInscricao(c.banco)) if (!midias.includes(id)) midias.push(id);
  const todos: Comentario[] = [];
  for (const id of midias) {
    try {
      todos.push(...(await c.ig.comentarios(id)));
    } catch (e) {
      // Post apagado ou sem acesso: segue com os outros.
      logDe(c)(`Não leu os comentários de ${id}: ${(e as Error).message}`);
    }
  }
  todos.sort((a, b) => a.comentadoEm.getTime() - b.comentadoEm.getTime() || a.igCommentId.localeCompare(b.igCommentId));
  return todos;
}

const ENVIOS_DO_SITE_JUNTOS = 8;

export async function publicarSite(c: ContextoDoJob, o: { recarregarVinculos?: boolean; vinculos?: ReadonlySet<string> } = {}): Promise<number> {
  const vinculos = o.vinculos ?? (await jogadoresComVinculo(c.agenda, { recarregar: o.recarregarVinculos ?? true }));
  const { arquivos } = await exportarSite(c.banco, agoraDe(c), { vinculos });
  const lista = [...arquivos];
  for (let i = 0; i < lista.length; i += ENVIOS_DO_SITE_JUNTOS) {
    await Promise.all(
      lista.slice(i, i + ENVIOS_DO_SITE_JUNTOS).map(([caminho, conteudo]) =>
        c.armazenamento.enviar('publico', `dados/${caminho}`, JSON.stringify(conteudo), { tipo: 'application/json', cache: 'public, max-age=60' }),
      ),
    );
  }
  return arquivos.size;
}

export async function jobColetar(c: ContextoDoJob): Promise<RelatorioColeta> {
  await renovarTokenSePreciso(c);
  // Só lista no KV o que a borda marcou; uma vez por hora, tudo (ADR-0035).
  const pendente = await tomarPendencias(c.banco, c.agenda, agoraDe(c));
  const publicados = pendente('publicados') ? await sincronizarPublicados(c) : 0;
  const audiencia = pendente('audiencia') ? await coletarAudiencia(c.banco, c.agenda) : 0;
  const comentarios = await coletarComentarios(c);
  const resultados: RelatorioColeta['resultados'] = {};
  // Quem tem Vínculo (ADR-0111): o Capitão só decide Pedido se tiver (a cópia guardada basta).
  const comVinculo = await jogadoresComVinculo(c.agenda, { recarregar: false });
  const votacao = { ...(await contextoDaVotacao(c.banco)), responder: responderComentario(c), comVinculo };
  const aLer = await comentariosALer(c.banco, comentarios);
  if (comentarios.length > aLer.length) resultados.REPETIDO = comentarios.length - aLer.length;
  for (const com of aLer) {
    const r = await processarComentario(c.banco, com, votacao);
    resultados[r] = (resultados[r] ?? 0) + 1;
  }
  // Avisos pessoais (ADR-0111): marca logo, para a borda mandar mesmo se o resto do job falhar.
  const marcarAvisos = async () => {
    if (houveAvisoPessoal()) await c.agenda.gravar(CHAVE_AVISO_PESSOAL, '1', { validadeS: 86400 });
  };
  await marcarAvisos();
  await prazosDoTecnico(c);
  await marcarAvisos();
  const { importados } = await sincronizarVotacao(c.banco, c.agenda, { importar: pendente('votos') });
  const pedidosDoSite = await processarPedidosDoSite(c.banco, c.agenda, agoraDe(c), pendente);
  await marcarAvisos();
  const arquivosDoSite = await publicarSite(c, { recarregarVinculos: pendente('vinculos') });
  const rel = { comentarios: comentarios.length, resultados, votosDoSite: importados, pedidosDoSite, publicados, audiencia, arquivosDoSite };
  logDe(c)(`coletar: ${JSON.stringify(rel)}`);
  return rel;
}

/**
 * Técnico e Interesse (ADR-0111): Pedidos sem resposta no prazo valem como aceitos, Convites
 * expiram, Trocas casadas acontecem, a Fila chama quem tem vaga, e o Técnico sem decisão em 3
 * jogos sai. Quem pediu por comentário recebe a resposta lá.
 */
async function prazosDoTecnico(c: ContextoDoJob): Promise<void> {
  const agora = agoraDe(c);
  const avisos = await c.banco.transacao((b) => resolverPrazos(b, agora));
  const sairam = await c.banco.transacao((b) => conferirInatividade(b, agora));
  // Capitão ativo (ADR-0114): a faixa sai de quem ficou 3 jogos sem escolher nada.
  const comVinculo = await jogadoresComVinculo(c.agenda, { recarregar: false });
  const trocas = await c.banco.transacao((b) => conferirCapitaes(b, agora, comVinculo));
  if (trocas.length) logDe(c)(`Capitão: faixa trocada por inatividade em ${trocas.map((t) => t.time).join(', ')}.`);
  const responder = responderComentario(c);
  for (const a of avisos) {
    if (!/^\d+$/.test(a.ref)) continue; // só comentários do Instagram têm id numérico
    const u = (await c.banco.query<{ username: string }>(`SELECT username FROM jogador_todos WHERE id = $1`, [a.jogadorId])).rows[0];
    if (u) await responder(a.ref, `@${u.username} ${a.mensagem}`);
  }
  if (avisos.length || sairam.length) logDe(c)(`Técnico: ${avisos.length} decisão(ões) de prazo${sairam.length ? `; sem Técnico por inatividade: ${sairam.join(', ')}` : ''}.`);
}

// ------------------------------------------------------------------ partida

const horaBrasilia = (d: Date) => (d.getUTCHours() + FUSO_BRASILIA + 24) % 24;

/** Uma linha que explica a Liga para quem cai num post sem conhecer. */
export const O_QUE_E = 'Varzeão da Mata é a liga de futebol dos seguidores: cada partida é simulada lance a lance, narrada e vira Reels aqui no perfil.';

export function legendaDaPartida(d: DadosDoVideo, rodada: number): string {
  const { mandante, visitante } = d.resultado.times;
  const g = d.resultado.gols;
  const classico = nomeDoClassico(mandante, visitante);
  const nome = (t: TimeId) => FALA_DO_TIME[t].curto;
  const autores = d.resultado.lances
    .flatMap((l, i) => (l.tipo === 'GOL' && l.finalizador ? [{ f: l.finalizador, i }] : []))
    .map(({ f, i }) => {
      // Substituição: quem fez o gol é quem estava no lugar naquele lance, não o titular (ADR-0198).
      const quem = ocupanteNoLance(d.resultado, titularesDoResultado(d.resultado, f.lado), f.lado, f.indice, i);
      const arroba = d.nomes[f.lado][quem];
      const apelido = d.apelidos?.[f.lado]?.[quem];
      // Legenda: o apelido com o @ (marca a pessoa no post).
      return arroba && apelido ? `${apelido} (${arroba})` : arroba;
    })
    .filter((n): n is string => !!n);
  // Sem spoiler: o começo da legenda (o que aparece sem abrir) não traz placar nem autores dos gols.
  const linhas = [
    `⚽ ${nome(mandante)} × ${nome(visitante)}`,
    `${classico ? `${classico} · ` : ''}${d.subtitulo}`,
    '',
    O_QUE_E,
    'Quer jogar? Comente ENTRO + seu Time + sua posição. Exemplo: ENTRO ONÇA ATACANTE',
    '',
    `🏁 Resultado: ${nome(mandante)} ${g.mandante} × ${g.visitante} ${nome(visitante)}${d.resultado.prorrogacao && !d.resultado.penaltis ? ' (na prorrogação)' : ''}${d.resultado.penaltis ? ` (pênaltis ${d.resultado.penaltis.placar.mandante}–${d.resultado.penaltis.placar.visitante})` : ''}`,
    autores.length ? `Gols: ${[...new Set(autores)].join(', ')}` : '',
    'Replay e escalações no site (link na bio).',
    '',
    `#varzeaodamata ${d.amistoso ? '#amistoso' : ehRodadaDaSupercopa(rodada) ? '#supercopa' : ehRodadaDoMundial(rodada) ? '#mundialdamata' : ehRodadaDaCopa(rodada) ? '#copa' : `#rodada${rodada}`} #${IDENTIDADE[mandante].bicho} #${IDENTIDADE[visitante].bicho}`,
  ];
  return linhas.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}

interface LinhaJob {
  id: number;
  rodada_id: number;
  rodada: number;
  apito_inicial: string | Date;
  status: string;
  video_url: string | null;
  ig_container_id: string | null;
  fase: 'LIGA' | 'MATA_MATA';
  serie: Serie;
  /** Número da Temporada: a duração do Ao Vivo depende dela (Partida longa, ADR-0161). */
  temporada: number;
}

/** Partidas que o job `partida` deve tocar agora: apito nas próximas `janelaMin`, ainda não agendadas. */
export async function partidasPendentes(banco: Banco, agora: Date, janelaMin = 60): Promise<LinhaJob[]> {
  return (
    await banco.query<LinhaJob>(
      `SELECT p.id, p.rodada_id, r.numero AS rodada, r.fase, p.apito_inicial, p.status, p.video_url, p.ig_container_id, p.serie, t.numero AS temporada
       FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id
       WHERE p.status NOT IN ('AGENDADA', 'PUBLICADA') AND p.apito_inicial <= $1
       ORDER BY p.apito_inicial, p.serie`,
      [new Date(agora.getTime() + janelaMin * 60_000).toISOString()],
    )
  ).rows;
}

async function existe(caminho: string): Promise<boolean> {
  return stat(caminho).then(
    () => true,
    () => false,
  );
}

/** Sobe a Partida completa (com lances) para o bucket privado: a borda só entrega depois do Apito. */
async function guardarPartidaPrivada(c: ContextoDoJob, partidaId: number, apito: Date): Promise<void> {
  const { arquivos } = await exportarSite(c.banco, new Date(apito.getTime() + duracaoAoVivoMs('MATA_MATA', PRIMEIRA_TEMPORADA_COM_INTERVALO) + 60_000));
  const completa = arquivos.get(`partidas/${partidaId}.json`) as PartidaPublica | undefined;
  if (!completa) return;
  // Avisos do App (ADR-0042): a borda manda o aviso de gol só depois que ele aparece no Ao Vivo.
  const momentos = momentosDoAoVivo(completa);
  if (momentos) completa.momentos = momentos;
  await c.armazenamento.enviar('privado', `partidas/${partidaId}.json`, JSON.stringify(completa), { tipo: 'application/json' });
}

/**
 * Capa do Reels do Resumo (e do fim da Temporada): o quadro da abertura com o título
 * ("Resumo da Rodada 3"). O quadro 0 é só o campo, e a abertura acaba aos 3 s.
 */
export const CAPA_DO_RESUMO_MS = 2000;

/** Cria (ou reaproveita) o container e grava na agenda. Devolve o item agendado. */
async function agendar(c: ContextoDoJob, o: { tipo: ItemDaAgenda['tipo']; ref: number; videoUrl: string; capaUrl?: string; capaEmMs?: number; legenda: string; colaboradores?: string[]; containerAtual: string | null; publicarEm: Date; salvarContainer: (id: string) => Promise<void> }): Promise<ItemDaAgenda | null> {
  if (!c.ig) {
    logDe(c)(`${o.tipo} ${o.ref}: sem Instagram configurado, não agendou.`);
    return null;
  }
  let container = o.containerAtual;
  if (container) {
    const { status } = await c.ig.statusDoContainer(container).catch(() => ({ status: 'ERROR' as const }));
    if (status === 'ERROR' || status === 'EXPIRED') container = null;
  }
  if (!container) {
    const base = { videoUrl: o.videoUrl, legenda: o.legenda, ...(o.capaUrl ? { capaUrl: o.capaUrl } : {}), ...(o.capaEmMs !== undefined ? { capaEmMs: o.capaEmMs } : {}) };
    // Perfil do Time como colaborador (ADR-0100). O Instagram recusa a lista inteira por causa de um
    // @ ruim (trocado, perfil privado): aí tenta cada um sozinho, para o outro Time não perder o
    // convite. Se nenhum passar, o Reels sai só na conta da Liga: o jogo não pode ficar sem Reels.
    const todos = o.colaboradores ?? [];
    const listas = todos.length > 1 ? [todos, ...todos.map((u) => [u])] : todos.length ? [todos] : [];
    for (const colaboradores of listas) {
      container = await c.ig.criarReels({ ...base, colaboradores }).catch((e: Error) => {
        logDe(c)(`${o.tipo} ${o.ref}: colaboradores (${colaboradores.map((u) => `@${u}`).join(', ')}) recusados: ${e.message}.`);
        return null;
      });
      if (container) {
        if (colaboradores !== todos) logDe(c)(`${o.tipo} ${o.ref}: vai só com @${colaboradores[0]} de colaborador.`);
        break;
      }
    }
    if (!container && todos.length) logDe(c)(`${o.tipo} ${o.ref}: vai sem colaborador.`);
    container ??= await c.ig.criarReels(base);
    await o.salvarContainer(container);
  }
  await c.ig.esperarContainer(container);
  const item: ItemDaAgenda = { tipo: o.tipo, ref: o.ref, containerId: container, publicarEm: o.publicarEm.toISOString() };
  await gravarNaAgenda(c.agenda, item);
  return item;
}

/**
 * A etapa do Corte (ADR-0038): espera o Corte, lê os comentários, os votos e os pedidos do site
 * feitos até ele, escala, simula e guarda todas as Partidas pendentes do horário de `p` e publica
 * o site, para as Escalações aparecerem já no Corte. Não grava vídeo. Devolve false se o Corte
 * ainda não chegou e `esperarCorte` é false. Pode rodar em dois jobs ao mesmo tempo (escalar e
 * partida): a Escalação e a simulação travam a Partida no banco e a segunda vê o que a primeira fez.
 */
async function etapaDoCorte(c: ContextoDoJob, pendentes: LinhaJob[], p: LinhaJob, o: { esperarCorte?: boolean }): Promise<boolean> {
  const log = logDe(c);
  const dormir = c.dormir ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const apito = new Date(p.apito_inicial);
  const corte = new Date(apito.getTime() - CORTE_MINUTOS * 60_000);
  const falta = corte.getTime() - agoraDe(c).getTime();
  if (falta > 0) {
    if (o.esperarCorte === false) {
      log(`Partida ${p.id}: ainda não chegou o Corte (${corte.toISOString()}).`);
      return false;
    }
    log(`Partida ${p.id}: esperando o Corte (${Math.ceil(falta / 60_000)} min).`);
    await dormir(falta + 5_000);
  }
  // Quanto levou cada passo depois do Corte, para achar atraso pelo log.
  let desde = Date.now();
  const passos: string[] = [];
  const marcar = (passo: string) => {
    const t = Date.now();
    passos.push(`${passo} ${Math.round((t - desde) / 1000)} s`);
    desde = t;
  };
  const coments = await coletarComentarios(c, { dias: 1 });
  const votacao = { ...(await contextoDaVotacao(c.banco)), responder: responderComentario(c) };
  // Só os que mudam alguma coisa: reler um a um os já vistos atrasava a Escalação em minutos (ADR-0231).
  const aLer = await comentariosALer(c.banco, coments);
  for (const com of aLer) await processarComentario(c.banco, com, votacao);
  marcar(`${coments.length} comentários (${aLer.length} a ler)`);
  // Últimos votos do site antes de a votação fechar (ela fecha quando este jogo é escalado).
  if (votacao.rodadaEmVotacao !== null) await importarVotosDoSite(c.banco, c.agenda, votacao.rodadaEmVotacao);
  // Transferências pedidas pelo site até o Corte entram nesta Escalação.
  await processarPedidosDoSite(c.banco, c.agenda, agoraDe(c));
  const vinculos = await jogadoresComVinculo(c.agenda);
  marcar('votos, pedidos e Vínculos');
  // Com duas Séries há duas Partidas no mesmo horário: as duas ficam prontas antes de qualquer
  // Reels ser gravado, para estarem no Ao Vivo no Apito Inicial (ADR-0017).
  for (const q of pendentes) {
    if (q.status !== 'PENDENTE' || new Date(q.apito_inicial).getTime() !== apito.getTime()) continue;
    await rodarPartida(c.banco, q.id, { craque: (await craqueDaVez(c.banco, q))?.id ?? null, vinculos });
    await guardarPartidaPrivada(c, q.id, apito);
    q.status = 'SIMULADA';
    log(`Partida ${q.id}: escalada e simulada.`);
  }
  marcar('escalar e simular');
  await publicarSite(c, { vinculos }); // as Escalações aparecem no site já no Corte
  marcar('publicar o site');
  log(`Corte: ${passos.join('; ')}.`);
  return true;
}

/**
 * Job leve do Corte (ADR-0038): só a etapa do Corte, sem Chromium nem ffmpeg. As Escalações e o
 * Ao Vivo saem no horário mesmo se a instalação ou a gravação do vídeo falharem; o job partida
 * grava os Reels depois e, se este job não tiver rodado, faz a etapa do Corte ele mesmo.
 */
export async function jobEscalar(c: ContextoDoJob, o: { janelaMin?: number; esperarCorte?: boolean } = {}): Promise<number[]> {
  // Copa (ADR-0088): a etapa seguinte nasce assim que a anterior termina (Semifinais no mesmo dia das Quartas).
  const copa = await avancarCopaPendente(c.banco);
  if (copa !== 'NADA') logDe(c)(`Copa: ${copa}.`);
  // Mundial da Mata (ADR-0211): a fase seguinte nasce quando a do dia termina.
  const mundial = await avancarMundialPendente(c.banco);
  if (mundial !== 'NADA') logDe(c)(`Mundial: ${mundial}.`);
  // Amistosos (ADR-0129): o dia novo da Copa ou do Mata-mata ganha os seus.
  const amistosos = await criarAmistososPendentes(c.banco, agoraDe(c));
  if (amistosos) logDe(c)(`Amistosos: ${amistosos} criados.`);
  const supercopa = await c.banco.transacao((b) => fecharSupercopaPendente(b));
  if (supercopa) logDe(c)(`Supercopa: campeão ${supercopa}.`);
  const pendentes = await partidasPendentes(c.banco, agoraDe(c), o.janelaMin ?? 60);
  const p = pendentes.find((q) => q.status === 'PENDENTE');
  if (!p) {
    logDe(c)('escalar: nada a fazer agora.');
    return [];
  }
  if (!(await etapaDoCorte(c, pendentes, p, o))) return [];
  const apito = new Date(p.apito_inicial).getTime();
  return pendentes.filter((q) => q.status === 'SIMULADA' && new Date(q.apito_inicial).getTime() === apito).map((q) => q.id);
}

/**
 * Grava e sobe a narração do Ao Vivo de uma Partida que ainda não tem (Ao Vivo e Replay usam o
 * mesmo áudio). Uma falha só vai para o log; SEM_COTA avisa que a voz do dia acabou (ADR-0183).
 */
async function gravarNarracao(c: ContextoDoJob, partidaId: number, apito: Date, dados: DadosDoVideo, pasta: string): Promise<'OK' | 'FALHOU' | 'SEM_COTA'> {
  if (!c.gravarAoVivo) return 'FALHOU';
  const ja = (await c.banco.query<{ narracao_url: string | null }>(`SELECT narracao_url FROM partida WHERE id = $1`, [partidaId])).rows[0]?.narracao_url;
  if (ja) return 'OK';
  try {
    const arquivo = join(pasta, 'aovivo.m4a');
    await c.gravarAoVivo(dados, arquivo);
    const chave = `narracao/${randomUUID()}.m4a`;
    await c.armazenamento.enviar('publico', chave, new Uint8Array(await readFile(arquivo)), { tipo: 'audio/mp4', cache: 'public, max-age=31536000, immutable' });
    await c.banco.query(`UPDATE partida SET narracao_url = $2 WHERE id = $1`, [partidaId, c.armazenamento.urlPublica(chave)]);
    // A cópia que a borda entrega no Ao Vivo foi guardada antes da narração: guarda de novo, agora com ela.
    await guardarPartidaPrivada(c, partidaId, apito);
    return 'OK';
  } catch (e) {
    const mensagem = (e as Error).message;
    logDe(c)(`Partida ${partidaId}: sem narração do Ao Vivo (${mensagem}).`);
    return /^sem voz/.test(mensagem) ? 'SEM_COTA' : 'FALHOU'; // SemVoz do Locutor
  }
}

/** Até quanto tempo depois do Apito o job ainda refaz uma narração que faltou (ADR-0097). */
export const JANELA_DA_NARRACAO_MS = 48 * 3600_000;

/**
 * Partidas já jogadas que ficaram sem narração (falha da voz ou do envio ao R2) ganham a
 * narração no job `narracoes`, fora da fila do job partida (ADR-0197), para o Replay. Só o áudio: o resultado não muda, e as
 * falas já estão no cache de voz. Só as das últimas 48 h, para não refazer a Temporada antiga.
 */
export async function refazerNarracoes(c: ContextoDoJob): Promise<number[]> {
  if (!c.gravarAoVivo) return [];
  const agora = agoraDe(c);
  const faltam = (
    await c.banco.query<{ id: number; apito_inicial: Date | string; fase: 'LIGA' | 'MATA_MATA'; temporada: number }>(
      `SELECT p.id, p.apito_inicial, r.fase, t.numero AS temporada FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id
       WHERE p.narracao_url IS NULL AND p.status IN ('AGENDADA', 'PUBLICADA') AND p.apito_inicial > $1 AND p.apito_inicial <= $2
       ORDER BY p.apito_inicial`,
      [new Date(agora.getTime() - JANELA_DA_NARRACAO_MS).toISOString(), agora.toISOString()],
    )
  ).rows;
  const feitas: number[] = [];
  for (const p of faltam) {
    const apito = new Date(p.apito_inicial);
    // Só depois do fim do Ao Vivo: no meio do jogo, o áudio começaria fora de sincronia.
    if (agora.getTime() < apito.getTime() + duracaoAoVivoMs(p.fase, p.temporada)) continue;
    const pasta = await mkdtemp(join(tmpdir(), 'varzea-narracao-'));
    try {
      const r = await rodarPartida(c.banco, p.id, { craque: null });
      const narracao = await gravarNarracao(c, p.id, apito, r.dados, pasta);
      if (narracao === 'SEM_COTA') break; // as outras também falhariam: ficam para quando a cota voltar
      if (narracao === 'OK') {
        logDe(c)(`Partida ${p.id}: narração do Ao Vivo refeita para o Replay.`);
        feitas.push(p.id);
      }
    } finally {
      await rm(pasta, { recursive: true, force: true });
    }
  }
  return feitas;
}

/**
 * Regrava o Reels e a narração do Ao Vivo de uma Partida já jogada (ADR-0133), quando
 * saíram sem voz. O resultado não muda: a Partida não é simulada de novo. O Reels novo é
 * agendado para agora; o antigo sai da agenda (apagar o post antigo no Instagram é com o dono).
 */
export async function regravarPartida(c: ContextoDoJob, partidaId: number, o: { soReels?: boolean } = {}): Promise<void> {
  const log = logDe(c);
  const p = (
    await c.banco.query<LinhaJob>(
      `SELECT p.id, p.rodada_id, r.numero AS rodada, r.fase, p.apito_inicial, p.status, p.video_url, p.ig_container_id, p.serie, t.numero AS temporada
       FROM partida p JOIN rodada r ON r.id = p.rodada_id JOIN temporada t ON t.id = r.temporada_id WHERE p.id = $1`,
      [partidaId],
    )
  ).rows[0];
  if (!p) throw new Error(`Partida ${partidaId} não existe`);
  if (!['AGENDADA', 'PUBLICADA'].includes(p.status)) throw new Error(`Partida ${partidaId} ainda não foi jogada (${p.status})`);
  if (!c.gravarReels) throw new Error('regravar precisa do gravador');
  const apito = new Date(p.apito_inicial);
  if (agoraDe(c).getTime() < apito.getTime() + duracaoAoVivoMs(p.fase, p.temporada)) throw new Error(`Partida ${partidaId}: o Ao Vivo ainda não acabou`);
  // `soReels`: guarda a cota para o Reels; a narração que falta sai sozinha no job narracoes (ADR-0197).
  await c.banco.query(`UPDATE partida SET ${o.soReels ? '' : 'narracao_url = NULL, '}ig_container_id = NULL WHERE id = $1`, [partidaId]);
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-regravar-'));
  try {
    const saida = join(pasta, 'reels.mp4');
    const craque = await craqueDaVez(c.banco, p);
    // A Partida já passou de RENDERIZADA: o rodarPartida não grava de novo, então o gravador é chamado aqui.
    const r = await rodarPartida(c.banco, p.id, { craque: craque?.id ?? null, vinculos: await jogadoresComVinculo(c.agenda) });
    await c.gravarReels(r.dados, saida);
    const local = saida;
    const nome = `videos/${randomUUID()}`;
    await c.armazenamento.enviar('publico', `${nome}.mp4`, new Uint8Array(await readFile(local)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
    const videoUrl = c.armazenamento.urlPublica(`${nome}.mp4`);
    await c.banco.query(`UPDATE partida SET video_url = $2 WHERE id = $1`, [p.id, videoUrl]);
    let capaUrl: string | undefined;
    const capa = local.replace(/\.mp4$/, '-capa.jpg');
    if (await existe(capa)) {
      await c.armazenamento.enviar('publico', `${nome}-capa.jpg`, new Uint8Array(await readFile(capa)), { tipo: 'image/jpeg', cache: 'public, max-age=31536000, immutable' });
      capaUrl = c.armazenamento.urlPublica(`${nome}-capa.jpg`);
    }
    if (!o.soReels && (await gravarNarracao(c, p.id, apito, r.dados, pasta)) !== 'OK') log(`Partida ${p.id}: a narração do Ao Vivo fica para o job narracoes.`);
    // O item antigo sai da agenda: senão a sincronização marcaria a Partida com o post antigo.
    for (const chave of await c.agenda.listar('agenda/')) {
      const item = await c.agenda.ler<ItemDaAgenda>(chave);
      if (item?.tipo === 'PARTIDA' && item.ref === p.id) await c.agenda.apagar(chave);
    }
    const lados = (await c.banco.query<{ mandante_id: TimeId; visitante_id: TimeId }>(`SELECT mandante_id, visitante_id FROM partida WHERE id = $1`, [p.id])).rows[0]!;
    const item = await agendar(c, {
      tipo: 'PARTIDA',
      ref: p.id,
      videoUrl,
      ...(capaUrl ? { capaUrl } : {}),
      legenda: legendaDaPartida(r.dados, p.rodada),
      colaboradores: colaboradoresDaPartida(await perfisDosTimes(c.banco), lados.mandante_id, lados.visitante_id),
      containerAtual: null,
      publicarEm: agoraDe(c),
      salvarContainer: (id) => c.banco.query(`UPDATE partida SET ig_container_id = $2 WHERE id = $1`, [p.id, id]).then(() => {}),
    });
    if (item) await c.banco.query(`UPDATE partida SET status = 'AGENDADA' WHERE id = $1`, [p.id]);
    log(`Partida ${p.id}: regravada${item ? `, Reels novo agendado para ${item.publicarEm}` : ''}.`);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

export async function jobPartida(c: ContextoDoJob, o: { janelaMin?: number; esperarCorte?: boolean } = {}): Promise<number[]> {
  const log = logDe(c);
  const feitas: number[] = [];
  const pendentes = await partidasPendentes(c.banco, agoraDe(c), o.janelaMin ?? 60);
  if (!pendentes.length) log('partida: nada a fazer agora.');
  for (const p of pendentes) {
    const apito = new Date(p.apito_inicial);
    // Só escala depois do Corte, com os comentários feitos até ele (se o job escalar ainda não fez).
    if (p.status === 'PENDENTE' && !(await etapaDoCorte(c, pendentes, p, o))) continue;
    // O job escalar pode ter simulado depois da leitura acima: o status certo vem do banco.
    const agoraNoBanco = (await c.banco.query<{ status: LinhaJob['status'] }>(`SELECT status FROM partida WHERE id = $1`, [p.id])).rows[0]?.status;
    if (agoraNoBanco) p.status = agoraNoBanco;

    const craque = await craqueDaVez(c.banco, p);

    // Vídeo: grava se ainda não tem um link público (num runner novo, o arquivo local some).
    let videoUrl = p.video_url?.startsWith('http') ? p.video_url : null;
    const pasta = await mkdtemp(join(tmpdir(), 'varzea-job-'));
    try {
      const saida = join(pasta, 'reels.mp4');
      if (!videoUrl && p.status === 'RENDERIZADA' && !(p.video_url && (await existe(p.video_url.replace('file://', ''))))) {
        await c.banco.query(`UPDATE partida SET status = 'SIMULADA' WHERE id = $1`, [p.id]);
      }
      const opcoes = { craque: craque?.id ?? null, vinculos: await jogadoresComVinculo(c.agenda) };
      // Narração do Ao Vivo antes do Reels (ADR-0199): o Ao Vivo tem hora (o Apito); o Reels só
      // publica no fim do jogo. Falha aqui não atrapalha o Reels; o job narracoes refaz (ADR-0197).
      const simulada = await rodarPartida(c.banco, p.id, opcoes);
      await guardarPartidaPrivada(c, p.id, apito);
      await gravarNarracao(c, p.id, apito, simulada.dados, pasta);
      const r = c.gravarReels && !videoUrl ? await rodarPartida(c.banco, p.id, { ...opcoes, gravar: { gravador: c.gravarReels, saida } }) : simulada;
      await guardarPartidaPrivada(c, p.id, apito);
      let capaUrl: string | undefined;
      if (!videoUrl && r.video) {
        const local = r.video.replace('file://', '');
        const nome = `videos/${randomUUID()}`;
        await c.armazenamento.enviar('publico', `${nome}.mp4`, new Uint8Array(await readFile(local)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
        videoUrl = c.armazenamento.urlPublica(`${nome}.mp4`);
        await c.banco.query(`UPDATE partida SET video_url = $2 WHERE id = $1`, [p.id, videoUrl]);
        // Capa do Reels ("Time A x Time B" com os escudos), gravada junto com o vídeo.
        const capa = local.replace(/\.mp4$/, '-capa.jpg');
        if (await existe(capa)) {
          await c.armazenamento.enviar('publico', `${nome}-capa.jpg`, new Uint8Array(await readFile(capa)), { tipo: 'image/jpeg', cache: 'public, max-age=31536000, immutable' });
          capaUrl = c.armazenamento.urlPublica(`${nome}-capa.jpg`);
        }
      }
      if (!videoUrl) {
        log(`Partida ${p.id}: simulada, sem vídeo (gravador não configurado).`);
        feitas.push(p.id);
        continue;
      }
      // Publica quando o Ao Vivo acaba, para o Reels não estragar o jogo no site.
      const publicarEm = new Date(Math.max(apito.getTime() + duracaoAoVivoMs(p.fase, p.temporada), agoraDe(c).getTime()));
      const lados = (await c.banco.query<{ mandante_id: TimeId; visitante_id: TimeId }>(`SELECT mandante_id, visitante_id FROM partida WHERE id = $1`, [p.id])).rows[0]!;
      const item = await agendar(c, {
        tipo: 'PARTIDA',
        ref: p.id,
        videoUrl,
        ...(capaUrl ? { capaUrl } : {}),
        legenda: legendaDaPartida(r.dados, p.rodada),
        colaboradores: colaboradoresDaPartida(await perfisDosTimes(c.banco), lados.mandante_id, lados.visitante_id),
        containerAtual: p.ig_container_id,
        publicarEm,
        salvarContainer: (id) => c.banco.query(`UPDATE partida SET ig_container_id = $2 WHERE id = $1`, [p.id, id]).then(() => {}),
      });
      if (item) await c.banco.query(`UPDATE partida SET status = 'AGENDADA' WHERE id = $1`, [p.id]);
      const g = r.resultado.gols;
      log(`Partida ${p.id} (${horaBrasilia(apito)}h): ${g.mandante}×${g.visitante}${item ? `, Reels agendado para ${item.publicarEm}` : ''}.`);
      feitas.push(p.id);
    } finally {
      await rm(pasta, { recursive: true, force: true });
    }
  }
  if (pendentes.length) await publicarSite(c); // as Escalações aparecem no site
  return feitas;
}

// ------------------------------------------------------------------ resumo

/** O nome do dia da Copa sem o prefixo: "Oitavas de Clássico", "Quartas e Semifinais", "Final". */
const diaDaCopa = (rodada: number, copaDeVinte = false) => nomeDaRodadaDaCopa(rodada, copaDeVinte).replace(/^Copa: /, '');

/** "da Rodada 3", "da Copa (Oitavas de Clássico)", "das Semifinais", "da Final". */
function doDia(fase: 'LIGA' | 'MATA_MATA', rodada: number, copaDeVinte = false): string {
  const e = etapaDa(fase, rodada);
  return e === 'LIGA' ? `da Rodada ${rodada}` : e === 'COPA' ? `da Copa (${diaDaCopa(rodada, copaDeVinte)})` : e === 'SUPERCOPA' ? 'da Supercopa' : e === 'SEMIFINAL' ? 'das Semifinais' : 'da Final';
}

export function legendaDoResumo(d: DadosDoResumo): string {
  const etapa = etapaDa(d.fase, d.rodada);
  if (etapa === 'MUNDIAL' && d.mundial) return legendaDoMundial(d, d.mundial);
  // Na Copa (ADR-0088), os jogos são das duas Séries juntas: os placares não se dividem por Série.
  // A Supercopa (ADR-0118) segue a Copa: jogo das duas Séries, sem divisão por Série.
  const supercopa = etapa === 'SUPERCOPA';
  const copa = etapa === 'COPA' || supercopa;
  const comSeries = !!d.tabelaB;
  const placar = (p: DadosDoResumo['placares'][number]) =>
    `${p.hora}h  ${FALA_DO_TIME[p.mandante].curto} ${p.golsMandante} × ${p.golsVisitante} ${FALA_DO_TIME[p.visitante].curto}${p.penaltis ? ` (pênaltis ${p.penaltis.mandante}–${p.penaltis.visitante})` : ''}`;
  const vencedor = (p: DadosDoResumo['placares'][number]) =>
    p.penaltis ? (p.penaltis.mandante > p.penaltis.visitante ? p.mandante : p.visitante) : p.golsMandante > p.golsVisitante ? p.mandante : p.visitante;
  const daSerie = <T extends { serie?: Serie }>(xs: T[], serie: Serie) => xs.filter((x) => (x.serie ?? 'A') === serie);
  const series: Serie[] = comSeries ? ['A', 'B'] : ['A'];
  // Na Final, o campeão de cada Série (com duas Séries, a Final da B também está nos placares).
  const campeoes = etapa === 'FINAL' ? series.flatMap((serie) => daSerie(d.placares, serie).slice(0, 1).map((p) => ({ serie, time: vencedor(p) }))) : [];
  const placares = comSeries && !copa ? series.flatMap((serie) => [`Série ${serie}`, ...daSerie(d.placares, serie).map(placar)]) : d.placares.map(placar);
  // No último dia da Copa, o campeão da Copa (a votação do Craque do dia segue).
  const campeaoDaCopa = d.campeaoCopa ?? (copa && !supercopa && ehRodadaDaFinalDaCopa(d.rodada) && d.placares.length ? vencedor(d.placares[d.placares.length - 1]!) : null);
  const campeaoDaSupercopa = d.campeaoSupercopa ?? (supercopa && d.placares.length ? vencedor(d.placares[0]!) : null);
  // Sem @: a lista não marca ninguém (ADR-0011).
  const candidato = (c: DadosDoResumo['candidatos'][number], i: number) => `${c.rotulo ?? c.numero ?? i + 1} · ${c.username} (${FALA_DO_TIME[c.time].curto})`;
  const candidatos = comSeries
    ? series.flatMap((serie) => {
        const lista = daSerie(d.candidatos, serie);
        return lista.length ? [`Série ${serie}`, ...lista.map(candidato)] : [];
      })
    : d.candidatos.map(candidato);
  // Pontos corridos (ADR-0187): na última Rodada, os campeões, quem sobe e quem cai, e a votação da Temporada.
  const ultima = etapa === 'LIGA' && !!d.corridos?.ultima;
  const doTitulo = (t: TimeId, serie: Serie | undefined, texto: string) => `🏆 ${IDENTIDADE[t].nome} ${texto}${serie ? ` da Série ${serie}` : ''}`;
  const nomes = (ts: TimeId[]) => ts.map((t) => FALA_DO_TIME[t].curto).join(', ');
  const trocam = ultima && comSeries ? acessoEQueda(d) : null;
  const linhas = [
    `📋 ${etapa === 'LIGA' ? `Resumo da Rodada ${d.rodada}` : supercopa ? 'Resumo da Supercopa' : copa ? `Resumo da Copa (${diaDaCopa(d.rodada, d.copaDeVinte)})` : etapa === 'SEMIFINAL' ? 'Resumo das Semifinais' : 'Resumo da Final'} da Temporada ${d.temporada}`,
    ...placares,
    '',
    ...(d.destinosDaCopa
      ? [
          `✅ Direto às Quartas: ${d.destinosDaCopa.direto.map((t) => FALA_DO_TIME[t].curto).join(', ')}`,
          `🔁 Repescagem amanhã: ${d.destinosDaCopa.repescagem.map((j) => `${FALA_DO_TIME[j.mandante].curto} × ${FALA_DO_TIME[j.visitante].curto} (${j.hora}h)`).join(', ')}`,
          rankingPorSaldoNaCopa(d.temporada) ? 'A ordem é a do saldo de gols no Clássico.' : `A ordem é a da Fase de Liga da Temporada ${d.temporada - 1}.`,
          '',
        ]
      : []),
    ...(ultima && d.campeao ? [`${doTitulo(d.campeao, comSeries ? 'A' : undefined, 'é campeão')} da Temporada ${d.temporada}!`] : []),
    ...(ultima && d.campeaoB ? [`${doTitulo(d.campeaoB, 'B', 'é campeão')} da Temporada ${d.temporada}!`] : []),
    ...(trocam ? [`⬆️ Sobem para a Série A: ${nomes(trocam.sobem)}`, `⬇️ Caem para a Série B: ${nomes(trocam.caem)}`] : []),
    ...(ultima ? [''] : []),
    ...(d.jaCampeao?.length ? [...d.jaCampeao.map((j) => `${doTitulo(j.time, j.serie, 'já é campeão')}, com ${j.faltam} ${j.faltam === 1 ? 'Rodada' : 'Rodadas'} por jogar!`), ''] : []),
    ...(campeaoDaCopa ? [`🏆 ${IDENTIDADE[campeaoDaCopa].nome} é campeão da Copa da Temporada ${d.temporada}!`, ''] : []),
    ...(campeaoDaSupercopa ? [`🏆 ${IDENTIDADE[campeaoDaSupercopa].nome} é campeão da Supercopa da Temporada ${d.temporada}! A Janela de Transferências está aberta.`, ''] : []),
    // Anúncio do Craque da Rodada anterior: aqui o @ marca o eleito (é parabéns, não voto).
    ...[d.craqueDaRodada ? ['A', d.craqueDaRodada] : null, d.craqueDaRodadaB ? ['B', d.craqueDaRodadaB] : null].flatMap((x) => {
      if (!x) return [];
      const [serie, c] = x as [Serie, NonNullable<DadosDoResumo['craqueDaRodada']>];
      return [
        `⭐ Craque ${doDia(c.fase, c.rodada, d.copaDeVinte)}${comSeries && etapaDa(c.fase, c.rodada) !== 'COPA' && etapaDa(c.fase, c.rodada) !== 'SUPERCOPA' ? ` da Série ${serie}` : ''}: ${c.apelido ? `${c.apelido} (@${c.username})` : `@${c.username}`}, ${FALA_DO_TIME[c.time].curto}${c.votos ? `, com ${c.votos} ${c.votos === 1 ? 'voto' : 'votos'}` : ''}. Parabéns!`,
      ];
    }),
    ...(d.craqueDaRodada || d.craqueDaRodadaB ? [''] : []),
    ...(campeoes.length
      ? [
          ...campeoes.map((c) => `${IDENTIDADE[c.time].nome} é campeão ${comSeries ? `da Série ${c.serie} ` : ''}da Temporada ${d.temporada}!`),
          'Obrigado a todo mundo que jogou. A próxima Temporada vem aí.',
        ]
      : [
          comSeries
            ? `Quem é o Craque ${etapa === 'FINAL' || ultima ? 'da Temporada' : supercopa ? 'da Supercopa' : copa ? 'do dia' : 'da Rodada'} em cada Série? Comente a letra e o número (A3, B3), ou vote no site (link na bio):`
            : `Quem é o Craque ${etapa === 'FINAL' || ultima ? 'da Temporada' : supercopa ? 'da Supercopa' : copa ? 'do dia' : 'da Rodada'}? Comente só o número do seu escolhido, ou vote no site (link na bio):`,
          ...candidatos,
          comSeries ? 'Um voto por perfil em cada Série (vale o último) e um por aparelho no site.' : 'Um voto por perfil (vale o último) e um por aparelho no site.',
        ]),
    '',
    O_QUE_E,
    d.totalNovos ? `${d.totalNovos} ${d.totalNovos === 1 ? 'novo contratado' : 'novos contratados'} hoje. Quer jogar? Comente ENTRO + Time + posição.` : 'Quer jogar? Comente ENTRO + Time + posição.',
    '',
    etapa === 'LIGA' ? `#varzeaodamata #rodada${d.rodada}` : supercopa ? '#varzeaodamata #supercopa' : copa ? '#varzeaodamata #copa' : `#varzeaodamata #matamata`,
  ];
  return linhas.join('\n');
}

/** Legenda do Resumo de um dia do Mundial da Mata (ADR-0211): placares, a fase de amanhã ou o campeão e os prêmios. Sem votação. */
export function legendaDoMundial(d: DadosDoResumo, m: NonNullable<DadosDoResumo['mundial']>): string {
  const curto = (t: TimeId) => FALA_DO_TIME[t].curto;
  const placar = (p: DadosDoResumo['placares'][number]) =>
    `${p.hora}h  ${curto(p.mandante)} ${p.golsMandante} × ${p.golsVisitante} ${curto(p.visitante)}${p.penaltis ? ` (pênaltis ${p.penaltis.mandante}–${p.penaltis.visitante})` : ''}`;
  const nomeDaProxima = m.proxima === 'Final' ? 'a Final' : m.proxima === 'Semifinal' ? 'as Semifinais' : `as ${m.proxima}`;
  const linhas = [
    `🌍 Mundial da Mata, ${m.edicao}ª edição · ${m.fase === 'Semifinal' ? 'Semifinais' : m.fase}`,
    ...d.placares.map(placar),
    '',
    ...(d.final?.length && m.proxima ? [`📅 Amanhã, ${nomeDaProxima}:`, ...d.final.map((j) => `${j.hora}h  ${curto(j.mandante)} × ${curto(j.visitante)}`), ''] : []),
    ...(m.campeao
      ? [
          `🏆 ${IDENTIDADE[m.campeao].nome} é campeão do Mundial da Mata! A estrela branca, a mais rara do Varzeão, vai para o escudo.`,
          '',
          ...(m.premios ?? []).map((x) => `${x.premio === 'LUVA' ? '🧤' : x.premio === 'CHUTEIRA' ? '👟' : x.premio === 'GARCOM' ? '🎯' : '🧱'} ${NOME_DO_PREMIO_DO_MUNDIAL[x.premio]}: @${x.username} (${curto(x.time)}), ${x.legenda}`),
          ...(m.premios?.length ? [''] : []),
          'Amanhã a Supercopa abre a Temporada.',
        ]
      : []),
    '',
    O_QUE_E,
    d.totalNovos ? `${d.totalNovos} ${d.totalNovos === 1 ? 'novo contratado' : 'novos contratados'} hoje. Quer jogar? Comente ENTRO + Time + posição.` : 'Quer jogar? Comente ENTRO + Time + posição.',
    '',
    '#varzeaodamata #mundialdamata',
  ];
  return linhas.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}

/**
 * No dia seguinte à Final, às 18h, fecha a votação do Craque da Temporada, grava o anúncio e
 * agenda para as 19h. Devolve o id da Temporada (ou null se não era a hora).
 */
export async function jobCraqueDaTemporada(c: ContextoDoJob): Promise<number | null> {
  const log = logDe(c);
  const agora = agoraDe(c);
  const t = (
    await c.banco.query<{ id: number; numero: number; final_id: number; data: string | Date; craque_jogador_id: string | null }>(
      `SELECT t.id, t.numero, r.id AS final_id, r.data, t.craque_jogador_id::text AS craque_jogador_id
       FROM temporada t JOIN rodada r ON r.temporada_id = t.id AND ${SQL_RODADA_DECISIVA()}
       WHERE t.status = 'ENCERRADA' AND t.craque_status = 'PENDENTE'
       ORDER BY t.numero LIMIT 1`,
    )
  ).rows[0];
  if (!t) return null;
  const dia = typeof t.data === 'string' ? t.data.slice(0, 10) : t.data.toISOString().slice(0, 10);
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  const fechaEm = Date.UTC(a, m - 1, d + 1, 18 - FUSO_BRASILIA);
  if (agora.getTime() < fechaEm) return null;

  // Os votos comentados desde a última coleta (ela roda de hora em hora) entram antes de contar.
  await lerVotosAteOFechamento(c, t.final_id, fechaEm);
  // A próxima Temporada já nasce aqui: Rodada 1 dois dias depois deste anúncio. Com Supercopa
  // (ADR-0118), ela é no dia seguinte (domingo) e a Copa começa um dia depois (terça).
  // Mundial da Mata (ADR-0211): os dias dele vêm antes da Supercopa, e a Temporada anda junto.
  const diasDoMundial = await diasDoMundialNoBanco(c.banco, t.numero + 1);
  const proxima = await garantirProximaTemporada(c.banco, t.numero, somarDias(dia, ((await haveraSupercopa(c.banco, t.numero + 1)) || diasDoMundial ? 4 : 3) + diasDoMundial));
  // Ao abrir a Pré-temporada da T2, sozinhos: Rebalanceamento dentro da Série A (ADR-0058:
  // ninguém desce para a B) e Recompensa da Temporada 1 (ADR-0047), antes do Reels de
  // agradecimento (Programado, ADR-0051).
  if (proxima.numero === PRIMEIRA_TEMPORADA_COM_REGRAS_T2) {
    await rebalanceamentoAutomatico(c);
    await recompensaAutomatica(c);
  }
  await importarVotosDoSite(c.banco, c.agenda, t.final_id);
  // Com duas Séries, a B também elege o seu Craque da Temporada (ADR-0017).
  const craqueB = (await seriesDaTemporada(c.banco, t.id)).B.length ? await eleitoDaSerieB(c.banco, t.id, t.final_id) : null;
  let craqueId = t.craque_jogador_id;
  if (!craqueId) {
    const eleito = await craqueDaRodada(c.banco, t.final_id);
    if (!eleito) {
      // Sem Candidatos (ninguém com jogos suficientes): encerra sem Craque.
      await c.banco.query(`UPDATE temporada SET craque_status = 'PUBLICADO' WHERE id = $1`, [t.id]);
      await publicarSite(c);
      return t.id;
    }
    craqueId = eleito.id;
    await c.banco.query(`UPDATE temporada SET craque_jogador_id = $2 WHERE id = $1`, [t.id, craqueId]);
  }
  const { s, gols } = await numerosDoCraque(c.banco, t.id, t.final_id, craqueId);
  const b = craqueB ? await numerosDoCraque(c.banco, t.id, t.final_id, craqueB.id) : null;
  const publicarEm = new Date(Math.max(Date.UTC(a, m - 1, d + 1, HORA_DO_RESUMO - FUSO_BRASILIA), agora.getTime()));
  // Campeão, vice, artilheiro e melhor goleiro: os mesmos números da página de História.
  // Seleção da Temporada (ADR-0041): com ela, o melhor goleiro vira a Muralha.
  const destaques = await destaquesDaTemporadaNoBanco(c.banco, t.id, t.numero, (await seriesDaTemporada(c.banco, t.id)).B.length > 0);
  const historia = ((await exportarSite(c.banco, agora)).arquivos.get('liga.json') as LigaPublica).temporadas.find((x) => x.numero === t.numero);
  const dados: DadosDoResumo = {
    temporada: t.numero,
    ...(temPontosCorridos(t.numero)
      ? { rodada: (await estruturaDaTemporada(c.banco, t.id)).rodadasDaLiga, fase: 'LIGA' as const }
      : { rodada: (await estruturaDaTemporada(c.banco, t.id)).rodadaDaFinal, fase: 'MATA_MATA' as const }),
    placares: [],
    tabela: [],
    novosContratados: [],
    totalNovos: 0,
    candidatos: [],
    ...(historia?.campeao ? { campeao: historia.campeao } : {}),
    ...(historia?.serieB?.campeao ? { campeaoB: historia.serieB.campeao } : {}),
    ...(b ? { craqueDaTemporadaB: { username: b.s.username, apelido: b.s.apelido ?? null, time: b.s.time_id, posicao: b.s.posicao, notaMedia: Number(b.s.media), gols: b.gols, jogos: Number(b.s.jogos), votos: Number(b.s.votos) } } : {}),
    fimDaTemporada: {
      ...(historia?.artilheiro ? { artilheiro: { username: historia.artilheiro.username, apelido: historia.artilheiro.apelido ?? null, time: historia.artilheiro.time, posicao: historia.artilheiro.posicao, gols: historia.artilheiro.gols } } : {}),
      ...(historia?.goleiro && !destaques.length ? { goleiro: { username: historia.goleiro.username, apelido: historia.goleiro.apelido ?? null, time: historia.goleiro.time, notaMedia: historia.goleiro.notaMedia } } : {}),
      proxima,
      // Créditos dos Apoiadores (ADR-0108), a partir da T3.
      ...(temMoedas(t.numero) && (await creditosDaTemporada(c.banco, t.numero)).length ? { apoiadores: await creditosDaTemporada(c.banco, t.numero) } : {}),
    },
    ...(destaques.length ? { destaques } : {}),
    craqueDaTemporada: { username: s.username, apelido: s.apelido ?? null, time: s.time_id, posicao: s.posicao, notaMedia: Number(s.media), gols, jogos: Number(s.jogos), votos: Number(s.votos) },
  };
  let item: ItemDaAgenda | null = null;
  if (c.gravarResumo) {
    const pasta = await mkdtemp(join(tmpdir(), 'varzea-craque-'));
    try {
      const saida = join(pasta, 'craque.mp4');
      await c.gravarResumo({ ...dados, aparencias: await aparenciasEscolhidas(c.banco), itens: await itensEquipadosAtuais(c.banco), estrelas: await estrelasNoBanco(c.banco) }, saida);
      const chave = `videos/${randomUUID()}.mp4`;
      await c.armazenamento.enviar('publico', chave, new Uint8Array(await readFile(saida)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
      item = await agendar(c, {
        tipo: 'CRAQUE',
        ref: t.id,
        videoUrl: c.armazenamento.urlPublica(chave),
        capaEmMs: CAPA_DO_RESUMO_MS,
        legenda: legendaDoFimDaTemporada(t.numero, historia, { username: s.username, time: s.time_id, jogos: Number(s.jogos), gols, media: Number(s.media), votos: Number(s.votos) }, proxima, craqueB, await temExpansao(c.banco, t.id), await supercopaDaTemporada(c.banco, proxima.numero), await mundialDaTemporada(c.banco, proxima.numero)),
        containerAtual: null,
        publicarEm,
        salvarContainer: async () => {},
      });
    } finally {
      await rm(pasta, { recursive: true, force: true });
    }
  }
  await c.banco.query(`UPDATE temporada SET craque_status = $2, craque_revelado_em = $3 WHERE id = $1`, [t.id, item ? 'AGENDADO' : 'PUBLICADO', publicarEm.toISOString()]);
  log(`Craque da Temporada ${t.numero}: @${s.username}${item ? `, anúncio agendado para ${item.publicarEm}` : ''}.`);
  await publicarSite(c);
  return t.id;
}

/** Os números do Craque da Temporada para o anúncio: nota média, jogos, votos e gols. */
async function numerosDoCraque(banco: Banco, temporadaId: number, finalId: number, jogadorId: string) {
  const s = (
    await banco.query<{ username: string; apelido: string | null; time_id: TimeId; posicao: Posicao; media: string; jogos: string; votos: string }>(
      `SELECT j.username, j.apelido, j.time_id, j.posicao, c.nota AS media,
              (SELECT count(*) FROM escalacao e JOIN partida p ON p.id = e.partida_id JOIN rodada r ON r.id = p.rodada_id
                WHERE r.temporada_id = $3 AND e.jogador_id = j.id AND e.nota IS NOT NULL) AS jogos,
              (SELECT count(*) FROM voto_total v WHERE v.rodada_id = c.rodada_id AND v.jogador_id = j.id) AS votos
       FROM candidato c JOIN jogador_todos j ON j.id = c.jogador_id WHERE c.rodada_id = $1 AND j.id = $2`,
      [finalId, jogadorId, temporadaId],
    )
  ).rows[0]!;
  const gols = (
    await banco.query<{ desempenho: { gols: number } }>(
      `SELECT d AS desempenho FROM partida p JOIN rodada r ON r.id = p.rodada_id CROSS JOIN LATERAL jsonb_array_elements(p.resultado->'desempenhos') d
       WHERE r.temporada_id = $1 AND d->>'jogadorId' = $2`,
      [temporadaId, jogadorId],
    )
  ).rows.reduce((soma, x) => soma + (x.desempenho.gols ?? 0), 0);
  return { s, gols };
}

/** Elege (uma vez só) o Craque da Temporada da Série B: o Candidato da B mais votado na Final. */
async function eleitoDaSerieB(banco: Banco, temporadaId: number, finalId: number): Promise<{ id: string; username: string; time: TimeId } | null> {
  let id = (await banco.query<{ id: string | null }>(`SELECT craque_b_jogador_id::text AS id FROM temporada WHERE id = $1`, [temporadaId])).rows[0]?.id ?? null;
  if (!id) {
    id = (await craqueDaRodada(banco, finalId, 'B'))?.id ?? null;
    if (!id) return null;
    await banco.query(`UPDATE temporada SET craque_b_jogador_id = $2 WHERE id = $1`, [temporadaId, id]);
  }
  return (await banco.query<{ id: string; username: string; time: TimeId }>(`SELECT id::text AS id, username, time_id AS time FROM jogador WHERE id = $1`, [id])).rows[0] ?? null;
}

/** Cria a Temporada seguinte (se ainda não existe) e devolve número e dia da Rodada 1. */
export async function garantirProximaTemporada(banco: Banco, atual: number, inicio: string): Promise<{ numero: number; inicio: string }> {
  const existente = (await banco.query<{ inicio: string | Date }>(`SELECT inicio FROM temporada WHERE numero = $1`, [atual + 1])).rows[0];
  if (existente) return { numero: atual + 1, inicio: (existente.inicio instanceof Date ? existente.inicio.toISOString() : String(existente.inicio)).slice(0, 10) };
  await criarTemporada(banco, { numero: atual + 1, primeiraRodada: inicio, seed: Math.floor(Math.random() * 2 ** 31) });
  return { numero: atual + 1, inicio };
}

/** Legenda do Resumo da Temporada (o post do dia seguinte à Final). Marca só o Craque eleito. */
export function legendaDoFimDaTemporada(
  numero: number,
  h: LigaPublica['temporadas'][number] | undefined,
  craque: { username: string; time: TimeId; jogos: number; gols: number; media: number; votos: number },
  proxima: { numero: number; inicio: string },
  craqueB: { username: string; time: TimeId } | null = null,
  /** A Temporada marcou a Expansão (ADR-0093): a legenda anuncia os 4 Times novos. */
  expansao = false,
  /** A Supercopa que abre a próxima (ADR-0118): o jogo e o dia. */
  supercopa: { mandante: TimeId; visitante: TimeId; dia: string } | null = null,
  /** O Mundial da Mata que abre a próxima (ADR-0211): quantos Times e o primeiro dia. */
  mundial: { times: number; dia: string; edicao: number } | null = null,
): string {
  const nome = (t: TimeId) => FALA_DO_TIME[t].curto;
  const [, mes, dia] = proxima.inicio.split('-');
  const linhas = [
    `🏆 Resumo da Temporada ${numero} do Varzeão da Mata`,
    '',
    h?.campeao ? `Campeão: ${IDENTIDADE[h.campeao].nome}${h.vice ? ` (vice: ${nome(h.vice)})` : ''}` : '',
    `Craque da Temporada${craqueB ? ' (Série A)' : ''}: @${craque.username} (${nome(craque.time)}), ${craque.jogos} jogos, ${craque.gols} ${craque.gols === 1 ? 'gol' : 'gols'}, nota média ${craque.media.toFixed(1).replace('.', ',')} e ${craque.votos} votos da torcida`,
    craqueB ? `Craque da Temporada (Série B): @${craqueB.username} (${nome(craqueB.time)})` : '',
    h?.artilheiro ? `Artilheiro: ${h.artilheiro.username} (${nome(h.artilheiro.time)}), ${h.artilheiro.gols} ${h.artilheiro.gols === 1 ? 'gol' : 'gols'}` : '',
    h?.goleiro ? `Melhor goleiro: ${h.goleiro.username} (${nome(h.goleiro.time)}), nota média ${h.goleiro.notaMedia.toFixed(1).replace('.', ',')}` : '',
    '',
    expansao
      ? `🐾 A Liga cresceu! Na Temporada ${proxima.numero} entram 4 Times novos na Série B: ${TIMES_DA_EXPANSAO.map((t) => IDENTIDADE[t].nome).join(', ').replace(/, ([^,]*)$/, ' e $1')}. Desta vez ninguém cai da A, 2 sobem da B, e as duas Séries ficam com 10 Times. Quem começar num Time novo vira Fundador, e quem já joga pode trocar para eles de graça na Janela.`
      : '',
    '',
    mundial
      ? `🌍 Vem aí o ${mundial.edicao}º Mundial da Mata: os ${mundial.times} campeões das últimas 4 Temporadas num mata-mata, a partir de ${SEMANA[new Date(`${mundial.dia}T12:00:00Z`).getUTCDay()]} ${mundial.dia.slice(8, 10)}/${mundial.dia.slice(5, 7)}. Uma fase por dia, Final às 18h, e o campeão leva a estrela branca, a mais rara do Varzeão.`
      : '',
    supercopa
      ? `⚡ Supercopa: ${nome(supercopa.mandante)} × ${nome(supercopa.visitante)}, ${SEMANA[new Date(`${supercopa.dia}T12:00:00Z`).getUTCDay()]} ${supercopa.dia.slice(8, 10)}/${supercopa.dia.slice(5, 7)} às 18h, abrindo a Temporada ${proxima.numero}. A Janela de Transferências abre depois dela.`
      : '',
    `🏁 A Temporada ${proxima.numero} começa em ${dia}/${mes}${supercopa ? ', com a Copa' : ''}. Quer jogar? Comente ENTRO + Time + posição.`,
    O_QUE_E,
    '',
    '#varzeaodamata #craquedatemporada',
  ];
  return linhas.filter((l, i, a) => l !== '' || (a[i - 1] !== '' && i > 0)).join('\n');
}

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const;

/** O Mundial da Mata que abre a Temporada `numero` (ADR-0211), para a legenda do Resumo da anterior. */
async function mundialDaTemporada(banco: Banco, numero: number): Promise<{ times: number; dia: string; edicao: number } | null> {
  const times = await timesDoMundialNoBanco(banco, numero);
  if (!times.length) return null;
  const dia = (await banco.query<{ d: string | null }>(`SELECT to_char(min(r.data), 'YYYY-MM-DD') AS d FROM rodada r JOIN partida p ON p.rodada_id = r.id JOIN temporada t ON t.id = r.temporada_id WHERE t.numero = $1 AND p.copa_etapa = 'MUNDIAL'`, [numero])).rows[0]?.d;
  return dia ? { times: times.length, dia, edicao: edicaoDoMundial(numero) } : null;
}

/** Rebalanceia a T2 uma vez, dentro da Série A; um erro só vira log (o Craque da Temporada segue). Os avisos por DM não saem daqui. */
async function rebalanceamentoAutomatico(c: ContextoDoJob): Promise<void> {
  const log = logDe(c);
  try {
    const t2 = (await c.banco.query<{ id: number }>(`SELECT id FROM temporada WHERE numero = $1`, [PRIMEIRA_TEMPORADA_COM_REGRAS_T2])).rows[0];
    if (!t2 || (await c.banco.query(`SELECT 1 FROM rebalanceamento WHERE temporada_id = $1`, [t2.id])).rows.length) return;
    const r = await rebalancear(c.banco, { gravar: true, agora: agoraDe(c) });
    log(`Rebalanceamento da Temporada ${r.temporada}: ${r.plano.remanejados.length} Jogador(es) para os Times Primos da Série A, ${r.fundadores} Fundador(es).`);
    for (const x of r.plano.remanejados) log(`  @${x.jogador.username} (${x.jogador.posicao}): ${x.jogador.time} → ${x.para}`);
  } catch (e) {
    log(`Rebalanceamento não aplicado: ${(e as Error).message}`);
  }
}

/** Aplica a Recompensa da Temporada 1 uma vez; um erro só vira log (o Craque da Temporada segue). */
async function recompensaAutomatica(c: ContextoDoJob): Promise<void> {
  const log = logDe(c);
  try {
    if ((await c.banco.query(`SELECT 1 FROM selo_temporada1 LIMIT 1`)).rows.length) return;
    const r = await recompensarT1(c.banco, { gravar: true, agora: agoraDe(c) });
    const sobem = r.recompensados.filter((x) => x.ovrDepois > x.ovrAntes);
    log(`Recompensa da Temporada 1: Selo para ${r.recompensados.length}; ${sobem.length} subiram pelo Piso.`);
    for (const x of sobem) log(`  @${x.username} (${x.posicao}): OVR ${x.ovrAntes} → ${x.ovrDepois}`);
  } catch (e) {
    log(`Recompensa da Temporada 1 não aplicada: ${(e as Error).message}`);
  }
}

/**
 * Última leitura dos votos antes de fechar a votação (ADR-0076): só os comentários de voto feitos
 * até o fechamento; o resto fica para a coleta normal. Um erro do Instagram só vira log.
 */
export async function lerVotosAteOFechamento(c: ContextoDoJob, rodadaId: number, fechaEm: number): Promise<number> {
  try {
    const ctx = await contextoDaVotacao(c.banco);
    if (ctx.rodadaEmVotacao !== rodadaId) return 0;
    let registrados = 0;
    for (const com of await coletarComentarios(c)) {
      if (com.comentadoEm.getTime() > fechaEm || interpretar(com.texto).tipo !== 'VOTO') continue;
      if ((await processarComentario(c.banco, com, ctx)) === 'VOTO_REGISTRADO') registrados++;
    }
    logDe(c)(`Última leitura dos votos: ${registrados} voto(s) registrado(s).`);
    return registrados;
  } catch (e) {
    logDe(c)(`Última leitura dos votos falhou: ${(e as Error).message}`);
    return 0;
  }
}

export async function jobResumo(c: ContextoDoJob): Promise<number | null> {
  const log = logDe(c);
  const agora = agoraDe(c);
  if (await jobCraqueDaTemporada(c)) return null;
  // Copa (ADR-0088): avança antes de escolher a Rodada, para o Resumo do dia das Quartas sair com as Semifinais.
  const copa = await avancarCopaPendente(c.banco);
  if (copa !== 'NADA') log(`Copa: ${copa}.`);
  // Mundial da Mata (ADR-0211): a fase seguinte nasce quando a do dia termina.
  const mundial = await avancarMundialPendente(c.banco);
  if (mundial !== 'NADA') log(`Mundial: ${mundial}.`);
  const supercopa = await c.banco.transacao((b) => fecharSupercopaPendente(b));
  if (supercopa) log(`Supercopa: campeão ${supercopa}.`);
  // A Rodada mais recente com todas as Partidas simuladas e o Resumo ainda não agendado.
  const r = (
    await c.banco.query<{ id: number; temporada_id: number; numero: number; data: string | Date; resumo_status: string }>(
      `SELECT r.id, r.temporada_id, r.numero, r.data, r.resumo_status FROM rodada r
       WHERE r.resumo_status IN ('PENDENTE', 'RENDERIZADO')
         AND EXISTS (SELECT 1 FROM partida p WHERE p.rodada_id = r.id)
         AND NOT EXISTS (SELECT 1 FROM partida p WHERE p.rodada_id = r.id AND p.status IN ('PENDENTE', 'ESCALADA'))
       ORDER BY r.data DESC, r.numero DESC LIMIT 1`,
    )
  ).rows[0];
  if (!r) {
    log('resumo: nenhuma Rodada pronta para o Resumo.');
    return null;
  }
  await fecharRodada(c.banco, r.id);
  // Moedas (ADR-0087): Salário do dia, Seleção da Rodada e o Craque da Rodada anterior.
  await c.banco.transacao((b) => pagarRodada(b, r.id));
  // Depois da 7ª Rodada cria as Semifinais; depois delas, a Final; depois dela, encerra.
  const passo = await avancarMataMata(c.banco, r.temporada_id);
  if (passo !== 'NADA') log(`Mata-mata: ${passo}.`);
  // Pontos corridos (ADR-0187): na véspera, o jogo do título vai para o último horário.
  if (await ajustarUltimaRodada(c.banco, r.temporada_id, agora)) log('Última Rodada: horários ajustados.');
  // Amistosos (ADR-0129): depois de a Copa e o Mata-mata criarem o dia seguinte.
  const amistosos = await criarAmistososPendentes(c.banco, agora);
  if (amistosos) log(`Amistosos: ${amistosos} criados.`);
  if (passo === 'TEMPORADA_ENCERRADA') await c.banco.transacao((b) => pagarTitulos(b, r.temporada_id));
  const dados = await dadosDoResumo(c.banco, r.id);
  const dia = typeof r.data === 'string' ? r.data.slice(0, 10) : r.data.toISOString().slice(0, 10);
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number];
  const publicarEm = new Date(Math.max(Date.UTC(a, m - 1, d, HORA_DO_RESUMO - FUSO_BRASILIA), agora.getTime()));

  if (!c.gravarResumo) {
    log(`Rodada ${r.numero}: Candidatos definidos; sem gravador, não gravou o Resumo.`);
    return r.id;
  }
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-resumo-'));
  try {
    const saida = join(pasta, 'resumo.mp4');
    await c.gravarResumo({ ...dados, aparencias: await aparenciasEscolhidas(c.banco), itens: await itensEquipadosAtuais(c.banco), estrelas: await estrelasNoBanco(c.banco) }, saida);
    const chave = `videos/${randomUUID()}.mp4`;
    await c.armazenamento.enviar('publico', chave, new Uint8Array(await readFile(saida)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
    await c.banco.query(`UPDATE rodada SET resumo_status = 'RENDERIZADO' WHERE id = $1`, [r.id]);
    const item = await agendar(c, {
      tipo: 'RESUMO',
      ref: r.id,
      videoUrl: c.armazenamento.urlPublica(chave),
      capaEmMs: CAPA_DO_RESUMO_MS,
      legenda: legendaDoResumo(dados),
      containerAtual: null,
      publicarEm,
      salvarContainer: async () => {},
    });
    if (item) await c.banco.query(`UPDATE rodada SET resumo_status = 'AGENDADO' WHERE id = $1`, [r.id]);
    log(`Resumo ${nomeDaRodada(dados.fase, r.numero, dados.copaDeVinte)}${item ? ` agendado para ${item.publicarEm}` : ' gravado'}.`);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
  await publicarSite(c);
  return r.id;
}

/**
 * Regrava o Reels do Resumo de uma Rodada que já saiu sem voz (ADR-0133). Sem RODADA, a
 * última Rodada com o Resumo agendado ou publicado. Não fecha a Rodada nem paga de novo: só
 * grava, sobe e agenda para agora; o item antigo sai da agenda. Apagar o post antigo é com o dono.
 */
export async function regravarResumo(c: ContextoDoJob, rodadaId?: number): Promise<void> {
  const log = logDe(c);
  if (!c.gravarResumo) throw new Error('regravar precisa do gravador');
  const r = (
    await c.banco.query<{ id: number; numero: number; resumo_status: string }>(
      `SELECT id, numero, resumo_status FROM rodada
       WHERE ${rodadaId ? 'id = $1' : `resumo_status IN ('AGENDADO', 'PUBLICADO')`}
       ORDER BY data DESC, numero DESC LIMIT 1`,
      rodadaId ? [rodadaId] : [],
    )
  ).rows[0];
  if (!r) throw new Error('nenhuma Rodada com Resumo para regravar');
  if (!['AGENDADO', 'PUBLICADO'].includes(r.resumo_status)) throw new Error(`Rodada ${r.id}: o Resumo ainda não saiu (${r.resumo_status})`);
  const dados = await dadosDoResumo(c.banco, r.id);
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-regravar-resumo-'));
  try {
    const saida = join(pasta, 'resumo.mp4');
    await c.gravarResumo({ ...dados, aparencias: await aparenciasEscolhidas(c.banco), itens: await itensEquipadosAtuais(c.banco), estrelas: await estrelasNoBanco(c.banco) }, saida);
    const chave = `videos/${randomUUID()}.mp4`;
    await c.armazenamento.enviar('publico', chave, new Uint8Array(await readFile(saida)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
    for (const k of await c.agenda.listar('agenda/')) {
      const item = await c.agenda.ler<ItemDaAgenda>(k);
      if (item?.tipo === 'RESUMO' && item.ref === r.id) await c.agenda.apagar(k);
    }
    const item = await agendar(c, {
      tipo: 'RESUMO',
      ref: r.id,
      videoUrl: c.armazenamento.urlPublica(chave),
      capaEmMs: CAPA_DO_RESUMO_MS,
      legenda: legendaDoResumo(dados),
      containerAtual: null,
      publicarEm: agoraDe(c),
      salvarContainer: async () => {},
    });
    // AGENDADO de novo: quando o post novo sair, a votação do Craque passa a ler os comentários dele.
    if (item) await c.banco.query(`UPDATE rodada SET resumo_status = 'AGENDADO' WHERE id = $1`, [r.id]);
    log(`Resumo ${nomeDaRodada(dados.fase, r.numero, dados.copaDeVinte)}: regravado${item ? `, Reels novo agendado para ${item.publicarEm}` : ''}.`);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

export { ErroInstagram };

// ------------------------------------------------------------------ boas-vindas

/**
 * Resposta de boas-vindas para quem se inscreveu antes de a Liga responder as Inscrições.
 * Roda uma vez à mão; pula quem já tem resposta da Liga (pela API e pela lista guardada).
 */
export async function jobBoasVindas(c: ContextoDoJob, o: { enviar: boolean }): Promise<{ respondidos: number; pulados: number }> {
  if (!c.ig) throw new Error('Instagram não configurado.');
  const conta = (await c.ig.eu()).username.toLowerCase();
  const guardado = (await c.banco.query<{ valor: string[] }>(`SELECT valor FROM config WHERE chave = 'boas_vindas'`)).rows[0]?.valor ?? [];
  const feitos = new Set(guardado);
  const alvos = (
    await c.banco.query<{ ig_comment_id: string; username: string; time_id: TimeId; posicao: Posicao; ovr: number }>(
      `SELECT DISTINCT ON (j.id) c.ig_comment_id, j.username, j.time_id, j.posicao, j.ovr
         FROM jogador j JOIN comando c ON c.ig_user_id = j.ig_user_id AND c.resultado IN ('INSCRITO', 'REALOCADO')
        WHERE NOT j.banido ORDER BY j.id, c.comentado_em DESC`,
    )
  ).rows;
  const nome: Record<Posicao, string> = { GOL: 'goleiro', ZAG: 'zagueiro', LAT: 'lateral', VOL: 'volante', MEI: 'meia', PON: 'ponta', ATA: 'atacante' };
  let respondidos = 0;
  let pulados = 0;
  let sumidos = 0;
  for (const a of alvos) {
    if (feitos.has(a.ig_comment_id)) {
      pulados++;
      continue;
    }
    const quem = await c.ig.quemRespondeu(a.ig_comment_id).catch(() => null);
    if (quem === null) {
      logDe(c)(`@${a.username}: comentário não existe mais, pulado.`);
      sumidos++;
      continue;
    }
    if (quem.includes(conta)) {
      pulados++;
      continue;
    }
    const texto = `@${a.username} você entrou no Varzeão da Mata! Agora é ${nome[a.posicao]} ${doTime(a.time_id)}, OVR ${a.ovr}. Seu boneco já está no site (link na bio). ⚽`;
    if (!o.enviar) {
      logDe(c)(`(teste) ${texto}`);
      continue;
    }
    try {
      await c.ig.responder(a.ig_comment_id, texto);
      feitos.add(a.ig_comment_id);
      respondidos++;
      await c.banco.query(
        `INSERT INTO config (chave, valor) VALUES ('boas_vindas', $1) ON CONFLICT (chave) DO UPDATE SET valor = $1, atualizado_em = now()`,
        [JSON.stringify([...feitos])],
      );
      await new Promise((r) => setTimeout(r, 3000)); // devagar, para o Instagram não achar que é spam
    } catch (e) {
      logDe(c)(`Não respondeu @${a.username}: ${(e as Error).message}`);
    }
  }
  logDe(c)(`boas-vindas: ${respondidos} respondido(s), ${pulados} já tinham resposta, ${sumidos} comentário(s) apagado(s), ${alvos.length} inscrito(s).`);
  return { respondidos, pulados };
}
