import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { esquecerChavesDoAccess, quemEntrou, rotaDoAdmin, type AcoesDoAdmin } from '../src/admin.js';
import { responder, type Env } from '../src/index.js';

const EQUIPE = 'varzeao.cloudflareaccess.com';
const AUD = 'aud-do-painel';
const env = { ACCESS_EQUIPE: EQUIPE, ACCESS_AUD: AUD };
const AGORA = Date.parse('2026-11-29T15:00:00Z');
const BASE = 'https://admin.varzeaodamata.com.br';

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64json = (o: unknown) => b64(new TextEncoder().encode(JSON.stringify(o)));

let chave: CryptoKeyPair;
let outra: CryptoKeyPair;
let jwks: JsonWebKey[];
let buscasDeCerts = 0;

async function assinar(claims: Record<string, unknown>, o: { kid?: string; par?: CryptoKeyPair; alg?: string } = {}) {
  const h = b64json({ alg: o.alg ?? 'RS256', kid: o.kid ?? 'k1', typ: 'JWT' });
  const p = b64json(claims);
  const s = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', (o.par ?? chave).privateKey, new TextEncoder().encode(`${h}.${p}`)));
  return `${h}.${p}.${b64(s)}`;
}
const valido = (extra: Record<string, unknown> = {}) =>
  assinar({ aud: [AUD], iss: `https://${EQUIPE}`, exp: AGORA / 1000 + 600, iat: AGORA / 1000, email: 'dono@exemplo.com', ...extra });

const f = (async (url: string) => {
  if (url === `https://${EQUIPE}/cdn-cgi/access/certs`) {
    buscasDeCerts++;
    return new Response(JSON.stringify({ keys: jwks }));
  }
  return new Response('nada', { status: 404 });
}) as typeof fetch;

const gerar = () => crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']) as Promise<CryptoKeyPair>;
const publica = async (par: CryptoKeyPair, kid: string) => ({ ...((await crypto.subtle.exportKey('jwk', par.publicKey)) as JsonWebKey), kid, alg: 'RS256', use: 'sig' }) as JsonWebKey;

beforeAll(async () => {
  chave = await gerar();
  outra = await gerar();
});
beforeEach(async () => {
  esquecerChavesDoAccess();
  buscasDeCerts = 0;
  jwks = [await publica(chave, 'k1')];
});

function dubles() {
  const chamadas: unknown[][] = [];
  const acoes: AcoesDoAdmin = {
    pendencias: async () => ({ janela: true, times: [{ id: 'TAT', nome: 'Tatu' }], pedidos: [{ id: 7 }] }),
    aprovarTecnico: async (usuario, time) => {
      chamadas.push(['aprovar', usuario, time]);
      if (usuario === 'banido') throw new Error('@banido está banido.');
      return { mensagem: `@${usuario} é o Técnico.` };
    },
    recusarTecnico: async (id) => {
      chamadas.push(['recusar', id]);
      return id === 7;
    },
    decidirApoio: async (id, aprovar) => {
      chamadas.push(['apoio', id, aprovar]);
      return id === 3;
    },
  };
  return { acoes: () => acoes, chamadas };
}

const pedido = (caminho: string, jwt: string | null, init: RequestInit = {}) =>
  new Request(`${BASE}${caminho}`, { ...init, headers: { ...(jwt ? { 'cf-access-jwt-assertion': jwt } : {}), ...((init.headers as Record<string, string>) ?? {}) } });
const post = (caminho: string, jwt: string, corpo: unknown, headers: Record<string, string> = {}) =>
  pedido(caminho, jwt, { method: 'POST', body: JSON.stringify(corpo), headers: { 'content-type': 'application/json', origin: BASE, ...headers } });

