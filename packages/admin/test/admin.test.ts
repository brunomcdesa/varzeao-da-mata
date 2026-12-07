import { beforeEach, describe, expect, it } from 'vitest';
import { responder, type Env } from '../src/index.js';
import { dominioDaEquipe, esquecerChaves, verificarAcesso } from '../src/access.js';
import type { PainelDeAudiencia } from '../../worker/src/painelDeAudiencia.js';

const EQUIPE = 'varzeao.cloudflareaccess.com';
const AUD = 'aud-do-painel';
const AGORA = new Date('2026-12-05T20:00:00Z');
const t = Math.floor(AGORA.getTime() / 1000);

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64texto = (o: unknown) => b64(new TextEncoder().encode(JSON.stringify(o)));

async function par() {
  const k = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', k.publicKey)), kid: 'k1', alg: 'RS256' };
  return { privada: k.privateKey, jwk };
}
async function assinar(privada: CryptoKey, payload: Record<string, unknown>, cab: Record<string, unknown> = {}) {
  const h = b64texto({ alg: 'RS256', kid: 'k1', ...cab });
  const p = b64texto(payload);
  const s = b64(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privada, new TextEncoder().encode(`${h}.${p}`))));
  return `${h}.${p}.${s}`;
}
const valido = (extra: Record<string, unknown> = {}) => ({ aud: [AUD], iss: `https://${EQUIPE}`, exp: t + 600, email: 'paulo@exemplo.com', ...extra });
const comToken = (token?: string, url = 'https://painel.exemplo.workers.dev/', metodo = 'GET') => new Request(url, { method: metodo, headers: token ? { 'cf-access-jwt-assertion': token } : {} });
function certificados(chaves: unknown[]) {
  let pedidos = 0;
  const f = (async (url: string) => {
    pedidos++;
    expect(url).toBe(`https://${EQUIPE}/cdn-cgi/access/certs`);
    return new Response(JSON.stringify({ keys: chaves }), { status: 200 });
  }) as unknown as typeof fetch;
  return { f, pedidos: () => pedidos };
}

beforeEach(() => esquecerChaves());

describe('conferência do token do Access', () => {
  it('aceita um token válido e devolve o e-mail', async () => {
    const { privada, jwk } = await par();
    const { f } = certificados([jwk]);
    expect(await verificarAcesso(comToken(await assinar(privada, valido())), { equipe: EQUIPE, aud: AUD }, AGORA, f)).toEqual({ ok: true, email: 'paulo@exemplo.com' });
  });

  it('aceita a equipe sem o sufixo', () => {
    expect(dominioDaEquipe('varzeao')).toBe(EQUIPE);
    expect(dominioDaEquipe('https://Varzeao.cloudflareaccess.com/')).toBe(EQUIPE);
  });

  it('recusa sem token, malformado, AUD errado, emissor errado, vencido e ainda não válido', async () => {
    const { privada, jwk } = await par();
    const { f } = certificados([jwk]);
    const cfg = { equipe: EQUIPE, aud: AUD };
    const motivo = async (token?: string) => (await verificarAcesso(comToken(token), cfg, AGORA, f)) as { ok: false; motivo: string };
    expect((await motivo()).motivo).toBe('sem token');
    expect((await motivo('abc.def')).motivo).toBe('token malformado');
    expect((await motivo(await assinar(privada, valido({ aud: ['outro'] })))).motivo).toBe('aud');
    expect((await motivo(await assinar(privada, valido({ iss: 'https://outra.cloudflareaccess.com' })))).motivo).toBe('emissor');
    expect((await motivo(await assinar(privada, valido({ exp: t - 1 })))).motivo).toBe('vencido');
    expect((await motivo(await assinar(privada, valido({ nbf: t + 3600 })))).motivo).toBe('ainda não vale');
    expect((await motivo(await assinar(privada, valido(), { alg: 'none' }))).motivo).toBe('algoritmo');
  });

  it('recusa assinatura de outra chave e chave desconhecida', async () => {
    const dona = await par();
    const intrusa = await par();
    const { f } = certificados([dona.jwk]);
    const cfg = { equipe: EQUIPE, aud: AUD };
    expect(await verificarAcesso(comToken(await assinar(intrusa.privada, valido())), cfg, AGORA, f)).toEqual({ ok: false, motivo: 'assinatura' });
    expect(await verificarAcesso(comToken(await assinar(dona.privada, valido(), { kid: 'nova' })), cfg, AGORA, f)).toEqual({ ok: false, motivo: 'chave desconhecida' });
  });

  it('guarda as chaves e só busca de novo quando aparece uma chave nova', async () => {
    const velha = await par();
    const nova = { ...(await par()), kid: 'k2' };
    const certs = certificados([velha.jwk]);
    const cfg = { equipe: EQUIPE, aud: AUD };
    await verificarAcesso(comToken(await assinar(velha.privada, valido())), cfg, AGORA, certs.f);
    await verificarAcesso(comToken(await assinar(velha.privada, valido())), cfg, AGORA, certs.f);
    expect(certs.pedidos()).toBe(1);
    // Chave nova: o Access publicou k2; a primeira consulta falha, a segunda (renovada) acerta.
    const certs2 = certificados([velha.jwk, { ...nova.jwk, kid: 'k2' }]);
    const r = await verificarAcesso(comToken(await assinar(nova.privada, valido(), { kid: 'k2' })), cfg, AGORA, certs2.f);
    expect(r).toEqual({ ok: true, email: 'paulo@exemplo.com' });
    expect(certs2.pedidos()).toBe(1);
  });
});

