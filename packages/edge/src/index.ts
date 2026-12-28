/**
 * Worker na borda (Cloudflare). Três trabalhos pequenos que precisam de relógio exato:
 *
 * - Cron a cada minuto: publica no Instagram os Reels cuja hora chegou (agenda no KV,
 *   gravada pelo GitHub Actions). Idempotente: confere o container antes de publicar.
 * - GET /partidas/:id — a Partida completa (com lances) do bucket privado, só depois do
 *   Apito Inicial; antes responde 425 com o horário. É o que alimenta o Ao Vivo do site.
 * - GET /dados/* — os JSON do site, do bucket público, com CORS (o site fica em outro domínio).
 * - POST /avisos e /avisos/desativar — Avisos do App (ADR-0042); o cron manda as notificações.
 * - GET /ao-vivo/:id (WebSocket) — Público e Reações do Ao Vivo, numa sala por Partida
 *   (Durable Object SalaAoVivo, ADR-0046). Só abre enquanto o Ao Vivo dura.
 * - POST /votos — voto do Craque pelo site, um por aparelho (ADR-0011). O job coletar traz
 *   os votos do KV para o banco e mantém `votacao-aberta` em dia.
 * - /admin — Painel do Dono (ADR-0121), atrás do Cloudflare Access (admin.varzeaodamata.com.br).
 */

import { dispararProgramadosAgora, dispararViradaAgora, FALA_DO_TIME, HORAS_DE_JOGO, serieDoCandidato, type Posicao, type TimeId } from '@liga/shared';
import { marcarPendencia } from './pendencias.js';
import { transferirJogador } from '../../worker/src/coletar.js';
import { aplicarPerfil } from '../../worker/src/perfil.js';
import { aplicarEscolha, capitaniaDoJogador, type Escolha } from '../../worker/src/temporada2.js';
import { mercadoDoJogador, painelDoTime } from '../../worker/src/painel.js';
import { carteiraDoJogador } from '../../worker/src/carteira.js';
import { HORA_DO_AVISO_DO_TREINO, avisarHoraDoTreino, comecarTreino, concluirTreino } from '../../worker/src/treino.js';
import { HORA_DO_AVISO_DAS_DICAS, avisarDicasNovas } from '../../worker/src/dicasDaLiga.js';
import { CHAVE_AVISO_PESSOAL, houveAvisoPessoal } from '../../worker/src/avisosPessoais.js';
import { aprovarTecnico, janelaDoTecnico, pedidosDeTecnico, recusarPedidoDeTecnico } from '../../worker/src/tecnico.js';
import { seriesAtivas } from '../../worker/src/series.js';
import { rotaDoAdmin, type AcoesDoAdmin, type EnvAdmin } from './admin.js';
import { bancoDeLeitura, comBanco } from './banco.js';
import { completarMetadadosDasSessoes, jogadoresVinculados, rotasDoVinculo, sessaoDe } from './vinculo.js';
import { rotaDoWebhook, type EnvWebhook } from './webhook.js';
import { rodarAvisos, rotaDosAvisos } from './avisos.js';
import { CABECALHO_FIM, CABECALHO_PARTIDA } from './salaAoVivo.js';
import { rotaDoApoie, type EnvApoie } from './apoie.js';
import { rotaDaConta, type EnvConta } from './conta.js';
import { avisosPendentes, decidirApoioAvulso } from '../../worker/src/apoioAvulso.js';

export { SalaAoVivo } from './salaAoVivo.js';

