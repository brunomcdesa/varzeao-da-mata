/**
 * Conta da Liga (ADR-0190). A Conta é onde o Vínculo mora: entra-se com Google ou com um link
 * mágico no e-mail, e cada @ entra na Conta uma vez só, provado pela DM (código VZ ou link de
 * Vínculo). Depois disso, qualquer aparelho com a Conta pega uma sessão de Jogador e o resto do
 * site segue como antes (as rotas do Vínculo continuam falando com a sessão de Jogador).
 *
 *   GET  /conta/opcoes                                        → {google, email}
 *   POST /conta/email     {email, volta?, vinculoToken?}       → {ok, email} (manda o link mágico)
 *   GET  /conta/google?volta=&vinculo=                         → 302 para o Google
 *   GET  /conta/google/volta?code=&state=                      → 302 para o site (#/entrar/<token>)
 *   POST /conta/entrar    {token, sessoesAntigas?}             → {contaSessao, conta, volta?, ativo?}
 *   POST /conta/eu        {contaSessao}                        → {conta}
 *   POST /conta/usar      {contaSessao, jogadorId}             → {sessao, jogadorId, username}
 *   POST /conta/tirar     {contaSessao, jogadorId}             → {conta}
 *   POST /conta/sair      {contaSessao, sessao?}               → {ok}
 *
 * No KV ficam só hashes das sessões e dos tokens; o e-mail fica na Conta (para mandar o link).
 */
import { aleatorio, chaveDoLink, corpo, gravarSessao, hash, sessaoValida, type LinkDeVinculo, type SessaoVinculada } from './vinculo.js';
import { marcarPendencia } from './pendencias.js';
import { contaDaLiga, temporadaDoApp } from '@liga/shared';

export interface EnvConta {
  AGENDA: KVNamespace;
  /** dados/liga.json: a Conta só liga a partir da T5. */
  PUBLICO: R2Bucket;
  /** Envio de e-mail da Cloudflare (binding send_email). Sem ele, o link mágico fica desligado. */
  EMAIL?: SendEmail;
  /** Remetente do link mágico, num domínio ligado ao Email Service. */
  EMAIL_REMETENTE?: string;
  /** Cliente OAuth do Google (não é segredo). Sem ele (ou sem o segredo), o botão some. */
  GOOGLE_CLIENT_ID?: string;
  /** Segredo do cliente OAuth do Google (wrangler secret). */
  GOOGLE_CLIENT_SECRET?: string;
  /** Endereço do site, para onde o link e o Google mandam de volta. */
  SITE_URL?: string;
}

export interface JogadorDaConta {
  jogadorId: string;
  username: string;
  vinculadoEm: string;
}

export interface Conta {
  id: string;
  email: string;
  jogadores: JogadorDaConta[];
  criadaEm: string;
}

interface SessaoDaConta {
  contaId: string;
  criadaEm: string;
}

/** Pedido de entrada, criado pelo e-mail ou pela volta do Google; o token vai na URL do site. */
interface Entrada {
  email: string;
  volta?: string;
  /** Hash do token de um link de Vínculo aberto antes de entrar (ADR-0082). */
  vinculo?: string;
  criadaEm: string;
}

export const VALIDADE_ENTRADA_S = 15 * 60;
const VALIDADE_SESSAO_S = 365 * 86400;
const EMAILS_POR_HORA = 3;
const PEDIDOS_POR_IP_POR_HORA = 10;
const MAX_JOGADORES = 10;

const k = {
  conta: (id: string) => `conta/dados/${id}`,
  email: (h: string) => `conta/email/${h}`,
  doJogador: (jogadorId: string) => `conta/do-jogador/${jogadorId}`,
  sessao: (h: string) => `conta/sessao/${h}`,
  entrada: (h: string) => `conta/entrada/${h}`,
  google: (estado: string) => `conta/google-estado/${estado}`,
};

const CORS = { 'access-control-allow-origin': '*' };
const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS } });

export function normalizarEmail(e: unknown): string | null {
  if (typeof e !== 'string') return null;
  const s = e.trim().toLowerCase();
  return s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s : null;
}

/** "bruno@gmail.com" → "bru•••@gmail.com". */
export function mascararEmail(e: string): string {
  const [nome, dominio] = e.split('@');
  return `${(nome ?? '').slice(0, Math.min(3, Math.max(1, (nome ?? '').length - 1)))}•••@${dominio ?? ''}`;
}

/** Só caminhos do próprio site ("#/jogador/7"), nunca outro endereço. */
export function voltaSegura(v: unknown): string | undefined {
  return typeof v === 'string' && /^#\/[A-Za-z0-9/_-]{0,80}$/.test(v) ? v : undefined;
}