describe('JWT do Cloudflare Access (ADR-0121)', () => {
  it('aceita o token assinado pela equipe, com aud, iss e validade certos', async () => {
    expect(await quemEntrou(await valido(), env, f, AGORA)).toBe('dono@exemplo.com');
    // aud também pode vir como texto; a equipe pode ser configurada só pelo nome.
    expect(await quemEntrou(await valido({ aud: AUD }), { ...env, ACCESS_EQUIPE: 'varzeao' }, f, AGORA)).toBe('dono@exemplo.com');
  });

  it('recusa token sem assinatura certa, de outro app, de outra equipe, vencido ou com outro algoritmo', async () => {
    const casos = [
      await assinar({ aud: [AUD], iss: `https://${EQUIPE}`, exp: AGORA / 1000 + 600, email: 'x@y' }, { par: outra }),
      await valido({ aud: ['outro-app'] }),
      await valido({ iss: 'https://outra.cloudflareaccess.com' }),
      await valido({ exp: AGORA / 1000 - 1 }),
      await valido({ nbf: AGORA / 1000 + 3600 }),
      await assinar({ aud: [AUD], iss: `https://${EQUIPE}`, exp: AGORA / 1000 + 600, email: 'x@y' }, { alg: 'HS256' }),
      'nao.e.jwt',
      'abc',
    ];
    for (const jwt of casos) expect(await quemEntrou(jwt, env, f, AGORA)).toBeNull();
    expect(await quemEntrou(null, env, f, AGORA)).toBeNull();
  });

  it('sem configuração, ninguém entra', async () => {
    const jwt = await valido();
    expect(await quemEntrou(jwt, {}, f, AGORA)).toBeNull();
    expect(await quemEntrou(jwt, { ACCESS_EQUIPE: EQUIPE }, f, AGORA)).toBeNull();
  });

  it('guarda as chaves e busca de novo quando aparece uma chave nova (o Access girou)', async () => {
    await quemEntrou(await valido(), env, f, AGORA);
    await quemEntrou(await valido(), env, f, AGORA);
    expect(buscasDeCerts).toBe(1);
    jwks = [await publica(chave, 'k1'), await publica(outra, 'k2')];
    const girado = await assinar({ aud: [AUD], iss: `https://${EQUIPE}`, exp: AGORA / 1000 + 600, email: 'dono@exemplo.com' }, { kid: 'k2', par: outra });
    expect(await quemEntrou(girado, env, f, AGORA)).toBe('dono@exemplo.com');
    expect(buscasDeCerts).toBe(2);
  });
});

