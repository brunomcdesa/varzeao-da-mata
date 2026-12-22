/**
 * Página de Carreira (ADR-0025): a vida do Jogador Temporada por Temporada, com o Time (e a
 * Série) de cada uma, os números, o OVR do começo ao fim, os cartões e os troféus.
 * Só existe a partir da Temporada 2: na T1 a Carreira é uma Temporada só, e a página do
 * Jogador já mostra tudo.
 */
import { CONQUISTA_POR_CODIGO, FALA_DO_TIME, IDENTIDADE, NOME_DA_ESPECIALIZACAO, NOME_DA_HABILIDADE, NOME_DA_HABILIDADE_T4, NOME_DA_NOTA, nomeVisivel, temRegrasT2, temporadaDoApp, type JogadorPublico, type TipoTrofeu } from '@liga/shared';
import { jogadores, liga } from '../dados.js';
import { bonecoImg, curto, escudoImg, html, nota, NOME_DA_POSICAO, type Html } from '../ui.js';
import type { Pagina } from './tipos.js';
import { temporadasDaCarreira, textoDoSeloDeApoiador, type TemporadaDaCarreira } from '../carreira.js';

const NOME_DO_TROFEU: Record<TipoTrofeu, [string, string]> = {
  CAMPEAO_MUNDIAL: ['Título do Mundial da Mata', 'Títulos do Mundial da Mata'],
  CAMPEAO: ['Título', 'Títulos'],
  CAMPEAO_COPA: ['Título da Copa', 'Títulos da Copa'],
  CAMPEAO_SUPERCOPA: ['Título da Supercopa', 'Títulos da Supercopa'],
  CHUTEIRA_DE_OURO: ['Chuteira de Ouro', 'Chuteiras de Ouro'],
  GARCOM_DE_OURO: ['Garçom de Ouro', 'Garçons de Ouro'],
  MURALHA_DE_OURO: ['Muralha de Ouro', 'Muralhas de Ouro'],
  LUVA_DE_OURO: ['Luva de Ouro', 'Luvas de Ouro'],
  CRAQUE_TEMPORADA: ['Craque da Temporada', 'Craque da Temporada'],
  SELECAO_TEMPORADA: ['Seleção da Temporada', 'vezes na Seleção da Temporada'],
  CRAQUE_RODADA: ['Craque da Rodada', 'Craques da Rodada'],
  SELECAO_RODADA: ['Seleção da Rodada', 'vezes na Seleção da Rodada'],
  REI_DO_CLASSICO: ['Rei do Clássico', 'Reis do Clássico'],
};

/** Selo de Fundador (ADR-0036), nas cores do Time. Só existe a partir da T2. */
function seloFundador(f: NonNullable<JogadorPublico['fundador']>, completo: boolean): Html {
  const id = IDENTIDADE[f.time];
  const nome = FALA_DO_TIME[f.time];
  return html`<span class="selo-fundador" style="--fundador-cor: ${id.primaria}; --fundador-borda: ${id.secundaria}">${escudoImg(f.time, 1)}<span>${completo ? `Fundador ${nome.artigo === 'a' ? 'da' : 'do'} ${nome.curto}` : 'Fundador'}</span></span>`;
}

/** Conquista (ADR-0090): selo público na Carreira, na cor do nível (fácil, média, difícil). */
function seloConquista(codigo: string): Html {
  const q = CONQUISTA_POR_CODIGO.get(codigo);
  return q ? html`<span class="selo-conquista nivel-${q.nivel.toLowerCase()}" title="${q.descricao}">${q.nome}</span>` : html``;
}

