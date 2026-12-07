/**
 * Confere o token que o Cloudflare Access põe em cada pedido (cabeçalho Cf-Access-Jwt-Assertion).
 * O Access já barra quem não entrou, mas conferir aqui é a segunda trava: se alguém desligar o
 * Access por engano, o painel continua fechado. Sem equipe e sem AUD configurados, nada passa.
 *
 * Documentação: https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/
 */

export interface ConfigDoAccess {
  /** Domínio da equipe no Zero Trust, com ou sem o sufixo `.cloudflareaccess.com`. */
  equipe: string;
  /** "Application Audience (AUD) tag" do aplicativo no Access. */
  aud: string;
}

export type ResultadoDoAcesso = { ok: true; email: string | null } | { ok: false; motivo: string };

interface Chave extends JsonWebKey {
  kid?: string;
}

const CABECALHO = 'cf-access-jwt-assertion';
const VALIDADE_DAS_CHAVES_MS = 60 * 60_000;

/** Chaves públicas por equipe: o Access as troca de tempos em tempos, então não vale guardar para sempre. */
const guardadas = new Map<string, { chaves: Chave[]; em: number }>();

export const dominioDaEquipe = (equipe: string) => {
  const e = equipe.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return e.endsWith('.cloudflareaccess.com') ? e : `${e}.cloudflareaccess.com`;
};

function base64url(texto: string): Uint8Array {
  const b = atob(texto.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(texto.length / 4) * 4, '='));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
const json = <T>(texto: string): T => JSON.parse(new TextDecoder().decode(base64url(texto))) as T;

async function chavesDe(dominio: string, agora: number, f: typeof fetch, renovar: boolean): Promise<Chave[]> {
  const g = guardadas.get(dominio);
  if (g && !renovar && agora - g.em < VALIDADE_DAS_CHAVES_MS) return g.chaves;
  const r = await f(`https://${dominio}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error(`certificados do Access: ${r.status}`);
  const chaves = ((await r.json()) as { keys?: Chave[] }).keys ?? [];
  guardadas.set(dominio, { chaves, em: agora });
  return chaves;
}

/** Só para os testes: esquece as chaves guardadas. */
export const esquecerChaves = () => guardadas.clear();

export async function verificarAcesso(req: Request, config: ConfigDoAccess, agora: Date, f: typeof fetch = fetch): Promise<ResultadoDoAcesso> {
  const token = req.headers.get(CABECALHO);
  if (!token) return { ok: false, motivo: 'sem token' };
  const partes = token.split('.');
  if (partes.length !== 3) return { ok: false, motivo: 'token malformado' };
  const [h, p, s] = partes as [string, string, string];
  try {
    const cabecalho = json<{ alg?: string; kid?: string }>(h);
    const dados = json<{ aud?: string | string[]; iss?: string; exp?: number; nbf?: number; email?: string }>(p);
    if (cabecalho.alg !== 'RS256') return { ok: false, motivo: 'algoritmo' };

    const dominio = dominioDaEquipe(config.equipe);
    const t = Math.floor(agora.getTime() / 1000);
    if (dados.iss !== `https://${dominio}`) return { ok: false, motivo: 'emissor' };
    const auds = Array.isArray(dados.aud) ? dados.aud : [dados.aud];
    if (!auds.includes(config.aud)) return { ok: false, motivo: 'aud' };
    if (typeof dados.exp !== 'number' || dados.exp <= t) return { ok: false, motivo: 'vencido' };
    if (typeof dados.nbf === 'number' && dados.nbf > t + 60) return { ok: false, motivo: 'ainda não vale' };

    // Chave desconhecida pode ser chave nova: busca de novo uma vez antes de recusar.
    let chave = (await chavesDe(dominio, agora.getTime(), f, false)).find((k) => k.kid === cabecalho.kid);
    if (!chave) chave = (await chavesDe(dominio, agora.getTime(), f, true)).find((k) => k.kid === cabecalho.kid);
    if (!chave) return { ok: false, motivo: 'chave desconhecida' };

    const pub = await crypto.subtle.importKey('jwk', chave, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const assinatura = base64url(s);
    const valido = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pub, assinatura, new TextEncoder().encode(`${h}.${p}`));
    return valido ? { ok: true, email: dados.email ?? null } : { ok: false, motivo: 'assinatura' };
  } catch (e) {
    return { ok: false, motivo: `erro: ${(e as Error).message}`.slice(0, 120) };
  }
}
