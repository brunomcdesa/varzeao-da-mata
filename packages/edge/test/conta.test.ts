import { describe, expect, it } from 'vitest';
import { responder, type Env } from '../src/index.js';
import { emailDoIdToken, mascararEmail, normalizarEmail, voltaSegura } from '../src/conta.js';
import { hash, sessaoDe } from '../src/vinculo.js';

/** Conta da Liga (ADR-0190). */

function kv() {
  const m = new Map<string, string>();
  const meta = new Map<string, unknown>();
  return {
    m,
    meta,
    async get(k: string, tipo?: string) {
      const v = m.get(k);
      return v === undefined ? null : tipo === 'json' ? JSON.parse(v) : v;
    },
    async put(k: string, v: string, o?: { metadata?: unknown }) {
      m.set(k, v);
      if (o?.metadata) meta.set(k, o.metadata);
    },
    async delete(k: string) {
      m.delete(k);
      meta.delete(k);
    },
    async list(o: { prefix: string }) {
      return { list_complete: true, keys: [...m.keys()].filter((k) => k.startsWith(o.prefix)).map((name) => ({ name, ...(meta.has(name) ? { metadata: meta.get(name) } : {}) })) };
    },
  };
}
const r2 = (objs: Record<string, unknown>) => ({
  async get(k: string) {
    if (!(k in objs)) return null;
    const texto = JSON.stringify(objs[k]);
    return { json: async () => JSON.parse(texto), body: texto };
  },
});

const agora = new Date('2026-12-15T20:00:00Z');
const CLIENTE = 'cliente.apps.googleusercontent.com';
const idToken = (p: Record<string, unknown>) => `x.${btoa(JSON.stringify(p)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.y`;

function montar(opcoes: { semEmail?: boolean; semGoogle?: boolean; idToken?: string; temporada?: number; dm?: string } = {}) {
  const AGENDA = kv();
  void AGENDA.put('ig/token', JSON.stringify({ token: 'EAAteste' }));
  const enviados: { to: string; subject: string; text: string; from: unknown }[] = [];
  const env = {
    AGENDA,
    PUBLICO: r2({ 'dados/jogadores.json': [{ id: '7', username: 'Fulano_10' }, { id: '8', username: 'Ciclano' }], 'dados/liga.json': { temporada: { numero: opcoes.temporada ?? 5 } } }),
    PRIVADO: r2({}),
    IG_USER_ID: 'LIGA',
    SITE_URL: 'https://varzeaodamata.com.br',
    ...(opcoes.semEmail ? {} : { EMAIL: { send: async (msg: (typeof enviados)[number]) => (enviados.push(msg), { messageId: 'm1' }) }, EMAIL_REMETENTE: 'entrar@varzeaodamata.com.br' }),
    ...(opcoes.semGoogle ? {} : { GOOGLE_CLIENT_ID: CLIENTE, GOOGLE_CLIENT_SECRET: 'segredo' }),
  } as unknown as Env;
  const pedidosAoGoogle: string[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    pedidosAoGoogle.push(`${url} ${String(init?.body ?? '')}`);
    if (String(url).includes('/conversations'))
      return Response.json({ data: [{ messages: { data: opcoes.dm ? [{ message: opcoes.dm, from: { id: 'id-f', username: 'fulano_10' }, created_time: '2026-12-15T20:00:30+0000' }] : [] } }] });
    if (String(url).includes('/messages')) return Response.json({ message_id: 'm1' });
    if (url === 'https://oauth2.googleapis.com/token') return Response.json({ id_token: opcoes.idToken ?? idToken({ aud: CLIENTE, iss: 'https://accounts.google.com', email: 'Dono@Gmail.com', email_verified: true }) });
    return new Response('?', { status: 404 });
  }) as typeof fetch;
  const post = (caminho: string, corpo: unknown, ip = '1.2.3.4') =>
    responder(new Request(`https://borda${caminho}`, { method: 'POST', body: JSON.stringify(corpo), headers: { 'cf-connecting-ip': ip } }), env, agora, f);
  const get = (caminho: string) => responder(new Request(`https://borda${caminho}`), env, agora, f);
  const tokenDoEmail = () => /#\/entrar\/([A-Za-z0-9_-]+)/.exec(enviados.at(-1)!.text)![1]!;
  /** Entra pelo e-mail e devolve a resposta do /conta/entrar. */
  const entrar = async (email = 'dono@gmail.com', extra: Record<string, unknown> = {}) => {
    expect((await post('/conta/email', { email, ...extra })).status).toBe(200);
    return (await (await post('/conta/entrar', { token: tokenDoEmail(), ...extra })).json()) as {
      contaSessao: string;
      conta: { email: string; jogadores: { jogadorId: string; username: string }[] };
      volta?: string;
      ativo?: { sessao: string; jogadorId: string };
    };
  };
  /** Sessão de Jogador antiga (sem Conta), como as de hoje. */
  const sessaoAntiga = async (jogadorId: string, username: string) => {
    const s = `${jogadorId}`.padEnd(43, 'a');
    await AGENDA.put(`vinculo/sessao/${await hash(s)}`, JSON.stringify({ jogadorId, username, vinculadoEm: agora.toISOString() }), { metadata: { jogadorId } });
    return s;
  };
  return { env, AGENDA, post, get, enviados, entrar, tokenDoEmail, sessaoAntiga, pedidosAoGoogle };
}

