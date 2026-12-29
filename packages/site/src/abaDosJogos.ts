import { ehRodadaDoMundial, type LigaPublica } from '@liga/shared';
import { rodadaAtual } from './calendario.js';

/**
 * Com Copa na Temporada, Jogos tem duas sub-abas: Liga (Rodadas e Mata-mata das Séries) e
 * Copa (a chave). Com Amistosos (ADR-0129), uma terceira; com Mundial da Mata (ADR-0231), a dele. Sem aba na URL, abre a do jogo da vez.
 */
export function abaDosJogos(l: LigaPublica, pedida: string | undefined, agora = Date.now()): 'LIGA' | 'COPA' | 'AMISTOSOS' | 'MUNDIAL' | null {
  const temAmistoso = l.calendario.some((p) => p.amistoso);
  if (!l.calendario.some((p) => p.copa) && !temAmistoso && !l.mundial) return null;
  if (pedida === 'mundial' && l.mundial) return 'MUNDIAL';
  if (pedida === 'copa' && l.calendario.some((p) => p.copa)) return 'COPA';
  if (pedida === 'amistosos' && temAmistoso) return 'AMISTOSOS';
  if (pedida === 'liga') return 'LIGA';
  const daVez = rodadaAtual(l, agora);
  if (l.mundial && daVez !== null && ehRodadaDoMundial(daVez)) return 'MUNDIAL';
  return l.calendario.some((p) => p.rodada === daVez && p.copa) ? 'COPA' : 'LIGA';
}