describe('rotas do Painel do Dono (ADR-0121)', () => {
  it('fora de /admin não responde; sem JWT válido, /admin é 404', async () => {
    const { acoes } = dubles();
    expect(await rotaDoAdmin(pedido('/dados/liga.json', null), env, acoes, f, AGORA)).toBeNull();
    expect(await rotaDoAdmin(pedido('/administrar', null), env, acoes, f, AGORA)).toBeNull();
    for (const caminho of ['/admin', '/admin/pendencias', '/admin/app.js']) expect((await rotaDoAdmin(pedido(caminho, null), env, acoes, f, AGORA))!.status).toBe(404);
    const r = await rotaDoAdmin(post('/admin/tecnico/aprovar', 'x.y.z', { usuario: 'a', time: 'TAT' }), env, acoes, f, AGORA);
    expect(r!.status).toBe(404);
  });

  it('entrega a página com CSP, o script e as pendências com quem entrou', async () => {
    const { acoes } = dubles();
    const jwt = await valido();
    const pagina = (await rotaDoAdmin(pedido('/admin', jwt), env, acoes, f, AGORA))!;
    expect(pagina.status).toBe(200);
    expect(pagina.headers.get('content-security-policy')).toContain("script-src 'self'");
    expect(pagina.headers.get('x-frame-options')).toBe('DENY');
    expect(await pagina.text()).toContain('Painel do Dono');
    expect((await rotaDoAdmin(pedido('/admin/app.js', jwt), env, acoes, f, AGORA))!.headers.get('content-type')).toContain('javascript');
    const p = (await rotaDoAdmin(pedido('/admin/pendencias', jwt), env, acoes, f, AGORA))!;
    expect(p.headers.get('access-control-allow-origin')).toBeNull();
    expect(await p.json()).toEqual({ email: 'dono@exemplo.com', janela: true, times: [{ id: 'TAT', nome: 'Tatu' }], pedidos: [{ id: 7 }] });
  });

  it('aprova e recusa; o erro da regra volta para o dono', async () => {
    const { acoes, chamadas } = dubles();
    const jwt = await valido();
    const ok = (await rotaDoAdmin(post('/admin/tecnico/aprovar', jwt, { usuario: '@Seu.Tonho', time: 'tat' }), env, acoes, f, AGORA))!;
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ ok: true, mensagem: '@Seu.Tonho é o Técnico.' });
    const erro = (await rotaDoAdmin(post('/admin/tecnico/aprovar', jwt, { usuario: 'banido', time: 'TAT' }), env, acoes, f, AGORA))!;
    expect(erro.status).toBe(409);
    expect(await erro.json()).toEqual({ ok: false, mensagem: '@banido está banido.' });
    expect((await rotaDoAdmin(post('/admin/tecnico/aprovar', jwt, { usuario: 'a b', time: 'TAT' }), env, acoes, f, AGORA))!.status).toBe(400);
    expect((await rotaDoAdmin(post('/admin/tecnico/recusar', jwt, { id: 7 }), env, acoes, f, AGORA))!.status).toBe(200);
    expect((await rotaDoAdmin(post('/admin/tecnico/recusar', jwt, { id: 8 }), env, acoes, f, AGORA))!.status).toBe(409);
    expect((await rotaDoAdmin(post('/admin/tecnico/recusar', jwt, { id: 'x' }), env, acoes, f, AGORA))!.status).toBe(400);
    expect(chamadas).toEqual([['aprovar', 'Seu.Tonho', 'TAT'], ['aprovar', 'banido', 'TAT'], ['recusar', 7], ['recusar', 8]]);
  });

  it('POST só com JSON e da própria origem (contra formulário de outro site)', async () => {
    const { acoes, chamadas } = dubles();
    const jwt = await valido();
    const deFora = await rotaDoAdmin(post('/admin/tecnico/recusar', jwt, { id: 7 }, { origin: 'https://mal.exemplo.com' }), env, acoes, f, AGORA);
    expect(deFora!.status).toBe(403);
    const formulario = await rotaDoAdmin(pedido('/admin/tecnico/recusar', jwt, { method: 'POST', body: 'id=7', headers: { 'content-type': 'application/x-www-form-urlencoded' } }), env, acoes, f, AGORA);
    expect(formulario!.status).toBe(403);
    expect(chamadas).toEqual([]);
  });

  it('na borda, /admin vem antes de tudo: sem Access configurado, 404 (nem o OPTIONS com CORS)', async () => {
    const e = { AGENDA: {}, PUBLICO: {}, PRIVADO: {}, IG_USER_ID: 'EU' } as unknown as Env;
    expect((await responder(pedido('/admin', null), e, new Date(AGORA), f)).status).toBe(404);
    const options = await responder(pedido('/admin/tecnico/aprovar', null, { method: 'OPTIONS' }), e, new Date(AGORA), f);
    expect(options.status).toBe(404);
    expect(options.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('Apoio avulso (ADR-0140): aprova ou recusa o aviso; decidido ou inválido não passa', async () => {
    const { acoes, chamadas } = dubles();
    const jwt = await valido();
    const ok = await rotaDoAdmin(post('/admin/apoio/decidir', jwt, { id: 3, aprovar: true }), env, acoes, f, AGORA);
    expect(ok!.status).toBe(200);
    expect(((await ok!.json()) as { mensagem: string }).mensagem).toContain('aprovado');
    expect((await rotaDoAdmin(post('/admin/apoio/decidir', jwt, { id: 4, aprovar: false }), env, acoes, f, AGORA))!.status).toBe(409);
    expect((await rotaDoAdmin(post('/admin/apoio/decidir', jwt, { id: 3 }), env, acoes, f, AGORA))!.status).toBe(400);
    expect((await rotaDoAdmin(post('/admin/apoio/decidir', 'x.y.z', { id: 3, aprovar: true }), env, acoes, f, AGORA))!.status).toBe(404);
    expect(chamadas).toEqual([['apoio', 3, true], ['apoio', 4, false]]);
  });
});
