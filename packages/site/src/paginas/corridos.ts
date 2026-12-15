/** Blocos dos pontos corridos (ADR-0187): a placa do campeão e o que a última Rodada decide. */
import { IDENTIDADE, type LigaPublica, type Serie, type TimeId } from '@liga/shared';
import { tabelaDaSerie, temSeries } from '../dados.js';
import { brigamNaOutra, brigamPeloTitulo, corridosDaSerie } from '../corridos.js';
import { curto, escudoImg, html, taca, type Html } from '../ui.js';

/** "Onça já é campeão da Série A, com 2 Rodadas por jogar"; vazio enquanto o título está aberto. */
export function blocoDoTitulo(l: LigaPublica, s: Serie): Html {
  const c = corridosDaSerie(l, s);
  if (!c?.campeao) return html``;
  const daSerie = temSeries(l) ? ` da Série ${s}` : '';
  const linha = tabelaDaSerie(l, s).find((x) => x.time === c.campeao)!;
  return html`<a class="placa placa-do-titulo ${s === 'B' ? 'da-b' : ''}" href="#/time/${c.campeao}" style="--cor:${IDENTIDADE[c.campeao].primaria}">
    ${escudoImg(c.campeao, 3, '', { reservar: true })}
    <span class="placa-do-titulo-texto"><strong>${curto(c.campeao)} ${c.acabou ? 'campeão' : 'já é campeão'}${daSerie}</strong>
    <small>${linha.pontos} pontos${c.acabou ? ` em ${linha.jogos} jogos` : c.faltam === 1 ? ' · a taça vem na última Rodada' : ` · faltam ${c.faltam} Rodadas`}</small></span>
    ${taca(34, s === 'B' ? 'trofeu trofeu-serie-b' : 'trofeu')}
  </a>`;
}

/** Só na última Rodada: quem ainda briga pelo título e pelo acesso (B) ou contra a queda (A). */
export function emJogo(l: LigaPublica, s: Serie): Html {
  const c = corridosDaSerie(l, s);
  if (!c?.titulo) return html``;
  const linha = (rotulo: string, times: TimeId[]) =>
    times.length ? html`<div><dt>${rotulo}</dt><dd>${times.map((t) => html`<a class="time-link" href="#/time/${t}">${escudoImg(t, 0.75)} ${curto(t)}</a>`)}</dd></div>` : '';
  const linhas = [linha('Ainda podem ser campeões', brigamPeloTitulo(c)), linha(s === 'B' ? 'Ainda podem subir' : 'Ainda podem cair', brigamNaOutra(c))].filter(Boolean);
  if (!linhas.length) return html``;
  return html`<section class="placa em-jogo"><h3>O que a última Rodada decide</h3><dl>${linhas}</dl></section>`;
}