const contaPublica = (c: Conta) => ({ email: mascararEmail(c.email), jogadores: c.jogadores.map((j) => ({ jogadorId: j.jogadorId, username: j.username })) });

export async function contaDaSessao(agenda: KVNamespace, contaSessao: unknown): Promise<Conta | null> {
  if (!sessaoValida(contaSessao)) return null;
  const s = await agenda.get<SessaoDaConta>(k.sessao(await hash(contaSessao)), 'json');
  return s ? agenda.get<Conta>(k.conta(s.contaId), 'json') : null;
}

export const contaPorId = (agenda: KVNamespace, id: string) => agenda.get<Conta>(k.conta(id), 'json');

async function gravarConta(agenda: KVNamespace, c: Conta) {
  await agenda.put(k.conta(c.id), JSON.stringify(c));
}

/** A Conta do e-mail; cria na primeira entrada. Google e link mágico com o mesmo e-mail caem na mesma Conta. */
async function contaDoEmail(agenda: KVNamespace, email: string, agora: Date): Promise<Conta> {
  const chave = k.email(await hash(email));
  const id = await agenda.get(chave);
  const existente = id ? await agenda.get<Conta>(k.conta(id), 'json') : null;
  if (existente) return existente;
  const nova: Conta = { id: aleatorio(12), email, jogadores: [], criadaEm: agora.toISOString() };
  await gravarConta(agenda, nova);
  await agenda.put(chave, nova.id);
  return nova;
}

/** Apaga as sessões de Jogador de um @ (quando ele muda de Conta). */
async function revogarSessoesDoJogador(agenda: KVNamespace, jogadorId: string) {
  let cursor: string | undefined;
  do {
    const lista = await agenda.list<{ jogadorId?: string }>({ prefix: 'vinculo/sessao/', ...(cursor ? { cursor } : {}) });
    for (const chave of lista.keys) if (chave.metadata?.jogadorId === jogadorId) await agenda.delete(chave.name);
    cursor = lista.list_complete ? undefined : lista.cursor;
  } while (cursor);
}

/** Apaga todas as chaves de um prefixo cujo valor passa no teste (usado para sessões e entradas da Conta). */
async function apagarDoPrefixo(agenda: KVNamespace, prefixo: string, deveApagar: (valor: unknown) => boolean) {
  let cursor: string | undefined;
  do {
    const lista = await agenda.list({ prefix: prefixo, ...(cursor ? { cursor } : {}) });
    for (const chave of lista.keys) if (deveApagar(await agenda.get(chave.name, 'json'))) await agenda.delete(chave.name);
    cursor = lista.list_complete ? undefined : lista.cursor;
  } while (cursor);
}

/**
 * Apaga a Conta a pedido da pessoa (LGPD): o e-mail, as sessões da Conta, o pedido de entrada
 * em aberto e a ligação com cada @. Os @ e os Jogadores ficam na Liga; só caem as sessões de
 * Jogador, e o Vínculo antigo do navegador volta a valer só entrando de novo.
 */
export async function apagarConta(agenda: KVNamespace, conta: Conta): Promise<void> {
  for (const j of conta.jogadores) {
    await agenda.delete(k.doJogador(j.jogadorId));
    await revogarSessoesDoJogador(agenda, j.jogadorId);
  }
  await apagarDoPrefixo(agenda, 'conta/sessao/', (v) => (v as SessaoDaConta | null)?.contaId === conta.id);
  await apagarDoPrefixo(agenda, 'conta/entrada/', (v) => (v as Entrada | null)?.email === conta.email);
  await agenda.delete(k.email(await hash(conta.email)));
  await agenda.delete(k.conta(conta.id));
}

/**
 * Põe o @ na Conta (já provado pela DM ou por uma sessão de Jogador válida). Um @ fica numa
 * Conta só: se estava em outra, sai dela e as sessões antigas dele caem.
 */
export async function ligarJogador(agenda: KVNamespace, conta: Conta, j: { jogadorId: string; username: string }, agora: Date): Promise<Conta> {
  const anterior = await agenda.get(k.doJogador(j.jogadorId));
  if (anterior && anterior !== conta.id) {
    const outra = await agenda.get<Conta>(k.conta(anterior), 'json');
    if (outra) await gravarConta(agenda, { ...outra, jogadores: outra.jogadores.filter((x) => x.jogadorId !== j.jogadorId) });
    await revogarSessoesDoJogador(agenda, j.jogadorId);
  }
  const atual = (await agenda.get<Conta>(k.conta(conta.id), 'json')) ?? conta;
  const jogadores = atual.jogadores.filter((x) => x.jogadorId !== j.jogadorId);
  jogadores.unshift({ jogadorId: j.jogadorId, username: j.username, vinculadoEm: agora.toISOString() });
  const nova = { ...atual, jogadores: jogadores.slice(0, MAX_JOGADORES) };
  await gravarConta(agenda, nova);
  await agenda.put(k.doJogador(j.jogadorId), conta.id);
  return nova;
}