describe('Conta da Liga (ADR-0190)', () => {
  it('confere e mascara o e-mail e só aceita volta para o próprio site', () => {
    expect(normalizarEmail('  Bruno@Gmail.COM ')).toBe('bruno@gmail.com');
    expect(normalizarEmail('bruno@gmail')).toBeNull();
    expect(normalizarEmail(42)).toBeNull();
    expect(mascararEmail('bruno@gmail.com')).toBe('bru•••@gmail.com');
    expect(mascararEmail('ab@x.com')).toBe('a•••@x.com');
    expect(voltaSegura('#/jogador/7')).toBe('#/jogador/7');
    expect(voltaSegura('https://golpe.com')).toBeUndefined();
    expect(voltaSegura('#/x?y=1')).toBeUndefined();
  });

  it('manda o link mágico do remetente da Liga e entra uma vez só', async () => {
    const t = montar();
    const r = await (await t.post('/conta/email', { email: 'Dono@Gmail.com' })).json();
    expect(r).toEqual({ ok: true, email: 'don•••@gmail.com' });
    expect(t.enviados[0]).toMatchObject({ to: 'dono@gmail.com', from: { email: 'entrar@varzeaodamata.com.br', name: 'Varzeão da Mata' } });
    expect(t.enviados[0]!.text).toContain('https://varzeaodamata.com.br/#/entrar/');
    const token = t.tokenDoEmail();
    // No KV fica só o hash do token.
    expect([...t.AGENDA.m.keys()].some((k) => k.includes(token))).toBe(false);
    const entrou = (await (await t.post('/conta/entrar', { token })).json()) as { contaSessao: string; conta: unknown };
    expect(entrou.conta).toEqual({ email: 'don•••@gmail.com', jogadores: [] });
    expect((await t.post('/conta/entrar', { token })).status).toBe(410);
    expect(await (await t.post('/conta/eu', { contaSessao: entrou.contaSessao })).json()).toEqual({ conta: { email: 'don•••@gmail.com', jogadores: [] } });
  });

  it('o mesmo e-mail cai sempre na mesma Conta', async () => {
    const t = montar();
    const a = await t.entrar();
    const s = await t.sessaoAntiga('7', 'Fulano_10');
    await t.post('/vinculo/sair', { sessao: s }); // nada a ver com a Conta
    const b = await t.entrar('DONO@gmail.com', { sessoesAntigas: [await t.sessaoAntiga('7', 'Fulano_10')] });
    expect(b.contaSessao).not.toBe(a.contaSessao);
    const eu = (await (await t.post('/conta/eu', { contaSessao: a.contaSessao })).json()) as { conta: { jogadores: unknown[] } };
    expect(eu.conta.jogadores).toEqual([{ jogadorId: '7', username: 'Fulano_10' }]);
  });

  it('limita os links por e-mail e fica desligado sem o envio da Cloudflare', async () => {
    const t = montar();
    for (let i = 0; i < 3; i++) expect((await t.post('/conta/email', { email: 'dono@gmail.com' })).status).toBe(200);
    expect((await t.post('/conta/email', { email: 'dono@gmail.com' })).status).toBe(429);
    expect((await t.post('/conta/email', { email: 'nao-e-email' })).status).toBe(400);
    const sem = montar({ semEmail: true });
    expect((await sem.post('/conta/email', { email: 'dono@gmail.com' })).status).toBe(503);
    expect(await (await sem.get('/conta/opcoes')).json()).toEqual({ ligada: true, google: true, email: false });
    expect(await (await montar({ semGoogle: true }).get('/conta/opcoes')).json()).toEqual({ ligada: true, google: false, email: true });
  });

  it('migração: o Vínculo que o navegador já tinha vem junto, sem nova DM', async () => {
    const t = montar();
    const antiga = await t.sessaoAntiga('7', 'Fulano_10');
    const r = await t.entrar('dono@gmail.com', { sessoesAntigas: [antiga, 'lixo'] });
    expect(r.conta.jogadores).toEqual([{ jogadorId: '7', username: 'Fulano_10' }]);
    // A sessão antiga continua valendo neste navegador.
    expect(await sessaoDe(t.env, antiga)).toMatchObject({ jogadorId: '7' });
  });

  it('troca rápida: pega uma sessão de Jogador só de quem está na Conta', async () => {
    const t = montar();
    const r = await t.entrar('dono@gmail.com', { sessoesAntigas: [await t.sessaoAntiga('7', 'Fulano_10'), await t.sessaoAntiga('8', 'Ciclano')] });
    expect(r.conta.jogadores.map((j) => j.jogadorId).sort()).toEqual(['7', '8']);
    const usar = (await (await t.post('/conta/usar', { contaSessao: r.contaSessao, jogadorId: '8' })).json()) as { sessao: string; jogadorId: string };
    expect(usar.jogadorId).toBe('8');
    expect(await sessaoDe(t.env, usar.sessao)).toMatchObject({ jogadorId: '8', username: 'Ciclano' });
    expect((await t.post('/conta/usar', { contaSessao: r.contaSessao, jogadorId: '99' })).status).toBe(404);
    expect((await t.post('/conta/usar', { contaSessao: 'x'.repeat(43), jogadorId: '8' })).status).toBe(401);
  });

  it('um @ fica numa Conta só: ao entrar em outra, sai da primeira e as sessões dele caem', async () => {
    const t = montar();
    const a = await t.entrar('a@gmail.com', { sessoesAntigas: [await t.sessaoAntiga('7', 'Fulano_10')] });
    const daA = (await (await t.post('/conta/usar', { contaSessao: a.contaSessao, jogadorId: '7' })).json()) as { sessao: string };
    const b = await t.entrar('b@gmail.com', { sessoesAntigas: [await t.sessaoAntiga('7', 'Fulano_10')] });
    expect(b.conta.jogadores).toEqual([{ jogadorId: '7', username: 'Fulano_10' }]);
    expect(await (await t.post('/conta/eu', { contaSessao: a.contaSessao })).json()).toMatchObject({ conta: { jogadores: [] } });
    expect(await sessaoDe(t.env, daA.sessao)).toBeNull();
    expect((await t.post('/conta/usar', { contaSessao: a.contaSessao, jogadorId: '7' })).status).toBe(404);
  });

  it('tirar um @ da Conta derruba as sessões dele; sair apaga a sessão da Conta', async () => {
    const t = montar();
    const r = await t.entrar('dono@gmail.com', { sessoesAntigas: [await t.sessaoAntiga('7', 'Fulano_10')] });
    const s = (await (await t.post('/conta/usar', { contaSessao: r.contaSessao, jogadorId: '7' })).json()) as { sessao: string };
    expect(await (await t.post('/conta/tirar', { contaSessao: r.contaSessao, jogadorId: '7' })).json()).toMatchObject({ conta: { jogadores: [] } });
    expect(await sessaoDe(t.env, s.sessao)).toBeNull();
    expect(await (await t.post('/conta/sair', { contaSessao: r.contaSessao })).json()).toEqual({ ok: true });
    expect((await t.post('/conta/eu', { contaSessao: r.contaSessao })).status).toBe(401);
  });

  it('apagar a Conta (LGPD): pede confirmação e some e-mail, sessões e ligações dos @', async () => {
    const t = montar();
    const r = await t.entrar('dono@gmail.com', { sessoesAntigas: [await t.sessaoAntiga('7', 'Fulano_10')] });
    const s = (await (await t.post('/conta/usar', { contaSessao: r.contaSessao, jogadorId: '7' })).json()) as { sessao: string };
    expect((await t.post('/conta/apagar', { contaSessao: r.contaSessao })).status).toBe(400);
    expect((await t.post('/conta/eu', { contaSessao: r.contaSessao })).status).toBe(200);
    expect(await (await t.post('/conta/apagar', { contaSessao: r.contaSessao, confirmar: 'APAGAR' })).json()).toEqual({ ok: true });
    expect((await t.post('/conta/eu', { contaSessao: r.contaSessao })).status).toBe(401);
    expect(await sessaoDe(t.env, s.sessao)).toBeNull();
    expect([...t.AGENDA.m.keys()].filter((c) => c.startsWith('conta/') && !c.startsWith('conta/limite/'))).toEqual([]);
    // Entrar de novo com o mesmo e-mail cria uma Conta nova, vazia.
    expect((await t.entrar('dono@gmail.com')).conta.jogadores).toEqual([]);
  });

  it('Google: manda ao Google e, na volta, abre a entrada no site', async () => {
    const t = montar();
    const ida = await t.get('/conta/google?volta=%23%2Fjogador%2F7');
    expect(ida.status).toBe(302);
    const destino = new URL(ida.headers.get('location')!);
    expect(destino.origin).toBe('https://accounts.google.com');
    expect(destino.searchParams.get('client_id')).toBe(CLIENTE);
    expect(destino.searchParams.get('redirect_uri')).toBe('https://borda/conta/google/volta');
    const estado = destino.searchParams.get('state')!;
    const volta = await t.get(`/conta/google/volta?code=abc&state=${estado}`);
    const site = volta.headers.get('location')!;
    expect(site).toMatch(/^https:\/\/varzeaodamata\.com\.br\/#\/entrar\/[A-Za-z0-9_-]+$/);
    expect(t.pedidosAoGoogle.some((p) => p.includes('client_secret=segredo') && p.includes('code=abc'))).toBe(true);
    const r = (await (await t.post('/conta/entrar', { token: site.split('/').pop() })).json()) as { conta: { email: string }; volta: string };
    expect(r).toMatchObject({ conta: { email: 'don•••@gmail.com' }, volta: '#/jogador/7' });
    // O estado vale uma vez só.
    expect((await t.get(`/conta/google/volta?code=abc&state=${estado}`)).headers.get('location')).toContain('erro=google');
    // Google com o mesmo e-mail do link mágico: mesma Conta.
    const porEmail = await t.entrar('dono@gmail.com');
    expect(porEmail.conta.email).toBe('don•••@gmail.com');
  });

  it('Google: recusa token de outro cliente ou com e-mail não confirmado', () => {
    expect(emailDoIdToken(idToken({ aud: 'outro', iss: 'https://accounts.google.com', email: 'a@b.com', email_verified: true }), CLIENTE)).toBeNull();
    expect(emailDoIdToken(idToken({ aud: CLIENTE, iss: 'https://accounts.google.com', email: 'a@b.com', email_verified: false }), CLIENTE)).toBeNull();
    expect(emailDoIdToken(idToken({ aud: CLIENTE, iss: 'https://golpe.com', email: 'a@b.com', email_verified: true }), CLIENTE)).toBeNull();
    expect(emailDoIdToken('lixo', CLIENTE)).toBeNull();
    expect(emailDoIdToken(idToken({ aud: CLIENTE, iss: 'accounts.google.com', email: 'A@B.com', email_verified: 'true' }), CLIENTE)).toBe('a@b.com');
  });

  it('Google desligado: não sai do site', async () => {
    const t = montar({ semGoogle: true });
    expect((await t.get('/conta/google')).headers.get('location')).toBe('https://varzeaodamata.com.br/#/entrar?erro=google');
  });
});

describe('Vínculo novo só com Conta (ADR-0190)', () => {
  const link = async (t: ReturnType<typeof montar>, token = 'L'.repeat(43)) => {
    await t.AGENDA.put(`vinculo/link/${await hash(token)}`, JSON.stringify({ jogadorId: '7', username: 'Fulano_10', criadoEm: agora.toISOString(), expiraEm: '2026-12-16T20:00:00Z' }));
    return token;
  };

  it('sem Conta, o código não sai e o link não é gasto', async () => {
    const t = montar();
    expect(await (await t.post('/vinculo', { jogadorId: '7' })).json()).toMatchObject({ precisaConta: true });
    const token = await link(t);
    const r = await t.post('/vinculo/link', { token });
    expect(r.status).toBe(401);
    expect(await (await t.post('/vinculo/link/ver', { token })).json()).toMatchObject({ jogadorId: '7' });
  });

  it('com Conta, o link põe o @ na Conta', async () => {
    const t = montar();
    const c = await t.entrar();
    const token = await link(t);
    const r = (await (await t.post('/vinculo/link', { token, contaSessao: c.contaSessao })).json()) as { sessao: string };
    expect(await sessaoDe(t.env, r.sessao)).toMatchObject({ jogadorId: '7' });
    expect(await (await t.post('/conta/eu', { contaSessao: c.contaSessao })).json()).toMatchObject({ conta: { jogadores: [{ jogadorId: '7' }] } });
  });

  it('link aberto antes de entrar vale quando a pessoa entra, em qualquer navegador', async () => {
    const t = montar();
    const token = await link(t);
    const r = await t.entrar('dono@gmail.com', { vinculoToken: token });
    expect(r.ativo).toMatchObject({ jogadorId: '7' });
    expect(await sessaoDe(t.env, r.ativo!.sessao)).toMatchObject({ jogadorId: '7' });
    expect(r.conta.jogadores).toEqual([{ jogadorId: '7', username: 'Fulano_10' }]);
    expect((await t.post('/vinculo/link/ver', { token })).status).toBe(410);
  });

  it('o código pedido com Conta põe o @ nela quando a DM confirma', async () => {
    const t = montar();
    const c = await t.entrar();
    const r = (await (await t.post('/vinculo', { jogadorId: '7', contaSessao: c.contaSessao })).json()) as { codigo: string; sessao: string };
    const comDm = montar({ dm: r.codigo });
    for (const [k, v] of t.AGENDA.m) comDm.AGENDA.m.set(k, v);
    const v = await (await comDm.post('/vinculo/verificar', r)).json();
    expect(v).toMatchObject({ vinculado: true, jogadorId: '7' });
    expect(await (await comDm.post('/conta/eu', { contaSessao: c.contaSessao })).json()).toMatchObject({ conta: { jogadores: [{ jogadorId: '7' }] } });
  });
});

describe('Antes da T5 nada muda (ADR-0190)', () => {
  it('sem Conta: as rotas ficam fechadas e o Vínculo segue só pelo navegador', async () => {
    const t = montar({ temporada: 4 });
    // Fechada, mas já diz se Google e e-mail estão configurados (conferir antes da T5).
    expect(await (await t.get('/conta/opcoes')).json()).toEqual({ ligada: false, google: true, email: true });
    expect((await t.post('/conta/email', { email: 'dono@gmail.com' })).status).toBe(404);
    expect((await t.post('/conta/apagar', { contaSessao: 'x'.repeat(43), confirmar: 'APAGAR' })).status).toBe(404);
    expect(t.enviados).toHaveLength(0);
    expect((await t.get('/conta/google')).headers.get('location')).toBe('https://varzeaodamata.com.br/#/');
    const r = (await (await t.post('/vinculo', { jogadorId: '7' })).json()) as { codigo: string };
    expect(r.codigo).toMatch(/^VZ-\d{4}$/);
    const token = 'L'.repeat(43);
    await t.AGENDA.put(`vinculo/link/${await hash(token)}`, JSON.stringify({ jogadorId: '7', username: 'Fulano_10', criadoEm: agora.toISOString(), expiraEm: '2026-12-16T20:00:00Z' }));
    expect(await (await t.post('/vinculo/link', { token })).json()).toMatchObject({ vinculado: true, jogadorId: '7' });
  });

  it('na Pré-temporada da T5 (Inscrição aberta para a T5) já vale', async () => {
    const t = montar({ temporada: 4 });
    (t.env as unknown as { PUBLICO: unknown }).PUBLICO = r2({ 'dados/liga.json': { temporada: { numero: 4 }, ativa: { numero: 5 } } });
    expect(await (await t.get('/conta/opcoes')).json()).toMatchObject({ ligada: true });
  });
});