export interface Env extends EnvWebhook, EnvAdmin, EnvApoie, EnvConta {
  AGENDA: KVNamespace;
  PUBLICO: R2Bucket;
  PRIVADO: R2Bucket;
  IG_USER_ID: string;
  IG_API_VERSAO?: string;
  /** Segredo do Cloudflare Turnstile (anti-robô). Sem ele, o voto vale sem o desafio. */
  TURNSTILE_SECRET?: string;
  /** Token do GitHub (só Actions: escrita neste repositório) para disparar os jobs na hora certa. */
  GH_DISPARO_TOKEN?: string;
  /** dono/repositório dos workflows. */
  GH_REPOSITORIO?: string;
  /** Banco (Neon): a borda aplica na hora a Transferência e o perfil pedidos pelo site. */
  DATABASE_URL?: string;
  /** Avisos do App (ADR-0042): chave pública VAPID (não é segredo; o site usa a mesma). */
  VAPID_PUBLICA?: string;
  /** Chave privada VAPID. Segredo; sem ela, os Avisos ficam desligados. */
  VAPID_PRIVADA?: string;
  /** Contato que vai no pedido ao serviço de notificação (mailto: ou URL). */
  VAPID_CONTATO?: string;
  /** Salas do Ao Vivo (ADR-0046): uma por Partida. */
  SALAS?: DurableObjectNamespace;
}

export interface ItemDaAgenda {
  tipo: 'PARTIDA' | 'RESUMO' | 'CRAQUE' | 'APRESENTACAO' | 'AGRADECIMENTO';
  ref: number;
  containerId: string;
  publicarEm: string;
  publicadoEm?: string;
  mediaId?: string;
  erro?: string;
  tentativas?: number;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

const json = (dados: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra } });

// ------------------------------------------------------------------ publicação

type Fetch = typeof fetch;