describe('painel (Worker)', () => {
  const painel = { geradoEm: AGORA.toISOString(), instagram: { disponivel: false, motivo: 'x' } } as unknown as PainelDeAudiencia;
  const montar = async () => {
    const { privada, jwk } = await par();
    const { f } = certificados([jwk]);
    let leituras = 0;
    const ler = async () => {
      leituras++;
      return painel;
    };
    const env: Env = { DATABASE_URL: 'postgres://x', ACCESS_EQUIPE: EQUIPE, ACCESS_AUD: AUD };
    const token = () => assinar(privada, valido());
    return { env, f, ler, token, leituras: () => leituras };
  };

  it('sem configuração do Access: desligado, sem tocar no banco', async () => {
    const { f, ler, token, leituras } = await montar();
    const r = await responder(comToken(await token(), 'https://p/audiencia.json'), { DATABASE_URL: 'postgres://x' }, AGORA, f, ler);
    expect(r.status).toBe(503);
    expect(leituras()).toBe(0);
  });

  it('sem token ou com token inválido: 403 e o banco nem é consultado', async () => {
    const { env, f, ler, leituras } = await montar();
    expect((await responder(comToken(undefined, 'https://p/audiencia.json'), env, AGORA, f, ler)).status).toBe(403);
    expect((await responder(comToken('a.b.c', 'https://p/audiencia.json'), env, AGORA, f, ler)).status).toBe(403);
    expect(leituras()).toBe(0);
  });

  it('com token válido: a página sai com CSP, sem CORS e sem cache', async () => {
    const { env, f, ler, token } = await montar();
    const r = await responder(comToken(await token()), env, AGORA, f, ler);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toContain('text/html');
    expect(r.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('access-control-allow-origin')).toBeNull();
    expect(await r.text()).toContain('Painel de audiência');
  });

  it('com token válido: os números em JSON, uma leitura por pedido', async () => {
    const { env, f, ler, token, leituras } = await montar();
    const r = await responder(comToken(await token(), 'https://p/audiencia.json'), env, AGORA, f, ler);
    expect(r.status).toBe(200);
    expect(((await r.json()) as PainelDeAudiencia).geradoEm).toBe(AGORA.toISOString());
    expect(leituras()).toBe(1);
  });

  it('erro no banco vira 502 sem vazar a mensagem', async () => {
    const { env, f, token } = await montar();
    const ler = async () => {
      throw new Error('senha do banco: segredo');
    };
    const r = await responder(comToken(await token(), 'https://p/audiencia.json'), env, AGORA, f, ler);
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('segredo');
  });

  it('só GET; outras rotas dão 404', async () => {
    const { env, f, ler, token } = await montar();
    expect((await responder(comToken(await token(), 'https://p/', 'POST'), env, AGORA, f, ler)).status).toBe(405);
    expect((await responder(comToken(await token(), 'https://p/qualquer'), env, AGORA, f, ler)).status).toBe(404);
  });
});
