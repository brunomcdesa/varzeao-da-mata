/** Regras puras da Conta da Liga no site (ADR-0190), sem tocar no navegador. */
import type { JogadorDaConta } from './conta.js';

/** O navegador de dentro do Instagram (o Google recusa o login ali: disallowed_useragent). */
export function noInstagram(ua: string): boolean {
  return /\bInstagram\b/i.test(ua);
}

/** No Android, abre o mesmo endereço no Chrome; no iPhone não há jeito: a tela ensina o caminho. */
export function linkParaONavegador(ua: string, url: string): string | null {
  if (!/Android/i.test(ua)) return null;
  const u = new URL(url);
  return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
}

/** Só caminhos do próprio site (o mesmo filtro da borda). */
export function voltaSegura(v: unknown): string | undefined {
  return typeof v === 'string' && /^#\/[A-Za-z0-9/_-]{0,80}$/.test(v) ? v : undefined;
}

/**
 * Qual Jogador fica em uso depois de entrar: o do link de Vínculo, senão o que o aparelho já
 * usava (se está na Conta), senão o primeiro da Conta.
 */
export function jogadorEmUso(jogadores: JogadorDaConta[], atual: string | null, doLink?: string): string | null {
  if (doLink) return doLink;
  if (atual && jogadores.some((j) => j.jogadorId === atual)) return atual;
  return jogadores[0]?.jogadorId ?? null;
}

/** Onde o Vínculo mora: na Conta da Liga (da T5 em diante, ADR-0190) ou no navegador (antes dela). */
export const lugarDoVinculo = (comConta: boolean): string => (comConta ? 'à sua Conta da Liga' : 'a este navegador');

/** O convite para vincular, na página do Jogador. */
export const conviteParaVincular = (username: string, comConta: boolean, tecnico = false): string =>
  `Vincule o @${username} ${lugarDoVinculo(comConta)} para ${tecnico ? 'cuidar do Time' : 'pedir a transferência ou trocar de posição'} por aqui. É rápido: você manda um código na DM da Liga${comConta ? ', uma vez só' : ''}.`;

/**
 * A página de um Jogador que não é o em uso mostra o convite (vincular ou "Usar este Jogador")?
 * Sem Conta, é um Jogador por navegador; com Conta, cabem vários (ADR-0190).
 */
export const mostraConvite = (emUso: string | null, daPagina: string, comConta: boolean): boolean =>
  emUso !== daPagina && (emUso === null || comConta);