async function graph<T>(f: Fetch, env: Env, token: string, metodo: 'GET' | 'POST', caminho: string, params: Record<string, string>): Promise<T> {
  // Token do login unificado (EAA…) fala com graph.facebook.com; o do login do Instagram, com graph.instagram.com.
  const base = token.startsWith('EAA') ? 'https://graph.facebook.com' : 'https://graph.instagram.com';
  const url = new URL(`${base}/${env.IG_API_VERSAO ?? 'v25.0'}/${caminho}`);
  const corpo = new URLSearchParams({ ...params, access_token: token });
  const r =
    metodo === 'GET'
      ? await f(`${url}?${corpo}`)
      : await f(url.toString(), { method: 'POST', body: corpo, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  const j = (await r.json()) as T & { error?: { message?: string; code?: number } };
  if (!r.ok || j.error) throw new Error(`Instagram ${r.status}: ${j.error?.message ?? r.statusText}`);
  return j;
}

/**
 * Horário do próximo item pendente. O cron lê só esta chave a cada minuto e lista a agenda
 * quando ela vence: o plano grátis do KV tem 1.000 listagens por dia (o cron roda 1.440 vezes).
 */
export const CHAVE_PROXIMA = 'agenda-proxima';

/** Publica tudo que venceu. Devolve as chaves publicadas (para log e testes). */
export async function publicarVencidos(env: Env, agora: Date, f: Fetch = fetch): Promise<string[]> {
  const proxima = await env.AGENDA.get<{ em: string }>(CHAVE_PROXIMA, 'json');
  if (!proxima || Date.parse(proxima.em) > agora.getTime()) return [];
  const feitas = await publicarDaLista(env, agora, f);
  // Recalcula a próxima: o item pendente mais cedo (os que falharam voltam em 1 min).
  const pendentes: string[] = [];
  for (const k of (await env.AGENDA.list({ prefix: 'agenda/' })).keys) {
    const item = await env.AGENDA.get<ItemDaAgenda>(k.name, 'json');
    if (item && !item.publicadoEm && (item.tentativas ?? 0) < 10) pendentes.push(item.publicarEm);
  }
  pendentes.sort();
  if (pendentes.length) {
    const em = new Date(Math.max(Date.parse(pendentes[0]!), agora.getTime() + 60_000)).toISOString();
    await env.AGENDA.put(CHAVE_PROXIMA, JSON.stringify({ em }));
  } else {
    await env.AGENDA.delete(CHAVE_PROXIMA);
  }
  return feitas;
}

async function publicarDaLista(env: Env, agora: Date, f: Fetch): Promise<string[]> {
  const limite = `agenda/${agora.toISOString()}`;
  const lista = await env.AGENDA.list({ prefix: 'agenda/' });
  // Chave = agenda/<ISO>/<tipo-ref>: comparar texto já compara horário.
  const vencidas = lista.keys.map((k) => k.name).filter((n) => n <= limite);
  if (!vencidas.length) return [];
  const token = (await env.AGENDA.get<{ token: string }>('ig/token', 'json'))?.token;
  if (!token) throw new Error('Sem token do Instagram no KV (ig/token). Rode o job coletar.');

  const feitas: string[] = [];
  for (const chave of vencidas) {
    const item = await env.AGENDA.get<ItemDaAgenda>(chave, 'json');
    if (!item || item.publicadoEm) continue;
    if ((item.tentativas ?? 0) >= 10) continue; // desiste; o erro fica no item
    try {
      // Se uma execução anterior publicou e caiu antes de marcar, não publica de novo.
      const st = await graph<{ status_code: string }>(f, env, token, 'GET', item.containerId, { fields: 'status_code' });
      let mediaId = item.containerId;
      if (st.status_code === 'FINISHED') {
        mediaId = (await graph<{ id: string }>(f, env, token, 'POST', `${env.IG_USER_ID}/media_publish`, { creation_id: item.containerId })).id;
      } else if (st.status_code !== 'PUBLISHED') {
        throw new Error(`container ${st.status_code}`);
      }
      await env.AGENDA.put(chave, JSON.stringify({ ...item, publicadoEm: agora.toISOString(), mediaId }));
      await marcarPendencia(env.AGENDA, 'publicados', agora);
      feitas.push(chave);
    } catch (e) {
      await env.AGENDA.put(chave, JSON.stringify({ ...item, erro: String((e as Error).message), tentativas: (item.tentativas ?? 0) + 1 }));
    }
  }
  return feitas;
}

/** Postura (T2): o Capitão é o primeiro da ordem com Vínculo; as sessões ficam no KV. */
const comVinculo = (env: Env) => jogadoresVinculados(env.AGENDA);

// ------------------------------------------------------------------ leitura

/**
 * Igual a duracaoAoVivoMs do @liga/shared: 5 min, 7 no Mata-mata (pênaltis); na Partida longa
 * (T4+, ADR-0161, campo `longa` no JSON da Partida) 8 e 10; com Intervalo e Prorrogação
 * (T6+, ADR-0210, campo `intervalo`) 8,5 e 13.
 */
const duracaoAoVivoMs = (fase?: string, longa?: boolean, intervalo?: boolean) => (intervalo ? (fase === 'MATA_MATA' ? 13 : 8.5) : fase === 'MATA_MATA' ? (longa ? 10 : 7) : longa ? 8 : 5) * 60_000;

export async function responder(req: Request, env: Env, agora = new Date(), f: Fetch = fetch): Promise<Response> {
  // Painel do Dono (ADR-0121): antes de tudo, sem CORS; sem o JWT do Access, 404.
  const admin = await rotaDoAdmin(req, env, () => acoesDoAdmin(env, agora, f), f, agora.getTime());
  if (admin) return admin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const webhook = await rotaDoWebhook(req, env);
  if (webhook) return webhook;
  const { pathname } = new URL(req.url);
  if (pathname === '/votos' && req.method === 'POST') return votar(req, env, agora, f);
  // Conta da Liga (ADR-0190): Google, link mágico e troca de Jogador.
  const conta = await rotaDaConta(req, env, agora, f).catch((e: Error) => json({ erro: `Não deu agora: ${e.message.slice(0, 200)}` }, 502));
  if (conta) return conta;
  const apoie = await rotaDoApoie(req, env, env.AGENDA, env.DATABASE_URL ? (fn) => comBanco(env.DATABASE_URL!, fn) : null, json, agora, f).catch((e: Error) => json({ ok: false, mensagem: `Não deu agora: ${e.message.slice(0, 200)}` }, 502));
  if (apoie) return apoie;
  const avisos = await rotaDosAvisos(req, env, (fn) => comBanco(env.DATABASE_URL!, fn), CORS, async (s) => (await sessaoDe(env, s))?.jogadorId ?? null).catch((e: Error) => json({ erro: `Não deu agora: ${e.message.slice(0, 200)}` }, 502));
  if (avisos) return avisos;
  const vinculo = await rotasDoVinculo(
    req,
    env,
    agora,
    async (metodo, caminho, params) => {
      const token = (await env.AGENDA.get<{ token: string }>('ig/token', 'json'))?.token;
      if (!token) throw new Error('Sem token do Instagram no KV (ig/token).');
      return graph(f, env, token, metodo, caminho, params);
    },
    (job) => dispararUm(env, job, f),
    async (p) => {
      if (!env.DATABASE_URL) return null;
      const r = await comBanco(env.DATABASE_URL, (b) =>
        b.transacao(async (t) => {
          if (p.tipo === 'ESCOLHA') {
            // Postura: o Capitão é o primeiro da ordem com Vínculo; as sessões ficam no KV.
            const r = await aplicarEscolha(t, p.jogadorId, p.escolha as Escolha, agora, () => comVinculo(env));
            return { resultado: r.ok ? 'SALVO' : 'RECUSADO', mensagem: r.mensagem };
          }
          if (p.tipo === 'PERFIL') {
            const r = await aplicarPerfil(t, p.jogadorId, { ...(p.visual !== undefined ? { visual: p.visual } : {}), ...(p.numero !== undefined ? { numero: p.numero } : {}), ...(p.apelido !== undefined ? { apelido: p.apelido } : {}) }, agora);
            return { resultado: r.ok ? 'SALVO' : 'RECUSADO', mensagem: r.mensagem };
          }
          const r = await transferirJogador(t, p.jogadorId, { times: p.time ? [p.time as TimeId] : [], ...(p.posicao ? { posicao: p.posicao as Posicao } : {}) }, { quando: agora, ref: `site:${p.jogadorId}:${agora.toISOString()}`, comVinculo: await comVinculo(env) });
          const m = r.mensagem ?? 'Pedido não entendido.';
          return { resultado: r.resultado, mensagem: m.charAt(0).toUpperCase() + m.slice(1) };
        }),
      );
      // Avisos pessoais na fila (ADR-0111): o cron manda no minuto seguinte.
      if (houveAvisoPessoal()) await env.AGENDA.put(CHAVE_AVISO_PESSOAL, '1', { expirationTtl: 86400 });
      return r;
    },
    async (jogadorId) => {
      if (!env.DATABASE_URL) return null;
      const b = bancoDeLeitura(env.DATABASE_URL);
      const vinculos = comVinculo(env);
      // Capitania, Painel do Time e Mercado (ADR-0111) ao mesmo tempo.
      const [capitania, painel, mercado] = await Promise.all([
        capitaniaDoJogador(b, jogadorId, agora, () => vinculos),
        vinculos.then((v) => painelDoTime(b, jogadorId, agora, v)).catch(() => null),
        mercadoDoJogador(b, jogadorId, agora).catch(() => null),
      ]);
      return { capitania, painel, mercado };
    },
    async (jogadorId) => (env.DATABASE_URL ? carteiraDoJogador(bancoDeLeitura(env.DATABASE_URL), jogadorId, agora) : null),
    async (jogadorId, pedido) => {
      if (!env.DATABASE_URL) return null;
      return comBanco<unknown>(env.DATABASE_URL, (b) =>
        pedido.acao === 'COMECAR' ? comecarTreino(b, jogadorId, pedido.habilidade, agora) : concluirTreino(b, jogadorId, pedido.sessaoId, pedido.tempos, agora),
      );
    },
  ).catch((e: Error) => json({ erro: `Não deu agora: ${e.message.slice(0, 200)}` }, 502));
  if (vinculo) return vinculo;
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ erro: 'método não permitido' }, 405);

  const sala = pathname.match(/^\/ao-vivo\/(\d+)$/);
  if (sala) return entrarNaSala(req, env, sala[1]!, agora);

  const m = pathname.match(/^\/partidas\/(\d+)(?:\/lances)?$/);
  if (m) {
    const obj = await env.PRIVADO.get(`partidas/${m[1]}.json`);
    if (!obj) return json({ erro: 'Partida não encontrada' }, 404, { 'cache-control': 'public, max-age=30' });
    const p = (await obj.json()) as { apito: string; fase?: string; situacao?: string; longa?: boolean; intervalo?: boolean };
    const apito = Date.parse(p.apito);
    if (agora.getTime() < apito) {
      const segundos = Math.ceil((apito - agora.getTime()) / 1000);
      return json({ erro: 'Ainda não começou', apito: p.apito }, 425, { 'retry-after': String(segundos), 'cache-control': 'no-store' });
    }
    const encerrada = agora.getTime() >= apito + duracaoAoVivoMs(p.fase, p.longa, p.intervalo);
    p.situacao = encerrada ? 'ENCERRADA' : 'AO_VIVO';
    return json(p, 200, { 'cache-control': encerrada ? 'public, max-age=86400' : 'public, max-age=30' });
  }

  if (pathname.startsWith('/dados/')) {
    const chave = decodeURIComponent(pathname.slice(1));
    if (chave.includes('..')) return json({ erro: 'caminho inválido' }, 400);
    const obj = await env.PUBLICO.get(chave);
    if (!obj) return json({ erro: 'não encontrado' }, 404, { 'cache-control': 'public, max-age=30' });
    return new Response(obj.body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', ...CORS } });
  }

  if (pathname === '/') return json({ ok: true, servico: 'Varzeão da Mata' });
  return json({ erro: 'não encontrado' }, 404);
}

/**
 * A sala do Ao Vivo de uma Partida: só abre entre o Apito Inicial e o fim do Ao Vivo, e só
 * por WebSocket. A sala recebe o instante do fim para se fechar sozinha.
 */
async function entrarNaSala(req: Request, env: Env, id: string, agora: Date): Promise<Response> {
  if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ erro: 'esperava WebSocket' }, 426);
  if (!env.SALAS) return json({ erro: 'sala desligada' }, 503);
  const obj = await env.PRIVADO.get(`partidas/${id}.json`);
  if (!obj) return json({ erro: 'Partida não encontrada' }, 404);
  const p = (await obj.json()) as { apito: string; fase?: string; longa?: boolean; intervalo?: boolean };
  const apito = Date.parse(p.apito);
  const fim = apito + duracaoAoVivoMs(p.fase, p.longa, p.intervalo);
  if (agora.getTime() < apito) return json({ erro: 'Ainda não começou', apito: p.apito }, 425);
  if (agora.getTime() >= fim) return json({ erro: 'O Ao Vivo acabou' }, 410);
  const cabecalhos = new Headers(req.headers);
  cabecalhos.set(CABECALHO_FIM, String(fim));
  cabecalhos.set(CABECALHO_PARTIDA, id);
  return env.SALAS.get(env.SALAS.idFromName(`partida-${id}`)).fetch(new Request(req.url, { headers: cabecalhos }));
}

