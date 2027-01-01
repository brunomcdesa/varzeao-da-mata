/** História da Liga: cada Temporada com campeão, vice, Copa e Supercopa (ADR-0146), Final, Craque, artilheiro, assistências, melhor goleiro, zagueiro e meia, e a galeria de títulos. */
import { IDENTIDADE, temPontosCorridos, timesQueTrocamDeSerie, type TemporadaNaHistoria, type Serie, type TimeId } from '@liga/shared';
import type { CorridosDaSerie } from '../corridos.js';
import { liga } from '../dados.js';
import { bonecoImg, curto, escudoImg, html, nota, taca, type Html } from '../ui.js';
import { legendaDosTitulos, titulosPorTime, type Competicao } from '../temporada.js';
import { tabelaDeClassificacao } from './comum.js';
import type { Pagina } from './tipos.js';

type Placar = { mandante: number; visitante: number; penaltis?: { mandante: number; visitante: number } };

/** Classe da taça por competição (ADR-0146): branca no Mundial (ADR-0232), dourada na Liga, verde-esmeralda na Copa, azul na Supercopa (ADR-0174). */
const CLASSE_DA_TACA: Record<Competicao, string> = { MUNDIAL: 'trofeu trofeu-mundial', LIGA: 'trofeu', COPA: 'trofeu trofeu-copa', SUPERCOPA: 'trofeu trofeu-supercopa' };

const timeLink = (t: TimeId) => html`<a class="time-link" href="#/time/${t}">${escudoImg(t, 0.75)} ${curto(t)}</a>`;

/** Campeão e vice do Mundial, da Copa ou da Supercopa (ADR-0146): só com campeão; a Final vai como link. */
function fatosDaTaca(nome: 'do Mundial' | 'da Copa' | 'da Supercopa', competicao: Competicao, campeao: TimeId | null, final: { partidaId: number; mandante: TimeId; visitante: TimeId; placar: Placar | null } | null): Html[] {
  if (!campeao) return [];
  const vice = final ? (final.mandante === campeao ? final.visitante : final.mandante) : null;
  const pl = final?.placar;
  return [
    html`<div class="fato-taca"><dt>${taca(14, CLASSE_DA_TACA[competicao])} Campeão ${nome}</dt><dd>${timeLink(campeao)}${
      final && pl
        ? html`<small><a href="#/partida/${final.partidaId}">${competicao === 'SUPERCOPA' ? 'Jogo' : 'Final'}: ${curto(final.mandante)} ${pl.mandante} × ${pl.visitante} ${curto(final.visitante)}</a>${pl.penaltis ? ` · pênaltis ${pl.penaltis.mandante}–${pl.penaltis.visitante}` : ''}</small>`
        : ''
    }</dd></div>`,
    ...(vice ? [html`<div><dt>Vice ${nome}</dt><dd>${timeLink(vice)}</dd></div>`] : []),
  ];
}

/** A tabela de uma Temporada de pontos corridos na História: só o campeão, sem conta de Rodada. */
const corridosDaHistoria = (serie: Serie, campeao: TimeId | null): CorridosDaSerie => ({ serie, faltam: 0, acabou: Boolean(campeao), campeao, titulo: null, outra: null });

