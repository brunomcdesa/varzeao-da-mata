/**
 * Painel do Dono (ADR-0121): o que depende do aceite do dono da Liga, numa página da borda.
 *
 *   GET  /admin                    a página (HTML)
 *   GET  /admin/app.js             o script da página
 *   GET  /admin/pendencias         {email, janela, times, pedidos}
 *   POST /admin/tecnico/aprovar    {usuario, time}  → {ok, mensagem, ...}
 *   POST /admin/tecnico/recusar    {id}             → {ok, mensagem}
 *   POST /admin/apoio/decidir      {id, aprovar}    → {ok, mensagem}   (Apoio avulso, ADR-0140)
 *
 * Quem entra é o Cloudflare Access, na frente de admin.varzeaodamata.com.br. A borda confere de
 * novo o JWT que o Access põe em `Cf-Access-Jwt-Assertion` (assinatura RS256 pelas chaves da
 * equipe, `aud`, `iss` e validade): o mesmo worker responde em *.workers.dev, onde não há Access.
 * Sem ACCESS_EQUIPE e ACCESS_AUD, ou sem JWT válido, toda rota /admin responde 404.
 */

export interface EnvAdmin {
  /** Domínio da equipe no Zero Trust: "minhaequipe.cloudflareaccess.com" (ou só "minhaequipe"). */
  ACCESS_EQUIPE?: string;
  /** Application Audience (AUD) Tag do app do Access. */
  ACCESS_AUD?: string;
}

/** O que o painel faz no banco e nos jobs (a borda monta com o banco; os testes, com dublês). */
export interface AcoesDoAdmin {
  pendencias(): Promise<Record<string, unknown>>;
  aprovarTecnico(usuario: string, time: string): Promise<{ mensagem: string } & Record<string, unknown>>;
  recusarTecnico(id: number): Promise<boolean>;
  /** Apoio avulso (ADR-0140): aprova (conferido no extrato) ou recusa o aviso do Pix. */
  decidirApoio(id: number, aprovar: boolean): Promise<boolean>;
}

type Fetch = typeof fetch;

const SEGURANCA = {
  'cache-control': 'no-store',
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};
const json = (dados: unknown, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...SEGURANCA } });
const naoAchado = () => new Response('Não encontrado', { status: 404, headers: SEGURANCA });

// ------------------------------------------------------------------ JWT do Access

const dominioDaEquipe = (equipe: string) => {
  const d = equipe.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return d.includes('.') ? d : `${d}.cloudflareaccess.com`;
};