// ------------------------------------------------------------------ voto pelo site

export const CHAVE_VOTACAO = 'votacao-aberta';
/** Quantos aparelhos podem votar da mesma rede (uma casa, um bar) na mesma votação. */
export const VOTOS_POR_IP = 4;

async function resumo(texto: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Com duas Séries, o voto da B fica numa chave à parte, para valer um voto em cada (ADR-0017). */
function sufixoDaSerie(numero: number): string {
  return serieDoCandidato(numero) === 'B' ? ':B' : '';
}

async function votar(req: Request, env: Env, agora: Date, f: Fetch): Promise<Response> {
  let corpo: { rodada?: unknown; numero?: unknown; aparelho?: unknown; turnstile?: unknown; sessao?: unknown };
  try {
    corpo = (await req.json()) as typeof corpo;
  } catch {
    return json({ erro: 'Corpo inválido' }, 400);
  }
  const rodada = Number(corpo.rodada);
  const numero = Number(corpo.numero);
  const aparelho = String(corpo.aparelho ?? '');
  if (!/^[a-z0-9-]{16,64}$/.test(aparelho)) return json({ erro: 'Aparelho inválido' }, 400);

  const aberta = await env.AGENDA.get<{ rodada: number; candidatos: number }>(CHAVE_VOTACAO, 'json');
  if (!aberta || aberta.rodada !== rodada) return json({ erro: 'Essa votação já fechou' }, 409);
  if (!Number.isInteger(numero) || numero < 1 || numero > aberta.candidatos) return json({ erro: 'Candidato inválido' }, 400);

  const ip = req.headers.get('cf-connecting-ip') ?? 'sem-ip';
  if (env.TURNSTILE_SECRET) {
    const r = await f('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(corpo.turnstile ?? ''), remoteip: ip }),
    });
    const v = (await r.json()) as { success?: boolean };
    if (!v.success) return json({ erro: 'Não deu para confirmar que você não é um robô. Tente de novo.' }, 403);
  }

  // Personagem vinculado (ADR-0013): o voto é do @, um por pessoa, e vale o último (como
  // no comentário). A coleta junta com os votos comentados desse @.
  if (typeof corpo.sessao === 'string' && corpo.sessao) {
    const s = await sessaoDe(env, corpo.sessao);
    if (s) {
      await env.AGENDA.put(`voto-vinculado/${rodada}/${s.jogadorId}${sufixoDaSerie(numero)}`, '', { metadata: { numero, em: agora.toISOString() }, expirationTtl: 14 * 86400 });
      await marcarPendencia(env.AGENDA, 'votos', agora);
      return json({ ok: true, numero, comoArroba: s.username });
    }
  }

  // Um voto por aparelho em cada Série: o primeiro vale.
  const chave = `voto-site/${rodada}/${aparelho}${sufixoDaSerie(numero)}`;
  const ja = await env.AGENDA.getWithMetadata<{ numero: number }>(chave);
  if (ja.metadata) return json({ ok: true, numero: ja.metadata.numero, jaVotou: true });

  const chaveIp = `voto-ip/${rodada}${sufixoDaSerie(numero)}/${await resumo(ip)}`;
  const daRede = Number((await env.AGENDA.get(chaveIp)) ?? 0);
  if (daRede >= VOTOS_POR_IP) return json({ erro: 'Muitos votos saindo dessa rede. Vote pelo Instagram, comentando o número.' }, 429);

  const fimTtl = 14 * 86400;
  await env.AGENDA.put(chave, '', { metadata: { numero, em: agora.toISOString() }, expirationTtl: fimTtl });
  await env.AGENDA.put(chaveIp, String(daRede + 1), { expirationTtl: fimTtl });
  await marcarPendencia(env.AGENDA, 'votos', agora);
  return json({ ok: true, numero });
}