/** Uma sessão de Jogador nova para este aparelho (as rotas do Vínculo continuam iguais). */
export async function novaSessaoDeJogador(agenda: KVNamespace, j: { jogadorId: string; username: string }, agora: Date): Promise<string> {
  const sessao = aleatorio(32);
  const s: SessaoVinculada = { jogadorId: j.jogadorId, username: j.username, vinculadoEm: agora.toISOString() };
  await gravarSessao(agenda, await hash(sessao), s);
  await marcarPendencia(agenda, 'vinculos', agora);
  return sessao;
}

/** Gasta um link de Vínculo pelo hash do token. Null se venceu ou já foi usado. */
export async function gastarLinkDeVinculo(agenda: KVNamespace, hashDoToken: string, agora: Date): Promise<LinkDeVinculo | null> {
  const chave = chaveDoLink(hashDoToken);
  const link = await agenda.get<LinkDeVinculo>(chave, 'json');
  if (link) await agenda.delete(chave);
  return link && Date.parse(link.expiraEm) > agora.getTime() ? link : null;
}

async function limite(agenda: KVNamespace, chave: string, max: number, agora: Date): Promise<boolean> {
  const c = `${chave}/${agora.toISOString().slice(0, 13)}`;
  const usados = Number((await agenda.get(c)) ?? 0);
  if (usados >= max) return false;
  await agenda.put(c, String(usados + 1), { expirationTtl: 3600 });
  return true;
}

async function criarEntrada(agenda: KVNamespace, e: Entrada): Promise<string> {
  const token = aleatorio(32);
  await agenda.put(k.entrada(await hash(token)), JSON.stringify(e), { expirationTtl: VALIDADE_ENTRADA_S });
  return token;
}

