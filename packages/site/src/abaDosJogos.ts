import type { LigaPublica } from '@liga/shared';
import { rodadaAtual } from './calendario.js';

/**
 * Com Copa na Temporada, Jogos tem duas sub-abas: Liga (Rodadas e Mata-mata das Séries) e
 * Copa (a chave). Com Amistosos (ADR-0129), uma terceira. Sem aba na URL, abre a do jogo da vez.
 */
export function abaDosJogos(l: LigaPublica, pedida: string | undefined, agora = Date.now()): 'LIGA' | 'COPA' | 'AMISTOSOS' | null {
  const temAmistoso = l.calendario.some((p) => p.amistoso);
  if (!l.calendario.some((p) => p.copa) && !temAmistoso) return null;
  if (pedida === 'copa' && l.calendario.some((p) => p.copa)) return 'COPA';
  if (pedida === 'amistosos' && temAmistoso) return 'AMISTOSOS';
  if (pedida === 'liga') return 'LIGA';
  const daVez = rodadaAtual(l, agora);
  return l.calendario.some((p) => p.rodada === daVez && p.copa) ? 'COPA' : 'LIGA';
}