// ------------------------------------------------------------------ relógio dos jobs

/**
 * O agendamento do GitHub atrasa e às vezes pula (e o da Liga precisa de hora certa). A borda,
 * que já roda a cada minuto, dispara os workflows por workflow_dispatch nos horários abaixo
 * (Brasília, UTC−3, sem horário de verão). O cron do GitHub fica de reserva; os jobs são
 * idempotentes e cada workflow tem seu grupo de concorrência.
 */
export function jobsDoMinuto(agora: Date): string[] {
  const local = new Date(agora.getTime() - 3 * 3600_000);
  const h = local.getUTCHours();
  const m = local.getUTCMinutes();
  const jobs: string[] = [];
  // Coleta a cada 10 minutos (:07, :17, :27…): quem comenta aparece logo.
  if (m % 10 === 7) jobs.push('coletar');
  // Logo depois do fim do Ao Vivo (5 min depois do apito): placar, tabela e Card no site.
  // Com duas Séries há jogo de hora em hora, das 9h às 18h com 20 Times (ADR-0093).
  else if (m === 5 && HORAS_DE_JOGO.includes(h)) jobs.push('coletar');
  // No mesmo minuto, os dois esperam o Corte (às :30): o escalar é leve e publica as Escalações
  // logo; o partida instala o vídeo e grava os Reels (ADR-0038). Sem jogo na hora, saem sem fazer nada.
  // Janela de :25 a :29 (ADR-0135): se a borda pular ou atrasar o minuto, os seguintes tentam de
  // novo; dispararJobs marca na AGENDA o que já saiu na hora e não repete.
  if (m >= 25 && m <= 29 && HORAS_DE_JOGO.includes(h + 1)) jobs.push(...JOBS_DO_CORTE);
  if (m === 10 && h === 18) jobs.push('resumo');
  // Reels Programados (ADR-0051): 90 e 60 minutos antes do horário de cada um. Os da virada da
  // Temporada (ADR-0226) tentam toda noite; o job só grava no dia certo.
  if (dispararProgramadosAgora(agora) || dispararViradaAgora(agora)) jobs.push('programados');
  return jobs;
}