const site = (env: EnvConta) => (env.SITE_URL ?? 'https://varzeaodamata.com.br').replace(/\/$/, '');
const googleLigado = (env: EnvConta) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export function textoDoEmail(link: string, base = 'https://varzeaodamata.com.br') {
  const assunto = 'Seu link para entrar no Varzeão da Mata';
  const text = `Toque no link para entrar na Liga:\n\n${link}\n\nEle vale 15 minutos e só funciona uma vez. Se não foi você, é só ignorar.`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#24170e">
<p style="text-align:center;margin:16px 0 4px"><img src="${base}/icones/icone-192.png" width="96" height="96" alt="Varzeão da Mata" style="border-radius:50%"></p>
<h2 style="color:#132a1c;text-align:center">Entrar no Varzeão da Mata</h2>
<p style="text-align:center">Toque no botão para entrar na sua Conta da Liga.</p>
<p style="text-align:center"><a href="${link}" style="display:inline-block;background:#f2b705;color:#24170e;padding:12px 20px;text-decoration:none;font-weight:bold">Entrar na Liga</a></p>
<p style="font-size:13px;color:#6b5640;text-align:center">O link vale 15 minutos e só funciona uma vez. Se não foi você, é só ignorar.</p></div>`;
  return { assunto, text, html };
}

/** Lê o e-mail do id_token que o próprio Google devolveu no /token (canal direto, TLS). */
export function emailDoIdToken(idToken: string, clientId: string): string | null {
  try {
    const parte = idToken.split('.')[1] ?? '';
    const p = JSON.parse(atob(parte.replace(/-/g, '+').replace(/_/g, '/'))) as { aud?: string; iss?: string; email?: string; email_verified?: boolean | string };
    if (p.aud !== clientId) return null;
    if (p.iss !== 'https://accounts.google.com' && p.iss !== 'accounts.google.com') return null;
    if (p.email_verified !== true && p.email_verified !== 'true') return null;
    return normalizarEmail(p.email);
  } catch {
    return null;
  }
}

const redirecionar = (url: string) => new Response(null, { status: 302, headers: { location: url, 'cache-control': 'no-store' } });

/** A Conta vale a partir da T5, já na Pré-temporada (ADR-0190). Antes, o Vínculo segue como sempre. */
export async function contaLigada(env: { PUBLICO: R2Bucket }): Promise<boolean> {
  const obj = await env.PUBLICO.get('dados/liga.json').catch(() => null);
  const liga = obj ? ((await obj.json().catch(() => null)) as Parameters<typeof temporadaDoApp>[0]) : null;
  return contaDaLiga(temporadaDoApp(liga) ?? 0);
}

export async function rotaDaConta(req: Request, env: EnvConta, agora: Date, f: typeof fetch = fetch): Promise<Response | null> {
  const url = new URL(req.url);
  const { pathname } = url;
  if (!pathname.startsWith('/conta')) return null;
  const agenda = env.AGENDA;
  if (!(await contaLigada(env))) {
    if (req.method === 'GET' && pathname === '/conta/opcoes') return json({ ligada: false, google: googleLigado(env), email: Boolean(env.EMAIL && env.EMAIL_REMETENTE) });
    if (req.method === 'GET') return redirecionar(`${site(env)}/#/`);
    return json({ erro: 'A Conta da Liga chega na T5.' }, 404);
  }

  if (req.method === 'GET' && pathname === '/conta/opcoes') return json({ ligada: true, google: googleLigado(env), email: Boolean(env.EMAIL && env.EMAIL_REMETENTE) });

  if (req.method === 'GET' && pathname === '/conta/google') {
    if (!googleLigado(env)) return redirecionar(`${site(env)}/#/entrar?erro=google`);
    const estado = aleatorio(24);
    const vinculo = url.searchParams.get('vinculo');
    const guardado = { volta: voltaSegura(url.searchParams.get('volta')), ...(sessaoValida(vinculo) ? { vinculo: await hash(vinculo) } : {}) };
    await agenda.put(k.google(estado), JSON.stringify(guardado), { expirationTtl: 600 });
    const destino = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    destino.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID!,
      redirect_uri: `${url.origin}/conta/google/volta`,
      response_type: 'code',
      scope: 'openid email',
      state: estado,
      prompt: 'select_account',
    }).toString();
    return redirecionar(destino.toString());
  }

  if (req.method === 'GET' && pathname === '/conta/google/volta') {
    const estado = url.searchParams.get('state') ?? '';
    const code = url.searchParams.get('code') ?? '';
    const guardado = /^[A-Za-z0-9_-]{20,40}$/.test(estado) ? await agenda.get<{ volta?: string; vinculo?: string }>(k.google(estado), 'json') : null;
    if (!guardado || !code || !googleLigado(env)) return redirecionar(`${site(env)}/#/entrar?erro=google`);
    await agenda.delete(k.google(estado));
    const r = await f('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${url.origin}/conta/google/volta`, grant_type: 'authorization_code' }),
    }).catch(() => null);
    const dados = r?.ok ? ((await r.json().catch(() => null)) as { id_token?: string } | null) : null;
    const email = dados?.id_token ? emailDoIdToken(dados.id_token, env.GOOGLE_CLIENT_ID!) : null;
    if (!email) return redirecionar(`${site(env)}/#/entrar?erro=google`);
    const token = await criarEntrada(agenda, { email, criadaEm: agora.toISOString(), ...(guardado.volta ? { volta: guardado.volta } : {}), ...(guardado.vinculo ? { vinculo: guardado.vinculo } : {}) });
    return redirecionar(`${site(env)}/#/entrar/${token}`);
  }

  if (req.method !== 'POST') return null;

  if (pathname === '/conta/email') {
    const c = await corpo<{ email: string; volta: string; vinculoToken: string }>(req);
    const email = normalizarEmail(c?.email);
    if (!email) return json({ erro: 'Confira o e-mail.' }, 400);
    if (!env.EMAIL || !env.EMAIL_REMETENTE) return json({ erro: 'A entrada por e-mail ainda não está ligada.' }, 503);
    const ip = req.headers.get('cf-connecting-ip') ?? 'sem-ip';
    if (!(await limite(agenda, `conta/limite/ip/${await hash(ip)}`, PEDIDOS_POR_IP_POR_HORA, agora))) return json({ erro: 'Muitos pedidos. Tente de novo em uma hora.' }, 429);
    if (!(await limite(agenda, `conta/limite/email/${await hash(email)}`, EMAILS_POR_HORA, agora))) return json({ erro: 'Já mandamos links demais para esse e-mail. Olhe o Spam ou tente em uma hora.' }, 429);
    const volta = voltaSegura(c?.volta);
    const token = await criarEntrada(agenda, { email, criadaEm: agora.toISOString(), ...(volta ? { volta } : {}), ...(sessaoValida(c?.vinculoToken) ? { vinculo: await hash(c.vinculoToken) } : {}) });
    const { assunto, text, html } = textoDoEmail(`${site(env)}/#/entrar/${token}`, site(env));
    try {
      await env.EMAIL.send({ from: { email: env.EMAIL_REMETENTE, name: 'Varzeão da Mata' }, to: email, subject: assunto, text, html });
    } catch (e) {
      return json({ erro: `O e-mail não saiu agora: ${(e as Error).message.slice(0, 120)}` }, 502);
    }
    return json({ ok: true, email: mascararEmail(email) });
  }

  if (pathname === '/conta/entrar') {
    const c = await corpo<{ token: string; sessoesAntigas: string[] }>(req);
    if (!sessaoValida(c?.token)) return json({ erro: 'Link inválido' }, 400);
    const chave = k.entrada(await hash(c.token));
    const entrada = await agenda.get<Entrada>(chave, 'json');
    if (!entrada) return json({ erro: 'Este link já foi usado ou venceu. Peça outro.' }, 410);
    await agenda.delete(chave);
    let conta = await contaDoEmail(agenda, entrada.email, agora);
    // Migração: o Vínculo que este navegador já tinha vem junto, sem nova DM.
    const antigas = Array.isArray(c.sessoesAntigas) ? c.sessoesAntigas.filter(sessaoValida).slice(0, 5) : [];
    for (const s of antigas) {
      const v = await agenda.get<SessaoVinculada>(`vinculo/sessao/${await hash(s)}`, 'json');
      if (v) conta = await ligarJogador(agenda, conta, v, agora);
    }
    // Link de Vínculo aberto antes de entrar: vale agora, em qualquer navegador.
    let ativo: { sessao: string; jogadorId: string; username: string } | undefined;
    if (entrada.vinculo) {
      const link = await gastarLinkDeVinculo(agenda, entrada.vinculo, agora);
      if (link) {
        conta = await ligarJogador(agenda, conta, link, agora);
        ativo = { sessao: await novaSessaoDeJogador(agenda, link, agora), jogadorId: link.jogadorId, username: link.username };
      }
    }
    const contaSessao = aleatorio(32);
    await agenda.put(k.sessao(await hash(contaSessao)), JSON.stringify({ contaId: conta.id, criadaEm: agora.toISOString() } satisfies SessaoDaConta), { expirationTtl: VALIDADE_SESSAO_S });
    return json({ contaSessao, conta: contaPublica(conta), ...(entrada.volta ? { volta: entrada.volta } : {}), ...(ativo ? { ativo } : {}) });
  }

  const c = await corpo<{ contaSessao: string; jogadorId: string; sessao: string }>(req);
  if (pathname === '/conta/sair') {
    if (sessaoValida(c?.contaSessao)) await agenda.delete(k.sessao(await hash(c.contaSessao)));
    if (sessaoValida(c?.sessao)) await agenda.delete(`vinculo/sessao/${await hash(c.sessao)}`);
    return json({ ok: true });
  }
  const conta = await contaDaSessao(agenda, c?.contaSessao);
  if (!conta) return json({ erro: 'Entre na Liga de novo.' }, 401);

  if (pathname === '/conta/eu') return json({ conta: contaPublica(conta) });

  if (pathname === '/conta/usar') {
    const j = conta.jogadores.find((x) => x.jogadorId === String(c?.jogadorId ?? ''));
    if (!j || (await agenda.get(k.doJogador(j.jogadorId))) !== conta.id) return json({ erro: 'Esse Jogador não está na sua conta.' }, 404);
    return json({ sessao: await novaSessaoDeJogador(agenda, j, agora), jogadorId: j.jogadorId, username: j.username });
  }

  if (pathname === '/conta/tirar') {
    const jogadorId = String(c?.jogadorId ?? '');
    if (!conta.jogadores.some((x) => x.jogadorId === jogadorId)) return json({ erro: 'Esse Jogador não está na sua conta.' }, 404);
    const nova = { ...conta, jogadores: conta.jogadores.filter((x) => x.jogadorId !== jogadorId) };
    await gravarConta(agenda, nova);
    await agenda.delete(k.doJogador(jogadorId));
    await revogarSessoesDoJogador(agenda, jogadorId);
    await marcarPendencia(agenda, 'vinculos', agora);
    return json({ conta: contaPublica(nova) });
  }

  if (pathname === '/conta/apagar') {
    // Pedido explícito: o site manda `confirmar: 'APAGAR'` depois de a pessoa confirmar na tela.
    if ((c as { confirmar?: string } | null)?.confirmar !== 'APAGAR') return json({ erro: 'Confirme para apagar a conta.' }, 400);
    await apagarConta(agenda, conta);
    await marcarPendencia(agenda, 'vinculos', agora);
    return json({ ok: true });
  }

  return null;
}