/** Treino jogável (ADR-0159): sequência de dias e os últimos Treinos que valeram. */
function blocoDosTreinos(t: NonNullable<JogadorPublico['treinos']>): Html {
  const nomeDa = (h: string) => NOME_DA_HABILIDADE_T4[h as keyof typeof NOME_DA_HABILIDADE_T4] ?? h;
  const data = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return html`<section class="treinos-carreira placa">
    <h2>Treino <small>${t.sequencia} ${t.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}</small></h2>
    <ul>${t.ultimos.map((x) => html`<li><span>${data(x.dia)}</span> <strong>${nomeDa(x.habilidade)}</strong> <span class="nota-${x.nota.toLowerCase()}"><span class="estrela-nota" aria-hidden="true">★</span> ${NOME_DA_NOTA[x.nota]}</span> <span>+${x.ganho.toFixed(1).replace('.', ',')}</span></li>`)}</ul>
  </section>`;
}

/** Selo da Temporada 1 (ADR-0047): quem se inscreveu na primeira Temporada da Liga. */
function seloT1(): Html {
  return html`<span class="selo-fundador selo-t1"><span class="estrela-t1" aria-hidden="true">★</span><span>Temporada 1</span></span>`;
}

function seloApoiador(a: NonNullable<JogadorPublico['apoiador']>): Html {
  return html`<span class="selo-fundador selo-apoiador${a.ativo ? ' ativo' : ''}"><span class="coracao-apoiador" aria-hidden="true">♥</span><span>${textoDoSeloDeApoiador(a)}</span></span>`;
}

/** Braçadeira (ADR-0112): a faixa de Capitão, com os jogos em que entrou com ela. */
function seloBracadeira(jogos: number): Html {
  return html`<span class="selo-fundador selo-bracadeira"><span class="faixa-bracadeira" aria-hidden="true">C</span><span>Braçadeira · ${jogos} ${jogos === 1 ? 'jogo' : 'jogos'} como Capitão</span></span>`;
}

function cartaoDaTemporada(t: TemporadaDaCarreira, atual: boolean, fundador?: JogadorPublico['fundador'], comSeloT1 = false, bracadeira = 0): Html {
  const delta = t.ovrInicio !== null && t.ovrFim !== null ? t.ovrFim - t.ovrInicio : 0;
  return html`<li class="temporada-carreira placa">
    <header>
      <h2>Temporada ${t.numero}${atual ? html` <small>em andamento</small>` : ''}</h2>
      <p class="times-carreira">${t.times.map(
        (x, i) => html`${i ? html`<span class="seta" aria-label="transferido para">→</span>` : ''}<a href="#/time/${x.time}">${escudoImg(x.time, 1)} ${curto(x.time)}${x.serie ? html` <small>Série ${x.serie}</small>` : ''}</a>`,
      )}</p>
    </header>
    ${t.jogos
      ? html`<dl class="numeros-carreira">
          <div><dt>Jogos</dt><dd>${t.jogos}</dd></div>
          <div><dt>V-E-D</dt><dd>${t.vitorias}-${t.empates}-${t.derrotas}</dd></div>
          <div><dt>Gols</dt><dd>${t.gols}</dd></div>
          <div><dt>Assist.</dt><dd>${t.assistencias}</dd></div>
          <div><dt>Nota média</dt><dd>${nota(t.notaMedia)}</dd></div>
          <div><dt>OVR</dt><dd>${t.ovrInicio} → ${t.ovrFim}${delta ? html` <small class="${delta > 0 ? 'sobe' : 'desce'}">${delta > 0 ? '▲' : '▼'}${Math.abs(delta)}</small>` : ''}</dd></div>
          ${t.amarelos || t.expulsoes ? html`<div><dt>Cartões</dt><dd>${t.amarelos ? html`<span class="mini-cartao amarelo" aria-label="amarelos"></span>${t.amarelos}` : ''} ${t.expulsoes ? html`<span class="mini-cartao vermelho" aria-label="vermelhos"></span>${t.expulsoes}` : ''}</dd></div>` : ''}
        </dl>`
      : html`<p class="vazio-pequeno">${t.amistosos ? 'Ainda não jogou um jogo oficial nesta Temporada.' : 'Ainda não jogou nesta Temporada.'}</p>`}
    ${t.amistosos
      ? html`<p class="linha-amistosos"><span class="selo-serie selo-amistoso">Amistosos</span> ${t.amistosos.jogos} ${t.amistosos.jogos === 1 ? 'jogo' : 'jogos'} · ${t.amistosos.gols} ${t.amistosos.gols === 1 ? 'gol' : 'gols'} · ${t.amistosos.assistencias} assist. · nota ${nota(t.amistosos.notaMedia)}</p>`
      : ''}
    ${fundador?.temporada === t.numero || (comSeloT1 && t.numero === 1)
      ? html`<p class="trofeus-carreira">${comSeloT1 && t.numero === 1 ? seloT1() : ''}${fundador?.temporada === t.numero ? seloFundador(fundador, true) : ''}</p>`
      : ''}
    ${bracadeira ? html`<p class="trofeus-carreira">${seloBracadeira(bracadeira)}</p>` : ''}
    ${t.trofeus.length ? html`<p class="trofeus-carreira">${t.trofeus.map(([tipo, n]) => html`<span class="selo">${n > 1 ? `${n} ` : ''}${NOME_DO_TROFEU[tipo][n > 1 ? 1 : 0]}</span>`)}</p>` : ''}
  </li>`;
}