/** Jobs de uma vez por hora que não podem se perder (ADR-0135). */
export const JOBS_DO_CORTE = ['escalar', 'partida'];

/** Chave da AGENDA que marca o job do Corte já disparado nesta hora (Brasília). */
export function chaveDoDisparo(job: string, agora: Date): string {
  const local = new Date(agora.getTime() - 3 * 3600_000);
  return `disparo/${job}/${local.toISOString().slice(0, 13)}`;
}

export async function dispararJobs(env: Env, agora: Date, f: Fetch = fetch): Promise<string[]> {
  const disparados: string[] = [];
  for (const job of jobsDoMinuto(agora)) {
    const doCorte = JOBS_DO_CORTE.includes(job);
    const chave = chaveDoDisparo(job, agora);
    if (doCorte && (await env.AGENDA.get(chave)) !== null) continue;
    if (!(await dispararUm(env, job, f))) continue;
    disparados.push(job);
    if (doCorte) await env.AGENDA.put(chave, agora.toISOString(), { expirationTtl: 3 * 3600 });
  }
  return disparados;
}

/** Dispara um workflow (origem=borda: só roda se LIGA_ATIVA=sim). */
export async function dispararUm(env: Env, job: string, f: Fetch = fetch): Promise<boolean> {
  // origem=borda: o workflow só roda se LIGA_ATIVA=sim (o "play" manual roda sempre).
  return dispararWorkflow(env, job, { origem: 'borda' }, f);
}

