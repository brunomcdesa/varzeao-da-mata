import { ehRodadaDaSupercopa, ehRodadaDoMundial, type LigaPublica } from '@liga/shared';
import { temTelaDaSupercopa } from './supercopa.js';
import { rodadaAtual } from './calendario.js';

/**
 * Com Copa na Temporada, Jogos tem duas sub-abas: Liga (Rodadas e Mata-mata das Séries) e
 * Copa (a chave). Com Amistosos (ADR-0129), uma terceira; com Mundial da Mata (ADR-0232), a dele; e a da Supercopa (ADR-0233). Sem aba na URL, abre a do jogo da vez.
 */
export function abaDosJogos(l: LigaPublica, pedida: string | undefined, agora = Date.now()): 'LIGA' | 'COPA' | 'AMISTOSOS' | 'MUNDIAL' | 'SUPERCOPA' | null {
  const temAmistoso = l.calendario.some((p) => p.amistoso);
  if (!l.calendario.some((p) => p.copa) && !temAmistoso && !l.mundial && !temTelaDaSupercopa(l)) return null;
  if (pedida === 'supercopa' && temTelaDaSupercopa(l)) return 'SUPERCOPA';
  if (pedida === 'mundial' && l.mundial) return 'MUNDIAL';
  if (pedida === 'copa' && l.calendario.some((p) => p.copa)) return 'COPA';
  if (pedida === 'amistosos' && temAmistoso) return 'AMISTOSOS';
  if (pedida === 'liga') return 'LIGA';
  const daVez = rodadaAtual(l, agora);
  if (l.mundial && daVez !== null && ehRodadaDoMundial(daVez)) return 'MUNDIAL';
  if (daVez !== null && ehRodadaDaSupercopa(daVez)) return 'SUPERCOPA';
  return l.calendario.some((p) => p.rodada === daVez && p.copa) ? 'COPA' : 'LIGA';
}
