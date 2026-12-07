/**
 * Worker do painel de audiência (ADR-0120). Duas rotas, só leitura:
 *   GET /               a página
 *   GET /audiencia.json os números (lidos do banco a cada pedido)
 *
 * Fecha por padrão: sem ACCESS_EQUIPE e ACCESS_AUD configurados, ou sem um token válido do
 * Cloudflare Access, não devolve nada além de uma recusa. Sem CORS: só a própria página usa os dados.
 */
import { neon } from '@neondatabase/serverless';
import type { Banco } from '../../worker/src/banco.js';
import { lerPainelDeAudiencia, type PainelDeAudiencia } from '../../worker/src/painelDeAudiencia.js';
import { verificarAcesso } from './access.js';
import { PAGINA } from './pagina.js';

export interface Env {
  /** Segredo. De preferência uma conexão de um papel só de leitura do Neon. */
  DATABASE_URL?: string;
  /** Domínio da equipe no Zero Trust (ex.: minha-equipe.cloudflareaccess.com). */
  ACCESS_EQUIPE?: string;
  /** AUD do aplicativo no Access. */
  ACCESS_AUD?: string;
}

export type LeitorDoPainel = (url: string, agora: Date) => Promise<PainelDeAudiencia>;

const CABECALHOS = {
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const texto = (corpo: string, status: number) => new Response(corpo, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...CABECALHOS } });

/** Banco só de leitura, por HTTP (uma consulta por pedido, como na borda). */
function bancoDeLeitura(url: string): Banco {
  const sql = neon(url);
  return {
    query: async <R>(q: string, params?: unknown[]) => ({ rows: (await sql.query(q, params ?? [])) as R[] }),
    executar: async () => {
      throw new Error('Painel: só leitura.');
    },
    transacao: async () => {
      throw new Error('Painel: só leitura.');
    },
    fechar: async () => {},
  };
}

const lerDoBanco: LeitorDoPainel = (url, agora) => lerPainelDeAudiencia(bancoDeLeitura(url), agora);

export async function responder(req: Request, env: Env, agora = new Date(), f: typeof fetch = fetch, ler: LeitorDoPainel = lerDoBanco): Promise<Response> {
  if (!env.ACCESS_EQUIPE || !env.ACCESS_AUD) return texto('Painel desligado: falta configurar o Cloudflare Access.', 503);
  if (req.method !== 'GET' && req.method !== 'HEAD') return texto('Método não permitido.', 405);

  const acesso = await verificarAcesso(req, { equipe: env.ACCESS_EQUIPE, aud: env.ACCESS_AUD }, agora, f);
  if (!acesso.ok) return texto('Acesso negado.', 403);

  const { pathname } = new URL(req.url);
  if (pathname === '/') return new Response(PAGINA, { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP, ...CABECALHOS } });
  if (pathname === '/audiencia.json') {
    if (!env.DATABASE_URL) return texto('Falta o segredo DATABASE_URL.', 503);
    try {
      return new Response(JSON.stringify(await ler(env.DATABASE_URL, agora)), { headers: { 'content-type': 'application/json; charset=utf-8', ...CABECALHOS } });
    } catch (e) {
      console.error('painel de audiência:', (e as Error).message);
      return texto('Não deu para ler os números agora.', 502);
    }
  }
  return texto('Não encontrado.', 404);
}

export default {
  fetch: (req: Request, env: Env) => responder(req, env),
};