/** Dispara um workflow com os inputs dele (o GitHub recusa input que o workflow não declara). */
export async function dispararWorkflow(env: Env, job: string, inputs: Record<string, string>, f: Fetch = fetch): Promise<boolean> {
  if (!env.GH_DISPARO_TOKEN || !env.GH_REPOSITORIO) return false;
  const r = await f(`https://api.github.com/repos/${env.GH_REPOSITORIO}/actions/workflows/${job}.yml/dispatches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.GH_DISPARO_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'varzeao-edge',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ ref: 'master', inputs }),
  });
  if (!r.ok) console.error(`não disparou ${job}: ${r.status} ${await r.text()}`);
  return r.ok;
}

/**
 * O que o Painel do Dono faz (ADR-0121). A regra é a mesma da CLI (`pnpm liga tecnico`): aprovar
 * roda o aprovarTecnico com a Janela de agora; depois a coleta republica o site e, para quem nunca
 * jogou (pedido na DM), o workflow link-de-vinculo manda o link na DM (o link nunca passa pela borda).
 */
export function acoesDoAdmin(env: Env, agora: Date, f: Fetch = fetch): AcoesDoAdmin {
  const url = () => {
    if (!env.DATABASE_URL) throw new Error('A borda está sem DATABASE_URL.');
    return env.DATABASE_URL;
  };
  const marcarAvisos = async () => {
    if (houveAvisoPessoal()) await env.AGENDA.put(CHAVE_AVISO_PESSOAL, '1', { expirationTtl: 86400 });
  };
  return {
    async pendencias() {
      const b = bancoDeLeitura(url());
      const [pedidos, janela, { series }] = await Promise.all([pedidosDeTecnico(b), janelaDoTecnico(b, agora), seriesAtivas(b)]);
      const times = [...series.A, ...series.B].map((id) => ({ id, nome: FALA_DO_TIME[id].curto })).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
      // Expirar escreve: os Apoios avulsos vão pela conexão com transação.
      const apoios = await comBanco(url(), (t) => avisosPendentes(t, agora));
      return { janela, times, pedidos, apoios };
    },
    async aprovarTecnico(usuario, time) {
      const a = await comBanco(url(), (b) =>
        b.transacao(async (t) => aprovarTecnico(t, { username: usuario, igUserId: null, time: time as TimeId, agora, naJanela: await janelaDoTecnico(t, agora) })),
      );
      await marcarAvisos();
      const site = await dispararUm(env, 'coletar', f);
      const link = a.novo ? await dispararWorkflow(env, 'link-de-vinculo', { usuario }, f) : null;
      const nome = FALA_DO_TIME[time as TimeId]?.curto ?? time;
      const partes = [`@${usuario} é o Técnico (${nome})${a.pendurou ? ', e pendurou as chuteiras' : ''}.`];
      partes.push(site ? 'O site atualiza em 1 a 2 minutos.' : 'A coleta não foi disparada: o site atualiza na próxima coleta.');
      if (a.novo) partes.push(link ? 'O link de Vínculo vai na DM (precisa de mensagem dele nas últimas 24 h).' : 'O link de Vínculo não saiu: rode o workflow link-de-vinculo.');
      return { mensagem: partes.join(' '), novo: a.novo, pendurou: a.pendurou, site, link };
    },
    async decidirApoio(id, aprovar) {
      const ok = await comBanco(url(), (b) => b.transacao((t) => decidirApoioAvulso(t, id, aprovar ? 'APROVADO' : 'RECUSADO', agora)));
      await marcarAvisos();
      // O Selo e os créditos vêm do site: republica já.
      if (ok && aprovar) await dispararUm(env, 'coletar', f);
      return ok;
    },
    async recusarTecnico(id) {
      const r = await comBanco(url(), (b) => b.transacao((t) => recusarPedidoDeTecnico(t, id, agora)));
      await marcarAvisos();
      return !!r;
    },
  };
}

export default {
  fetch: (req: Request, env: Env) => responder(req, env),
  async scheduled(c: ScheduledController, env: Env, ctx: ExecutionContext) {
    // A hora do gatilho, não a de quando o Worker acordou: um atraso de segundos não muda o minuto.
    const agora = new Date(c.scheduledTime);
    ctx.waitUntil(
      completarMetadadosDasSessoes(env.AGENDA)
        .then((n) => {
          if (n) console.log(`sessões com metadados: ${n}`);
        })
        .catch((e: Error) => console.error(`metadados das sessões: ${e.message}`)),
    );
    ctx.waitUntil(
      publicarVencidos(env, agora).then((feitas) => {
        if (feitas.length) console.log(`publicados: ${feitas.join(', ')}`);
      }),
    );
    ctx.waitUntil(
      dispararJobs(env, agora).then((jobs) => {
        if (jobs.length) console.log(`disparados: ${jobs.join(', ')}`);
      }),
    );
    // "Hora do Treino" (ADR-0159): uma vez por dia, às 19h de Brasília; o envio sai no minuto seguinte.
    if (env.DATABASE_URL && agora.getUTCHours() === HORA_DO_AVISO_DO_TREINO + 3 && agora.getUTCMinutes() === 0) {
      ctx.waitUntil(
        comBanco(env.DATABASE_URL, (b) => avisarHoraDoTreino(b, agora))
          .then(async (n) => {
            if (n) await env.AGENDA.put(CHAVE_AVISO_PESSOAL, '1', { expirationTtl: 86400 });
          })
          .catch((e: Error) => console.error(`hora do treino: ${e.message}`)),
      );
    }
    // "Dicas novas" (ADR-0192): uma vez por Temporada com Dica nova, às 10h de Brasília.
    if (env.DATABASE_URL && agora.getUTCHours() === HORA_DO_AVISO_DAS_DICAS + 3 && agora.getUTCMinutes() === 0) {
      ctx.waitUntil(
        comBanco(env.DATABASE_URL, (b) => avisarDicasNovas(b))
          .then(async (n) => {
            if (n) await env.AGENDA.put(CHAVE_AVISO_PESSOAL, '1', { expirationTtl: 86400 });
          })
          .catch((e: Error) => console.error(`dicas novas: ${e.message}`)),
      );
    }
    ctx.waitUntil(
      rodarAvisos(env, agora, (fn) => comBanco(env.DATABASE_URL!, fn))
        .then((n) => {
          if (n) console.log(`avisos enviados: ${n}`);
        })
        .catch((e: Error) => console.error(`avisos: ${e.message}`)),
    );
  },
} satisfies ExportedHandler<Env>;