export const paginaCarreira: Pagina = async (main, [id]) => {
  const [todos, l] = await Promise.all([jogadores(), liga()]);
  const j = todos.find((x) => x.id === id);
  // Na Temporada 1 a página não existe (o site da T1 não mostra nada da T2).
  if (!j || !temRegrasT2(temporadaDoApp(l) ?? 0)) {
    main.innerHTML = html`<p class="placa vazio">Página não encontrada. <a href="#/jogadores">Buscar Jogadores</a>.</p>`.s;
    return;
  }
  const temporadas = temporadasDaCarreira(j);
  const atual = l.temporada?.numero;
  main.innerHTML = html`<article class="pagina-carreira">
    <header class="cabeca-carreira placa">
      ${bonecoImg(j.time, j.posicao, j.username, 4)}
      <div>
        <p class="tabua-titulo">Carreira</p>
        <h1><a href="#/jogador/${j.id}">${nomeVisivel(j)}</a></h1>
        ${j.seloT1 ? html`<p class="linha-fundador">${seloT1()} <small>na Liga desde o começo</small></p>` : ''}
        ${j.apoiador ? html`<p class="linha-fundador">${seloApoiador(j.apoiador)} <small>${j.apoiador.ativo ? 'ajuda a bancar a Liga' : 'ajudou a bancar a Liga'}</small></p>` : ''}
        ${j.fundador ? html`<p class="linha-fundador">${seloFundador(j.fundador, true)} <small>desde a Temporada ${j.fundador.temporada}</small></p>` : ''}
        ${j.bracadeira?.length ? html`<p class="linha-fundador">${seloBracadeira(j.bracadeira.reduce((s, x) => s + x.jogos, 0))} <small>na carreira</small></p>` : ''}
        ${j.conquistas?.length ? html`<p class="selos-conquista" aria-label="Conquistas">${j.conquistas.map((x) => seloConquista(x.codigo))}</p>` : ''}
        <p>${NOME_DA_POSICAO[j.posicao]} do ${curto(j.time)} · OVR ${j.ovr} · ${j.temporadas} ${j.temporadas === 1 ? 'Temporada' : 'Temporadas'} · ${j.jogos} jogos, ${j.gols} gols</p>
        ${j.especializacao || j.treino
          ? html`<p class="legenda">${j.especializacao ? `Especialização: ${NOME_DA_ESPECIALIZACAO[j.especializacao]}` : ''}${j.especializacao && j.treino ? ' · ' : ''}${j.treino ? `Treino: ${NOME_DA_HABILIDADE[j.treino]}` : ''}</p>`
          : ''}
      </div>
    </header>
    ${j.treinos ? blocoDosTreinos(j.treinos) : ''}
    <ol class="lista-carreira">${temporadas.map((t) => cartaoDaTemporada(t, t.numero === atual, j.fundador, j.seloT1 === true, j.bracadeira?.find((x) => x.temporada === t.numero)?.jogos ?? 0))}</ol>
  </article>`.s;
};
