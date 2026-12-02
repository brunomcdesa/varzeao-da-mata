/**
 * Página Apoie (ADR-0140): o site pede a chave do Pix e manda o aviso de quem pagou.
 *
 *   GET  /apoie        {chave, nome, cidade} ou {chave: null} sem PIX_CHAVE
 *   POST /apoie/aviso  {username, valorCentavos, nomePagador, turnstile?} → {ok, mensagem}
 *
 * A chave aleatória fica no ambiente da borda (PIX_CHAVE, nunca no código). O aviso vira uma
 * pendência no Painel do Dono; nada é aprovado sozinho.
 */
import type { Banco } from '../../worker/src/banco.js';
import { avisarApoio } from '../../worker/src/apoioAvulso.js';

export interface EnvApoie {
  /** Chave aleatória do Pix que recebe o Apoio avulso. Sem ela, a página mostra "em breve". */
  PIX_CHAVE?: string;
  /** Nome do recebedor no QR (padrão: Varzeao da Mata). */
  PIX_NOME?: string;
  /** Cidade do recebedor no QR (padrão: Londrina). */
  PIX_CIDADE?: string;
  TURNSTILE_SECRET?: string;
}

/** Avisos por IP por hora, para ninguém encher o Painel. */
export const AVISOS_POR_IP_POR_HORA = 10;

type Fetch = typeof fetch;
type Kv = Pick<KVNamespace, 'get' | 'put'>;

async function resumoDoIp(ip: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`apoie:${ip}`));
  return [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function rotaDoApoie(
  req: Request,
  env: EnvApoie,
  kv: Kv,
  comBanco: (<T>(fn: (b: Banco) => Promise<T>) => Promise<T>) | null,
  json: (dados: unknown, status?: number, extra?: Record<string, string>) => Response,
  agora: Date,
  f: Fetch = fetch,
): Promise<Response | null> {
  const { pathname } = new URL(req.url);
  if (pathname === '/apoie' && req.method === 'GET') {
    const chave = env.PIX_CHAVE?.trim() || null;
    return json(chave ? { chave, nome: env.PIX_NOME || 'Varzeao da Mata', cidade: env.PIX_CIDADE || 'Londrina' } : { chave: null }, 200, { 'cache-control': 'public, max-age=300' });
  }
  if (pathname !== '/apoie/aviso') return null;
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  if (!comBanco) return json({ ok: false, mensagem: 'O aviso não está disponível agora. Tente mais tarde.' }, 503);
  const corpo = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!corpo) return json({ ok: false, mensagem: 'Pedido inválido.' }, 400);

  const ip = req.headers.get('cf-connecting-ip') ?? 'sem-ip';
  if (env.TURNSTILE_SECRET) {
    const r = await f('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(corpo.turnstile ?? ''), remoteip: ip }),
    });
    const ok = ((await r.json().catch(() => ({}))) as { success?: boolean }).success;
    if (!ok) return json({ ok: false, mensagem: 'Não deu para confirmar que você não é robô. Tente de novo.' }, 403);
  }
  const hora = agora.toISOString().slice(0, 13);
  const chaveIp = `apoie-ip/${hora}/${await resumoDoIp(ip)}`;
  const usados = Number((await kv.get(chaveIp)) ?? 0);
  if (usados >= AVISOS_POR_IP_POR_HORA) return json({ ok: false, mensagem: 'Muitos avisos daqui agora. Tente de novo em uma hora.' }, 429);

  const r = await comBanco((b) => b.transacao((t) => avisarApoio(t, { username: corpo.username, valorCentavos: corpo.valorCentavos, nomePagador: corpo.nomePagador }, agora)));
  if (r.ok) await kv.put(chaveIp, String(usados + 1), { expirationTtl: 2 * 3600 });
  return json(r, r.ok ? 200 : 400);
}