function linhaDaTemporada(t: TemporadaNaHistoria): Html {
  // Antes da estreia (Pré-temporada) não há líder: a tabela está zerada.
  const lider = t.tabela[0] && t.tabela[0].jogos > 0 ? t.tabela[0].time : undefined;
  const andamento = !t.campeao;
  const preTemporada = t.status === 'PRE_TEMPORADA';
  // Pontos corridos (ADR-0187): sem Final, o campeão é o 1º da tabela; sobem e caem 3.
  const corridos = temPontosCorridos(t.numero);
  const trocam = timesQueTrocamDeSerie(t.numero);
  const fatos: Html[] = [];
  if (corridos && t.campeao && t.tabela[0]) {
    const c = t.tabela[0];
    fatos.push(html`<div><dt>Campanha</dt><dd>${c.pontos} pontos<small>${c.vitorias} vitórias, ${c.empates} empates e ${c.derrotas} derrotas</small></dd></div>`);
  }
  if (t.final) {
    const pl = t.final.placar;
    fatos.push(html`<div><dt>Final</dt><dd><a href="#/partida/${t.final.partidaId}">${curto(t.final.mandante)} ${pl.mandante} × ${pl.visitante} ${curto(t.final.visitante)}</a>${
      pl.penaltis ? html`<small>pênaltis ${pl.penaltis.mandante}–${pl.penaltis.visitante}</small>` : ''
    }</dd></div>`);
  }
  if (t.vice) fatos.push(html`<div><dt>Vice</dt><dd><a class="time-link" href="#/time/${t.vice}">${escudoImg(t.vice, 0.75)} ${curto(t.vice)}</a>${corridos && t.tabela[1] ? html`<small>${t.tabela[1].pontos} pontos</small>` : ''}</dd></div>`);
  // Mundial, Copa e Supercopa (ADR-0146): logo depois da Liga, só quando já têm campeão.
  if (t.mundial) fatos.push(...fatosDaTaca('do Mundial', 'MUNDIAL', t.mundial.campeao, t.mundial.final));
  if (t.copa) fatos.push(...fatosDaTaca('da Copa', 'COPA', t.copa.campeao, t.copa.final));
  if (t.supercopa) fatos.push(...fatosDaTaca('da Supercopa', 'SUPERCOPA', t.supercopa.campeao, t.supercopa));
  if (t.craque) {
    fatos.push(html`<div><dt>Craque da Temporada</dt><dd><a class="fato-jogador" href="#/jogador/${t.craque.jogadorId}">${bonecoImg(t.craque.time, t.craque.posicao, t.craque.username, 1.5)} ${t.craque.apelido || `@${t.craque.username}`}</a><small>${curto(t.craque.time)}</small></dd></div>`);
  } else if (!andamento) {
    fatos.push(html`<div><dt>Craque da Temporada</dt><dd class="espera">votação aberta</dd></div>`);
  }
  if (t.artilheiro) {
    fatos.push(html`<div><dt>Artilheiro</dt><dd><a class="fato-jogador" href="#/jogador/${t.artilheiro.jogadorId}">${bonecoImg(t.artilheiro.time, t.artilheiro.posicao, t.artilheiro.username, 1.5)} ${t.artilheiro.apelido || `@${t.artilheiro.username}`}</a><small>${t.artilheiro.gols} gols</small></dd></div>`);
  }
  if (t.assistente) {
    const a = t.assistente;
    fatos.push(html`<div><dt>Mais assistências</dt><dd><a class="fato-jogador" href="#/jogador/${a.jogadorId}">${bonecoImg(a.time, a.posicao, a.username, 1.5)} ${a.apelido || `@${a.username}`}</a><small>${a.assistencias} ${a.assistencias === 1 ? 'assistência' : 'assistências'}</small></dd></div>`);
  }
  if (t.goleiro) {
    fatos.push(html`<div><dt>Melhor goleiro</dt><dd><a class="fato-jogador" href="#/jogador/${t.goleiro.jogadorId}">${bonecoImg(t.goleiro.time, t.goleiro.posicao, t.goleiro.username, 1.5)} ${t.goleiro.apelido || `@${t.goleiro.username}`}</a><small>nota média ${nota(t.goleiro.notaMedia)} · ${t.goleiro.defesas} defesas · ${t.goleiro.golsSofridos} gols sofridos</small></dd></div>`);
  }
  // Melhor zagueiro e melhor meia (ADR-0113): a regra do Carrapato e do Garçom.
  if (t.zagueiro) {
    const z = t.zagueiro;
    fatos.push(html`<div><dt>Melhor zagueiro</dt><dd><a class="fato-jogador" href="#/jogador/${z.jogadorId}">${bonecoImg(z.time, z.posicao, z.username, 1.5)} ${z.apelido || `@${z.username}`}</a><small>nota média ${nota(z.notaMedia)} · ${z.desarmes} ${z.desarmes === 1 ? 'desarme' : 'desarmes'}</small></dd></div>`);
  }
  if (t.meia) {
    const m = t.meia;
    fatos.push(html`<div><dt>Melhor meia</dt><dd><a class="fato-jogador" href="#/jogador/${m.jogadorId}">${bonecoImg(m.time, m.posicao, m.username, 1.5)} ${m.apelido || `@${m.username}`}</a><small>nota média ${nota(m.notaMedia)} · ${m.assistencias} ${m.assistencias === 1 ? 'assistência' : 'assistências'}</small></dd></div>`);
  }
  // Série B (ADR-0017): campeão, Final e Craque da B.
  const b = t.serieB;
  if (b?.campeao) {
    fatos.push(html`<div><dt>Campeão da Série B</dt><dd><a class="time-link" href="#/time/${b.campeao}">${escudoImg(b.campeao, 0.75)} ${curto(b.campeao)}</a>${
      b.final ? html`<small><a href="#/partida/${b.final.partidaId}">Final: ${curto(b.final.mandante)} ${b.final.placar.mandante} × ${b.final.placar.visitante} ${curto(b.final.visitante)}</a></small>` : ''
    }</dd></div>`);
    if (b.final) fatos.push(html`<div><dt>Sobem para a Série A</dt><dd>${[b.final.mandante, b.final.visitante].map((x) => html`<a class="time-link" href="#/time/${x}">${escudoImg(x, 0.75)} ${curto(x)}</a> `)}</dd></div>`);
  }
  if (corridos && b?.campeao) fatos.push(html`<div><dt>Sobem para a Série A</dt><dd>${b.tabela.slice(0, trocam).map((x) => html`<a class="time-link" href="#/time/${x.time}">${escudoImg(x.time, 0.75)} ${curto(x.time)}</a> `)}</dd></div>`);
  if (b?.craque) {
    fatos.push(html`<div><dt>Craque da Série B</dt><dd><a class="fato-jogador" href="#/jogador/${b.craque.jogadorId}">${bonecoImg(b.craque.time, b.craque.posicao, b.craque.username, 1.5)} ${b.craque.apelido || `@${b.craque.username}`}</a><small>${curto(b.craque.time)}</small></dd></div>`);
  }
  if (b && !andamento && t.tabela.length) {
    const caem = t.tabela.slice(-trocam).map((l) => l.time);
    fatos.push(html`<div><dt>Caem para a Série B</dt><dd>${caem.map((x) => html`<a class="time-link" href="#/time/${x}">${escudoImg(x, 0.75)} ${curto(x)}</a> `)}</dd></div>`);
  }
  if (lider && !(corridos && !andamento)) fatos.push(html`<div><dt>${andamento ? 'Líder agora' : 'Melhor da Fase de Liga'}</dt><dd><a class="time-link" href="#/time/${lider}">${escudoImg(lider, 0.75)} ${curto(lider)}</a><small>${t.tabela[0]!.pontos} pontos</small></dd></div>`);

  const inicio = new Date(`${t.inicio}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  return html`<li class="temporada ${andamento ? 'em-andamento' : ''}">
    <div class="temporada-campeao" style="${t.campeao ? `--cor:${IDENTIDADE[t.campeao].primaria}` : ''}">
      <p class="temporada-numero">Temporada ${t.numero}</p>
      ${t.campeao
        ? html`${taca(34, 'trofeu')}<a class="campeao-time" href="#/time/${t.campeao}">${escudoImg(t.campeao, 3, '', { reservar: true })}<span>${curto(t.campeao)}</span></a><p class="temporada-data">começou em ${inicio}</p>`
        : preTemporada
          ? html`<p class="temporada-andamento">Pré-temporada</p><p class="temporada-data">começa em ${inicio}</p>`
          : html`<p class="temporada-andamento">Em andamento</p><p class="temporada-data">começou em ${inicio}</p>`}
    </div>
    <dl class="temporada-fatos">${fatos}</dl>
    ${t.tabela.some((l) => l.jogos > 0)
      ? html`<details class="temporada-tabela"><summary>${corridos ? 'Tabela' : 'Tabela da Fase de Liga'}${b ? ' (Série A e Série B)' : ''}</summary><div class="quadro-negro">${
          b
            ? html`<h3 class="subsecao-serie"><span class="selo-serie serie-a">Série A</span></h3>${tabelaDeClassificacao(t.tabela, { compacta: true, semLegenda: true, serie: 'A', ...(corridos ? { caem: trocam, corridos: corridosDaHistoria('A', t.campeao) } : {}) })}<h3 class="subsecao-serie"><span class="selo-serie serie-b">Série B</span></h3>${tabelaDeClassificacao(b.tabela, { compacta: true, semLegenda: true, serie: 'B', ...(corridos ? { sobem: trocam, corridos: corridosDaHistoria('B', b.campeao) } : {}) })}`
            : tabelaDeClassificacao(t.tabela, { compacta: true, semLegenda: true })
        }</div></details>`
      : ''}
  </li>`;
}

export const paginaHistoria: Pagina = async (main) => {
  const l = await liga();
  const ranking = titulosPorTime(l.temporadas);
  main.innerHTML = html`<h1 class="titulo-pagina">História da Liga</h1>
    ${ranking.length
      ? html`<section class="galeria" aria-labelledby="titulo-galeria">
          <h2 id="titulo-galeria" class="secao">Títulos por Time</h2>
          <ul class="galeria-lista">${ranking.map(
            ({ time, titulos }) => html`<li><a href="#/time/${time}">${escudoImg(time, 2, '', { reservar: true })}<span class="galeria-nome">${curto(time)}</span>
              <span class="galeria-tacas">${titulos.map((x) => taca(18, CLASSE_DA_TACA[x.competicao]))}</span>
              <small>${legendaDosTitulos(titulos)}</small></a></li>`,
          )}</ul>
        </section>`
      : ''}
    <section aria-labelledby="titulo-temporadas">
      <h2 id="titulo-temporadas" class="secao">Temporadas</h2>
      ${l.temporadas.length ? html`<ol class="temporadas" reversed>${l.temporadas.map(linhaDaTemporada)}</ol>` : html`<p class="placa vazio">A primeira Temporada ainda não começou.</p>`}
    </section>`.s;
};
