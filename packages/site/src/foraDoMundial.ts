/**
 * Quem chegou ao Time depois do fim da Temporada anterior não joga o Mundial nem a Supercopa
 * (ADR-0241): o selo no Elenco, o aviso na Escalação provável (com os nomes) e o da página do Jogador.
 */
import { NAO_JOGA, doTime, foraDoMataMata, limiteDoProximoJogo, type ForaDoNovato, type JogadorPublico, type LigaPublica } from '@liga/shared';
import { html, type Html } from './ui.js';

const nome = (j: Pick<JogadorPublico, 'username' | 'apelido'>) => j.apelido || `@${j.username}`;
const maiuscula = (s: string) => s[0]!.toUpperCase() + s.slice(1);

export const seloForaDoMundial = (fora: ForaDoNovato): Html =>
  html` <span class="selo-estreia" title="Chegou depois do fim da última Temporada: estreia na Copa">${maiuscula(NAO_JOGA[fora])}</span>`;

export function avisoForaDoMundial(novatos: readonly Pick<JogadorPublico, 'username' | 'apelido'>[], fora: ForaDoNovato): Html {
  const nomes = new Intl.ListFormat('pt-BR').format(novatos.map(nome));
  const varios = novatos.length > 1;
  const naoJoga = varios ? NAO_JOGA[fora].replace('não joga', 'Não jogam') : maiuscula(NAO_JOGA[fora]);
  return html`<p class="legenda aviso-mata-mata"><strong>${naoJoga}:</strong> ${nomes}. ${varios ? 'Chegaram' : 'Chegou'} depois do fim da última Temporada e ${varios ? 'estreiam' : 'estreia'} na Copa.</p>`;
}

export function avisoDoJogadorForaDoMundial(j: Pick<JogadorPublico, 'time' | 'inscritoEm'>, l: Pick<LigaPublica, 'calendario' | 'travaDaSupercopa'>): Html | '' {
  const limite = limiteDoProximoJogo(l.calendario, j.time, l.travaDaSupercopa);
  if (!limite?.fora || !foraDoMataMata(j, limite.ate)) return '';
  return html`<p class="aviso-cartao pendurado"><span><strong>${maiuscula(NAO_JOGA[limite.fora])}:</strong> chegou ao elenco ${doTime(j.time)} depois do fim da última Temporada. Estreia na Copa.</span></p>`;
}