function base64url(texto: string): Uint8Array {
  const b = texto.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const jsonDe = <T>(parte: string): T => JSON.parse(new TextDecoder().decode(base64url(parte))) as T;

/** As chaves públicas da equipe, guardadas por 1 hora (o Access gira as chaves com folga). */
const CACHE_DAS_CHAVES_MS = 3600_000;
const cacheDasChaves = new Map<string, { em: number; chaves: Map<string, CryptoKey> }>();

async function chavesDa(dominio: string, f: Fetch, agora: number, renovar: boolean): Promise<Map<string, CryptoKey>> {
  const guardado = cacheDasChaves.get(dominio);
  if (guardado && !renovar && agora - guardado.em < CACHE_DAS_CHAVES_MS) return guardado.chaves;
  const r = await f(`https://${dominio}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`certs do Access: ${r.status}`);
  const { keys } = (await r.json()) as { keys: (JsonWebKey & { kid: string })[] };
  const chaves = new Map<string, CryptoKey>();
  for (const k of keys ?? []) {
    if (k.kty !== 'RSA' || !k.kid) continue;
    chaves.set(k.kid, await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']));
  }
  cacheDasChaves.set(dominio, { em: agora, chaves });
  return chaves;
}

/** Só para os testes: esquece as chaves guardadas. */
export const esquecerChavesDoAccess = () => cacheDasChaves.clear();

/** Confere o JWT do Access e devolve quem é (e-mail), ou null. */
export async function quemEntrou(jwt: string | null, env: EnvAdmin, f: Fetch = fetch, agora = Date.now()): Promise<string | null> {
  if (!jwt || !env.ACCESS_EQUIPE || !env.ACCESS_AUD) return null;
  const partes = jwt.split('.');
  if (partes.length !== 3) return null;
  const [h, p, s] = partes as [string, string, string];
  try {
    const cabecalho = jsonDe<{ alg?: string; kid?: string }>(h);
    if (cabecalho.alg !== 'RS256' || !cabecalho.kid) return null;
    const dominio = dominioDaEquipe(env.ACCESS_EQUIPE);
    let chave = (await chavesDa(dominio, f, agora, false)).get(cabecalho.kid);
    // Chave nova (o Access girou): busca de novo uma vez.
    if (!chave) chave = (await chavesDa(dominio, f, agora, true)).get(cabecalho.kid);
    if (!chave) return null;
    const assinatura = base64url(s);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', chave, assinatura, new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;
    const c = jsonDe<{ aud?: string | string[]; iss?: string; exp?: number; nbf?: number; email?: string; common_name?: string }>(p);
    const auds = Array.isArray(c.aud) ? c.aud : [c.aud];
    if (!auds.includes(env.ACCESS_AUD)) return null;
    if (c.iss !== `https://${dominio}`) return null;
    if (typeof c.exp !== 'number' || c.exp * 1000 <= agora) return null;
    if (typeof c.nbf === 'number' && c.nbf * 1000 > agora + 60_000) return null;
    return c.email ?? c.common_name ?? null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ rotas

/** POST só com JSON e da própria origem: um formulário de outro site não chega aqui com o cookie. */
function postConfiavel(req: Request): boolean {
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return false;
  const origem = req.headers.get('origin');
  return !origem || origem === new URL(req.url).origin;
}

export async function rotaDoAdmin(req: Request, env: EnvAdmin, acoes: () => AcoesDoAdmin, f: Fetch = fetch, agora = Date.now()): Promise<Response | null> {
  const { pathname } = new URL(req.url);
  if (pathname !== '/admin' && !pathname.startsWith('/admin/')) return null;
  const email = await quemEntrou(req.headers.get('cf-access-jwt-assertion'), env, f, agora);
  if (!email) return naoAchado();

  if (req.method === 'GET') {
    if (pathname === '/admin' || pathname === '/admin/') return new Response(PAGINA, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP, ...SEGURANCA } });
    if (pathname === '/admin/app.js') return new Response(SCRIPT, { headers: { 'content-type': 'text/javascript; charset=utf-8', ...SEGURANCA } });
    if (pathname === '/admin/pendencias') return json({ email, ...(await acoes().pendencias()) });
    return naoAchado();
  }
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  if (!postConfiavel(req)) return json({ erro: 'pedido recusado' }, 403);
  const corpo = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!corpo) return json({ erro: 'JSON inválido' }, 400);

  if (pathname === '/admin/tecnico/aprovar') {
    const usuario = String(corpo.usuario ?? '').replace(/^@/, '').trim();
    const time = String(corpo.time ?? '').trim().toUpperCase();
    if (!/^[a-z0-9._]{1,30}$/i.test(usuario) || !/^[A-Z]{3}$/.test(time)) return json({ ok: false, mensagem: 'Informe o @ e o Time.' }, 400);
    try {
      const r = await acoes().aprovarTecnico(usuario, time);
      console.log(`admin ${email}: aprovou @${usuario} como Técnico (${time})`);
      return json({ ok: true, ...r });
    } catch (e) {
      // Regra do domínio (Time com Técnico, banido, fora da Janela): a mensagem vai para o dono.
      return json({ ok: false, mensagem: (e as Error).message.slice(0, 300) }, 409);
    }
  }
  if (pathname === '/admin/tecnico/recusar') {
    const id = Number(corpo.id);
    if (!Number.isInteger(id) || id <= 0) return json({ ok: false, mensagem: 'Pedido inválido.' }, 400);
    const ok = await acoes().recusarTecnico(id);
    if (ok) console.log(`admin ${email}: recusou o pedido de Técnico ${id}`);
    return json({ ok, mensagem: ok ? 'Pedido recusado. O Jogador foi avisado.' : 'Esse pedido já não estava aberto.' }, ok ? 200 : 409);
  }
  if (pathname === '/admin/apoio/decidir') {
    const id = Number(corpo.id);
    if (!Number.isInteger(id) || id <= 0 || typeof corpo.aprovar !== 'boolean') return json({ ok: false, mensagem: 'Aviso inválido.' }, 400);
    const ok = await acoes().decidirApoio(id, corpo.aprovar);
    if (ok) console.log(`admin ${email}: ${corpo.aprovar ? 'aprovou' : 'recusou'} o Apoio avulso ${id}`);
    const feito = corpo.aprovar ? 'Apoio aprovado. O Selo e os créditos saem na próxima coleta.' : 'Aviso recusado.';
    return json({ ok, mensagem: ok ? feito : 'Esse aviso já não estava esperando (decidido ou expirado).' }, ok ? 200 : 409);
  }
  return naoAchado();
}

// ------------------------------------------------------------------ página

const CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const PAGINA = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Painel do Dono</title>
<style>
:root { --fundo: #f6f4ee; --placa: #fff; --texto: #1d2a1f; --suave: #5d6b60; --linha: #dcd8cc; --verde: #1f7a3d; --vermelho: #b3261e; --destaque: #f3c623; }
@media (prefers-color-scheme: dark) { :root { --fundo: #121712; --placa: #1b221c; --texto: #e7ece6; --suave: #9aa79c; --linha: #2e3a30; --verde: #4cc277; --vermelho: #f28b82; --destaque: #f3c623; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--fundo); color: var(--texto); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 760px; margin: 0 auto; padding: 16px; }
header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
h1 { font-size: 1.4rem; margin: 8px 0 16px; }
h2 { font-size: 1.05rem; margin: 0 0 12px; display: flex; gap: 8px; align-items: center; }
.quem { color: var(--suave); font-size: .85rem; }
section { background: var(--placa); border: 1px solid var(--linha); border-radius: 12px; padding: 16px; margin-bottom: 16px; }
.contagem { background: var(--destaque); color: #1d2a1f; border-radius: 999px; padding: 0 8px; font-size: .8rem; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 10px 0; border-top: 1px solid var(--linha); flex-wrap: wrap; }
li:first-child { border-top: 0; }
.info { min-width: 0; }
.info strong { display: block; }
.info small { color: var(--suave); }
.selo { font-size: .75rem; border: 1px solid var(--linha); border-radius: 6px; padding: 0 6px; margin-left: 6px; }
.selo.primeiro { border-color: var(--destaque); }
.acoes { display: flex; gap: 8px; }
button { font: inherit; border-radius: 8px; padding: 6px 14px; border: 1px solid var(--linha); background: transparent; color: var(--texto); cursor: pointer; }
button.sim { background: var(--verde); border-color: var(--verde); color: #fff; }
button.nao { color: var(--vermelho); }
button:disabled { opacity: .5; cursor: default; }
form { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
input, select { font: inherit; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--linha); background: var(--fundo); color: var(--texto); min-width: 0; }
input { flex: 1 1 160px; }
.vazio, .nota { color: var(--suave); margin: 0; }
.nota { margin-top: 10px; font-size: .85rem; }
.janela.aberta { color: var(--verde); }
.janela.fechada { color: var(--vermelho); }
#recado { position: sticky; top: 8px; z-index: 1; margin-bottom: 12px; padding: 10px 14px; border-radius: 10px; display: none; }
#recado.ok { display: block; background: var(--verde); color: #fff; }
#recado.erro { display: block; background: var(--vermelho); color: #fff; }
</style>
</head>
<body>
<main>
  <header><h1>Painel do Dono</h1><span class="quem" id="quem"></span></header>
  <div id="recado" role="status"></div>
  <section>
    <h2>Pedidos para ser Técnico <span class="contagem" id="contagem">…</span></h2>
    <ul id="pedidos"><li class="vazio">Carregando…</li></ul>
    <p class="nota">O primeiro pedido de cada Time é o que vale (ADR-0111). Aprovar um derruba os outros do mesmo Time, com aviso.</p>
  </section>
  <section>
    <h2>Apoios avulsos (Pix) <span class="contagem" id="contagem-apoio">…</span></h2>
    <ul id="apoios"><li class="vazio">Carregando…</li></ul>
    <p class="nota">Confira no extrato o valor e o nome antes de aprovar. Sem decisão, o aviso expira em 7 dias; o nome do pagador some ao decidir ou expirar (ADR-0140).</p>
  </section>
  <section>
    <h2>Aprovar Técnico pedido na DM</h2>
    <form id="dm">
      <input name="usuario" placeholder="@ do Instagram" autocomplete="off" required>
      <select name="time" id="times" required></select>
      <button class="sim" type="submit">Aprovar</button>
    </form>
    <p class="nota">Quem já é Técnico só muda de Time na Janela. <span class="janela" id="janela"></span></p>
  </section>
</main>
<script src="/admin/app.js"></script>
</body>
</html>`;

const SCRIPT = `'use strict';
const $ = (id) => document.getElementById(id);
const el = (tag, props, ...filhos) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...filhos); return e; };
let times = {};
const nomeDoTime = (id) => times[id] || id;
const quando = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function recado(texto, ok) {
  const r = $('recado');
  r.textContent = texto;
  r.className = ok ? 'ok' : 'erro';
  clearTimeout(recado.t);
  recado.t = setTimeout(() => { r.className = ''; }, 8000);
}

async function chamar(caminho, corpo) {
  const r = await fetch(caminho, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), credentials: 'same-origin' });
  const j = await r.json().catch(() => ({ ok: false, mensagem: 'Resposta inválida (' + r.status + ').' }));
  recado(j.mensagem || (j.ok ? 'Feito.' : 'Não deu.'), !!j.ok);
  return j;
}

function linha(p) {
  const aprovar = el('button', { className: 'sim', textContent: 'Aprovar', disabled: p.timeTemTecnico });
  const recusar = el('button', { className: 'nao', textContent: 'Recusar' });
  const travar = (v) => { aprovar.disabled = v || p.timeTemTecnico; recusar.disabled = v; };
  aprovar.onclick = async () => {
    if (!confirmar('Aprovar @' + p.username + ' como Técnico (' + nomeDoTime(p.time) + ')? Se joga, pendura as chuteiras.', aprovar)) return;
    travar(true);
    const j = await chamar('/admin/tecnico/aprovar', { usuario: p.username, time: p.time });
    if (j.ok) carregar(); else travar(false);
  };
  recusar.onclick = async () => {
    if (!confirmar('Recusar o pedido de @' + p.username + '?', recusar)) return;
    travar(true);
    const j = await chamar('/admin/tecnico/recusar', { id: p.id });
    if (j.ok) carregar(); else travar(false);
  };
  const onde = p.timeAtual ? 'joga em ' + nomeDoTime(p.timeAtual) : 'fora do Elenco';
  return el('li', {},
    el('div', { className: 'info' },
      el('strong', {}, nomeDoTime(p.time), p.primeiroDoTime ? el('span', { className: 'selo primeiro', textContent: '1º pedido' }) : '', p.timeTemTecnico ? el('span', { className: 'selo', textContent: 'Time já tem Técnico' }) : ''),
      el('small', { textContent: '@' + p.username + (p.apelido ? ' (' + p.apelido + ')' : '') + ' · ' + onde + ' · ' + quando(p.pedidoEm) })),
    el('div', { className: 'acoes' }, aprovar, recusar));
}

const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function linhaDoApoio(a) {
  const aprovar = el('button', { className: 'sim', textContent: 'Aprovar' });
  const recusar = el('button', { className: 'nao', textContent: 'Recusar' });
  const travar = (v) => { aprovar.disabled = v; recusar.disabled = v; };
  const decidir = async (sim, botao) => {
    if (!confirmar((sim ? 'Aprovar' : 'Recusar') + ' o Pix de ' + reais(a.valorCentavos) + ' de @' + a.username + '?', botao)) return;
    travar(true);
    const j = await chamar('/admin/apoio/decidir', { id: a.id, aprovar: sim });
    if (j.ok) carregar(); else travar(false);
  };
  aprovar.onclick = () => decidir(true, aprovar);
  recusar.onclick = () => decidir(false, recusar);
  return el('li', {},
    el('div', { className: 'info' },
      el('strong', {}, reais(a.valorCentavos) + ' · ' + a.nomePagador, a.jogador ? '' : el('span', { className: 'selo', textContent: 'não joga: só créditos' })),
      el('small', { textContent: '@' + a.username + ' · ' + quando(a.avisadoEm) })),
    el('div', { className: 'acoes' }, aprovar, recusar));
}

// Confirmação sem window.confirm: o primeiro toque arma o botão, o segundo (em 4 s) confirma.
function confirmar(pergunta, botao) {
  if (botao.dataset.armado) { delete botao.dataset.armado; return true; }
  const antes = botao.textContent;
  botao.dataset.armado = '1';
  botao.textContent = 'Confirmar?';
  recado(pergunta + ' Toque de novo para confirmar.', true);
  setTimeout(() => { if (botao.dataset.armado) { delete botao.dataset.armado; botao.textContent = antes; } }, 4000);
  return false;
}

async function carregar() {
  try {
    const r = await fetch('/admin/pendencias', { credentials: 'same-origin' });
    if (!r.ok) throw new Error('status ' + r.status);
    const d = await r.json();
    $('quem').textContent = d.email || '';
    times = Object.fromEntries((d.times || []).map((t) => [t.id, t.nome]));
    const sel = $('times');
    if (!sel.options.length) for (const t of d.times || []) sel.append(el('option', { value: t.id, textContent: t.nome }));
    const j = $('janela');
    j.textContent = d.janela ? 'Janela aberta agora.' : 'Janela fechada agora.';
    j.className = 'janela ' + (d.janela ? 'aberta' : 'fechada');
    const pedidos = d.pedidos || [];
    $('contagem').textContent = String(pedidos.length);
    $('pedidos').replaceChildren(...(pedidos.length ? pedidos.map(linha) : [el('li', { className: 'vazio', textContent: 'Nenhum pedido esperando.' })]));
    const apoios = d.apoios || [];
    $('contagem-apoio').textContent = String(apoios.length);
    $('apoios').replaceChildren(...(apoios.length ? apoios.map(linhaDoApoio) : [el('li', { className: 'vazio', textContent: 'Nenhum Pix esperando conferência.' })]));
  } catch (e) {
    recado('Não deu para carregar: ' + e.message, false);
  }
}

$('dm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.target;
  const usuario = f.usuario.value.replace(/^@/, '').trim();
  const botao = f.querySelector('button');
  if (!confirmar('Aprovar @' + usuario + ' como Técnico (' + nomeDoTime(f.time.value) + ')?', botao)) return;
  botao.disabled = true;
  const j = await chamar('/admin/tecnico/aprovar', { usuario, time: f.time.value });
  botao.disabled = false;
  if (j.ok) { f.reset(); carregar(); }
});

carregar();
`;
