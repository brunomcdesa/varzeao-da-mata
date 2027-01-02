/** Jogos (calendário), Tabela, Times e a página de cada Time. */
import { blocoDoUniforme, ligarVisaoDoUniforme } from '../montador.js';
import { temVagaFlexivel, type TimePublico, FALA_DO_TIME, GRUPOS, IDENTIDADE, NOME_DO_GRUPO, OVR_JOGADOR_DA_BASE, TIMES, escalacaoProvavel, escalacaoProvavelT4, forcaDaEscalacao, forcaDoElenco, ehFormacao, ehFormacaoT4, foraDoMataMata, limiteDoProximoJogo, type EstreiaDoNovato, type ForaDoNovato, nomeDaRodada, temRegrasT2, temRegrasT3, FORMACAO_PADRAO, type Formacao, type FormacaoT4, type ItensEquipados, type JogadorPublico, type LigaPublica, type PartidaNoCalendario, type Serie, type TimeId, temMontador, onzeEmCampo, temPontosCorridos } from '@liga/shared';
import { avisoForaDoMundial, seloForaDoMundial } from '../foraDoMundial.js';
import { avisoDaPreTemporada, diaLongo, jogadores, liga, tecnicos, preTemporada, rodadaAtual, serieDaPartida, serieDoTime, seriesDaLiga, tabelaDaSerie, temSeries, timesAtivos, gruposAtivos, formaDosTimes } from '../dados.js';
import { bonecoDoTecnicoImg, bonecoImg, campinho, curto, escudoImg, forcaHtml, formaHtml, html, nota, NOME_DA_POSICAO, pluralDaPosicao, posicoesDaTemporada, taca, tintaSobre, comCamisa, comFaixa, seloDosCartoes } from '../ui.js';
import { capitaniaDoVinculo, capitaniaGuardada, enviarEscolhaDoVinculo, jogadorVinculado } from '../meuPersonagem.js';
import { blocoDoPlano, definirOnzeNoSite, formacaoValendo, nomeNaTela, planoDaCapitania, valorDoFormulario, type Capitania } from '../planoDoTime.js';
import { chaveDaCopa, chaveamento } from './chave.js';
import { chaveDoMundialDaMata } from './mundial.js';
import { telaDaSupercopa } from './supercopa.js';
import { temTelaDaSupercopa } from '../supercopa.js';
import { abaDosJogos } from '../abaDosJogos.js';
import { linhaDePartida, tabelaDeClassificacao } from './comum.js';
import { blocoDoTitulo, emJogo } from './corridos.js';
import { corridosDaSerie, ehDePontosCorridos, nomeDoTurno, valeNoJogo } from '../corridos.js';
import type { Pagina } from './tipos.js';
import { abas } from '../abas.js';
import { ligarPainelDoTime } from '../ligarPainel.js';
import type { PainelDoTime } from '../painelDoTime.js';
import { temporadaDoApp } from '../instalacao.js';

import { titulosDoTime, type CompeticaoDoTime } from '../temporada.js';
/** Nome e cor da taça de cada Título do Time. */
const TACA_DO_TITULO: Record<CompeticaoDoTime, { nome: string; curto: string; classe: string }> = {
  MUNDIAL: { nome: 'Campeão do Mundial da Mata', curto: 'Mundial', classe: 'trofeu trofeu-mundial' },
  LIGA: { nome: 'Campeão', curto: 'Liga', classe: 'trofeu' },
  SERIE_B: { nome: 'Campeão da Série B', curto: 'Série B', classe: 'trofeu trofeu-serie-b' },
  COPA: { nome: 'Campeão da Copa', curto: 'Copa', classe: 'trofeu trofeu-copa' },
  SUPERCOPA: { nome: 'Campeão da Supercopa', curto: 'Supercopa', classe: 'trofeu trofeu-supercopa' },
};

/** As taças do Time, uma por Título (cartaz na página dos Times). */
function tacasDoTime(l: LigaPublica, t: TimeId, tamanho: number): ReturnType<typeof html>[] {
  return titulosDoTime(l.temporadas, t).flatMap((x) => x.temporadas.map(() => taca(tamanho, TACA_DO_TITULO[x.competicao].classe)));
}

/** Topo da página do Time: um selo por competição ganha, todos na mesma faixa. */
export function titulosNoTopo(l: LigaPublica, t: TimeId): ReturnType<typeof html> {
  const ganhos = titulosDoTime(l.temporadas, t);
  if (!ganhos.length) return html``;
  return html`<ul class="titulos-time">${ganhos.map(
    (x) => html`<li>${x.temporadas.map(() => taca(18, TACA_DO_TITULO[x.competicao].classe))}<span>${TACA_DO_TITULO[x.competicao].curto} ${x.temporadas.map((n) => `T${n}`).join(', ')}</span></li>`,
  )}</ul>`;
}

/** Lista de Partidas de uma Rodada, separada por Série quando há Série B (ADR-0017). */
function partidasPorSerie(l: LigaPublica, jogos: PartidaNoCalendario[], linha: (p: PartidaNoCalendario) => ReturnType<typeof html>): ReturnType<typeof html> {
  if (!temSeries(l)) return html`<ul class="lista-partidas">${jogos.map(linha)}</ul>`;
  return html`${seriesDaLiga(l).map((s) => {
    const da = jogos.filter((p) => serieDaPartida(p) === s);
    return da.length ? html`<h3 class="subsecao-serie"><span class="selo-serie serie-${s.toLowerCase()}">Série ${s}</span></h3><ul class="lista-partidas">${da.map(linha)}</ul>` : '';
  })}`;
}

/** Conquistas do Time em todas as Temporadas, no mesmo formato da sala do Jogador. */
export function salaDoTime(l: LigaPublica, t: TimeId): ReturnType<typeof html> {
  const itens: { tipo: string; nome: string; icone: 'taca' | 'estrela'; classe?: string; quando: ReturnType<typeof html>[] }[] = [];
  const vices = l.temporadas.filter((x) => x.vice === t).sort((a, b) => b.numero - a.numero);
  const lideres = l.temporadas.filter((x) => x.campeao && !temPontosCorridos(x.numero) && x.tabela[0]?.time === t).sort((a, b) => b.numero - a.numero);
  const craques = l.temporadas.filter((x) => x.craque?.time === t).sort((a, b) => b.numero - a.numero);
  const final = (x: (typeof l.temporadas)[number]) => (x.final ? html`<a href="#/partida/${x.final.partidaId}">Temporada ${x.numero}</a>` : html`<span>Temporada ${x.numero}</span>`);
  for (const x of titulosDoTime(l.temporadas, t)) {
    const { nome, classe } = TACA_DO_TITULO[x.competicao];
    const quando = [...x.temporadas].reverse().map((n) => {
      const temporada = l.temporadas.find((y) => y.numero === n)!;
      const partida = { MUNDIAL: temporada.mundial?.final, LIGA: temporada.final, SERIE_B: temporada.serieB?.final, COPA: temporada.copa?.final, SUPERCOPA: temporada.supercopa }[x.competicao];
      return partida ? html`<a href="#/partida/${partida.partidaId}">Temporada ${n}</a>` : html`<span>Temporada ${n}</span>`;
    });
    itens.push({ tipo: 'campeao', nome, icone: 'taca', classe, quando });
  }
  if (vices.length) itens.push({ tipo: 'vice', nome: 'Vice-campeão', icone: 'estrela', quando: vices.map(final) });
  if (lideres.length) itens.push({ tipo: 'lider', nome: 'Melhor da Fase de Liga', icone: 'estrela', quando: lideres.map((x) => html`<span>Temporada ${x.numero}</span>`) });
  if (craques.length) {
    itens.push({ tipo: 'craque_temporada', nome: 'Craque da Temporada no elenco', icone: 'estrela', quando: craques.map((x) => html`<a href="#/jogador/${x.craque!.jogadorId}">${x.craque!.apelido || `@${x.craque!.username}`}, T${x.numero}</a>`) });
  }
  if (!itens.length) return html``;
  const contagem = (i: (typeof itens)[number]) => i.quando.length;
  return html`<section class="sala sala-do-time" aria-labelledby="titulo-sala-time">
    <h2 id="titulo-sala-time" class="secao">Sala de troféus</h2>
    <ul class="sala-lista">${itens.map(
      (i) => html`<li class="sala-item sala-${i.tipo}">
        <span class="sala-icone">${i.icone === 'taca' ? taca(30, i.classe) : html`<span class="estrela" aria-hidden="true"></span>`}</span>
        <span class="sala-nome">${i.nome}<b>${contagem(i)}</b></span>
        <span class="sala-quando">${i.quando}</span>
      </li>`,
    )}</ul>
  </section>`;
}

export const paginaJogos: Pagina = async (main, params) => {
  const l = await liga();
  // O Mata-mata aparece só no chaveamento; a lista é da Fase de Liga.
  const rodadas = [...new Set(l.calendario.filter((p) => p.fase === 'LIGA' && !p.copa).map((p) => p.rodada))];
  const daVez = rodadaAtual(l);
  const aba = abaDosJogos(l, params[0]);
  const amistosos = l.calendario.filter((p) => p.amistoso);
  const competicao = aba
    ? html`<nav class="sub-abas sub-abas-jogos" aria-label="Competição">
        <a href="#/jogos/liga" ${aba === 'LIGA' ? html`aria-current="page"` : ''}>Liga</a>
        ${l.calendario.some((p) => p.copa) ? html`<a href="#/jogos/copa" ${aba === 'COPA' ? html`aria-current="page"` : ''}>Copa</a>` : ''}
        ${temTelaDaSupercopa(l) ? html`<a href="#/jogos/supercopa" ${aba === 'SUPERCOPA' ? html`aria-current="page"` : ''}>Supercopa</a>` : ''}
        ${l.mundial ? html`<a href="#/jogos/mundial" ${aba === 'MUNDIAL' ? html`aria-current="page"` : ''}>Mundial</a>` : ''}
        ${amistosos.length ? html`<a href="#/jogos/amistosos" ${aba === 'AMISTOSOS' ? html`aria-current="page"` : ''}>Amistosos</a>` : ''}
      </nav>`
    : '';
  if (aba === 'AMISTOSOS') {
    // Amistosos (ADR-0129): por dia, do mais recente para o mais antigo.
    const dias = [...new Set(amistosos.map((p) => p.apito.slice(0, 10)))].sort().reverse();
    main.innerHTML = html`<h1 class="titulo-pagina">Jogos da Temporada ${l.temporada?.numero ?? ''}</h1>
      ${competicao}
      <p class="legenda">Nos dias da Copa${ehDePontosCorridos(l) ? '' : ' e do Mata-mata'}, quem está sem jogo oficial faz Amistoso: vale para a Habilidade e dá Moedas, mas não conta na Tabela.</p>
      ${dias.map((d) => {
        const doDia = amistosos.filter((p) => p.apito.slice(0, 10) === d);
        return html`<section class="rodada-bloco"><h2 class="secao">Amistosos <small>${diaLongo(doDia[0]!.apito)}</small></h2><ul class="lista-partidas">${doDia.map((p) => linhaDePartida(p))}</ul></section>`;
      })}`.s;
    return;
  }
  if (aba === 'SUPERCOPA') {
    main.innerHTML = html`<h1 class="titulo-pagina">Jogos da Temporada ${l.temporada?.numero ?? ''}</h1>
      ${competicao}
      ${telaDaSupercopa(l)}`.s;
    return;
  }
  if (aba === 'MUNDIAL') {
    main.innerHTML = html`<h1 class="titulo-pagina">Jogos da Temporada ${l.temporada?.numero ?? ''}</h1>
      ${competicao}
      ${chaveDoMundialDaMata(l)}`.s;
    return;
  }
  if (aba === 'COPA') {
    main.innerHTML = html`<h1 class="titulo-pagina">Jogos da Temporada ${l.temporada?.numero ?? ''}</h1>
      ${preTemporada(l) ? html`<p class="placa aviso-temporada">${avisoDaPreTemporada(l)}</p>` : ''}
      ${competicao}
      ${chaveDaCopa(l)}`.s;
    return;
  }
  main.innerHTML = html`<h1 class="titulo-pagina">Jogos da Temporada ${l.temporada?.numero ?? ''}</h1>
    ${preTemporada(l) ? html`<p class="placa aviso-temporada">${avisoDaPreTemporada(l)}</p>` : ''}
    ${competicao}
    ${l.palpites
      ? html`<section class="placa ranking-palpites" aria-labelledby="titulo-palpiteiros">
          <h2 id="titulo-palpiteiros" class="secao">Palpiteiros da Temporada <small>pontos dos Palpites</small></h2>
          ${l.palpites.length
            ? html`<ol>${l.palpites.slice(0, 10).map((x) => html`<li><a href="#/jogador/${x.jogadorId}">${x.apelido || `@${x.username}`}</a><span>${x.acertos} ${x.acertos === 1 ? 'acerto' : 'acertos'}</span><strong>${x.pontos}</strong></li>`)}</ol>`
            : html`<p class="legenda">Ninguém pontuou ainda. Abra um jogo que não começou e dê o seu Palpite: resultado certo vale 2 pontos; placar exato, 5.</p>`}
        </section>`
      : ''}
    ${rodadas.length
      ? html`<div class="grade-rodadas">${abas(
          'jogos',
          [
            // Pontos corridos (ADR-0187): não há chave.
            ...(ehDePontosCorridos(l) ? [] : [{ id: 'chave', rotulo: 'Mata-mata', conteudo: html`${seriesDaLiga(l).map((serie) => chaveamento(l, { serie }))}` }]),
            ...rodadas.map((n) => {
              const jogos = l.calendario.filter((p) => p.rodada === n);
              return {
                id: `r${n}`,
                rotulo: `Rodada ${n}`,
                conteudo: html`<section class="rodada-bloco ${n === daVez ? 'atual' : ''}" id="rodada-${n}" aria-labelledby="t-rodada-${n}">
                  <h2 id="t-rodada-${n}" class="secao">${nomeDaRodada(jogos[0]!.fase, n)} <small>${l.pontosCorridos ? `${n === l.pontosCorridos.rodadas ? 'última' : nomeDoTurno(n, l.pontosCorridos.rodadas)} · ` : ''}${diaLongo(jogos[0]!.apito)}</small></h2>
                  ${partidasPorSerie(l, jogos, (p) => linhaDePartida(p, { vale: valeNoJogo(l, p) }))}
                </section>`,
              };
            }),
          ],
          // Depois da Fase de Liga, o Mata-mata é o que importa; antes, a Rodada da vez.
          rodadas.includes(daVez ?? -1) ? `r${daVez}` : l.calendario.some((p) => p.fase === 'MATA_MATA' && !p.copa && !p.amistoso) ? 'chave' : `r${rodadas[0]}`,
        )}</div>`
      : html`<p class="placa vazio">A Temporada ainda não tem jogos marcados.</p>`}`.s;
  // No computador, a página desce até a Rodada da vez (no celular, ela é a subaba aberta).
  if (matchMedia('(min-width: 720px)').matches) main.querySelector('.rodada-bloco.atual')?.scrollIntoView({ block: 'start' });
};

/** O que a tabela de uma Série marca: nos pontos corridos (ADR-0187), campeão, acesso e queda. */
export const zonas = (l: LigaPublica, s: Serie) => {
  const corridos = corridosDaSerie(l, s);
  return { serie: s, ...(corridos ? { corridos, sobem: l.pontosCorridos!.sobem, caem: l.caem ?? 0 } : {}) };
};
/** "faltam 4 Rodadas", "última Rodada" ao lado da Série, nos pontos corridos. */
function andamentoDaSerie(l: LigaPublica, s: Serie): ReturnType<typeof html> {
  const c = corridosDaSerie(l, s);
  return c ? html` <small>${c.acabou ? 'encerrada' : c.faltam === 1 ? 'última Rodada' : `faltam ${c.faltam} Rodadas`}</small>` : html``;
}

export const paginaTabela: Pagina = async (main) => {
  const l = await liga();
  const corridos = ehDePontosCorridos(l);
  main.innerHTML = temSeries(l)
    ? html`<h1 class="titulo-pagina">${corridos ? `Tabela da Temporada ${l.temporada?.numero ?? ''}` : 'Tabela da Fase de Liga'}</h1>
        ${abas('tabela', seriesDaLiga(l).map((s) => ({
          id: s.toLowerCase(),
          rotulo: `Série ${s}`,
          conteudo: html`<section aria-labelledby="titulo-tabela-${s.toLowerCase()}">
            <h2 id="titulo-tabela-${s.toLowerCase()}" class="secao"><span class="selo-serie serie-${s.toLowerCase()}">Série ${s}</span>${andamentoDaSerie(l, s)}</h2>
            ${blocoDoTitulo(l, s)}${emJogo(l, s)}
            <div class="quadro-negro tabela-grande">${tabelaDeClassificacao(tabelaDaSerie(l, s), { ...zonas(l, s), forma: formaDosTimes(l) })}</div>
          </section>`,
        })))}
        <p class="legenda"><a href="#/jogos/liga">${corridos ? 'Ver os jogos de todas as Rodadas' : 'Ver o chaveamento do Mata-mata em Jogos'}</a></p>`.s
    : l.grupos?.length
      ? html`<h1 class="titulo-pagina">${preTemporada(l) ? `Tabela da Temporada ${l.temporada?.numero}` : 'Tabela da Fase de Liga'}</h1>
        ${preTemporada(l) ? html`<p class="placa aviso-temporada">${avisoDaPreTemporada(l)}</p>` : ''}
        ${abas('tabela', l.grupos.map((g) => ({
          id: g.grupo.toLowerCase(),
          rotulo: g.nome,
          // Cada Grupo é uma subaba no celular: cada um leva a sua legenda.
          conteudo: html`<section aria-labelledby="titulo-grupo-${g.grupo.toLowerCase()}">
            <h2 id="titulo-grupo-${g.grupo.toLowerCase()}" class="secao">${g.nome}</h2>
            <div class="quadro-negro tabela-grande">${tabelaDeClassificacao(g.tabela, { ...(preTemporada(l) ? {} : { forma: formaDosTimes(l) }), classificam: 2, porGrupo: true, caem: l.caem ?? 0 })}</div>
          </section>`,
        })))}
        ${preTemporada(l) ? '' : html`<p class="legenda"><a href="#/jogos/liga">Ver o chaveamento do Mata-mata em Jogos</a></p>`}`.s
    : html`<h1 class="titulo-pagina">Tabela da Fase de Liga</h1>
    <div class="quadro-negro tabela-grande">${tabelaDeClassificacao(l.tabela, { forma: formaDosTimes(l), ...(l.caem ? { caem: l.caem } : {}) })}</div>
    <p class="legenda"><a href="#/jogos/liga">Ver o chaveamento do Mata-mata em Jogos</a></p>`.s;
};

export const paginaTimes: Pagina = async (main) => {
  const [l, js] = await Promise.all([liga(), jogadores()]);
  const ativos = timesAtivos(l);
  const grade = (times: readonly TimeId[]) => html`<ul class="grade-times">${times.map((t) => {
      const elenco = js.filter((j) => j.time === t);
      const pos = tabelaDaSerie(l, serieDoTime(l, t)).findIndex((x) => x.time === t) + 1;
      const id = IDENTIDADE[t];
      return html`<li><a class="cartaz-time" href="#/time/${t}" style="--cor:${id.primaria};--cor2:${id.secundaria};--sobre:${tintaSobre(id.primaria)}">
        ${escudoImg(t, 3)}
        <span class="nome">${id.nome}</span>
        <span class="bordao">“${FALA_DO_TIME[t].bordao}”</span>
        ${tacasDoTime(l, t, 16).length ? html`<span class="tacas">${tacasDoTime(l, t, 16)}</span>` : ''}
        ${forcaHtml(forcaDoElenco(elenco), 'OVR geral do Time')}
        <span class="numeros"><span>${pos ? `${pos}º` : 'estreante'}</span><span>${elenco.length} ${elenco.length === 1 ? 'jogador' : 'jogadores'}</span></span>
      </a></li>`;
    })}</ul>`;
  // Na T2, um bloco por Grupo (ADR-0068), na ordem da Abertura.
  const grupos = gruposAtivos(l);
  main.innerHTML = html`<h1 class="titulo-pagina">Os ${ativos.length} Times</h1>
    ${temSeries(l)
      ? seriesDaLiga(l).map((s: Serie) => html`<h2 class="secao"><span class="selo-serie serie-${s.toLowerCase()}">Série ${s}</span></h2>${grade(l.series![s])}`)
      : grupos
        ? GRUPOS.map((g) => html`<h2 class="secao">${NOME_DO_GRUPO[g]}</h2>${grade(grupos[g])}`)
        : grade(ativos)}`.s;
};

function linhaDoElenco(j: JogadorPublico, inscritosAte: string | null = null, proxima = 'próxima Temporada', estreia: EstreiaDoNovato = 'TEMPORADA', fora?: ForaDoNovato): ReturnType<typeof html> {
  return html`<li><a href="#/jogador/${j.id}" class="elenco-linha">
    ${bonecoImg(j.time, j.posicao, j.username, 2)}
    <span class="quem">${comFaixa(comCamisa(j.apelido || `@${j.username}`, j.numero), j.capitao)}${!foraDoMataMata(j, inscritosAte) ? '' : fora ? seloForaDoMundial(fora) : html` <span class="selo-estreia" title="${estreia === 'LIGA' ? 'Chegou com a Copa em andamento: não joga a Copa' : 'Chegou depois da Fase de Liga: não joga o Mata-mata'}">estreia na ${estreia === 'LIGA' ? 'Fase de Liga' : proxima}</span>`}${seloDosCartoes(j.cartoes)}</span>
    <span class="dado" title="Jogos">${j.jogos} j</span>
    <span class="dado" title="Gols">${j.gols} g</span>
    <span class="dado" title="Nota média">${nota(j.notaMedia)}</span>
    <span class="ovr">${j.ovr}</span>
  </a></li>`;
}

/**
 * O Técnico no Elenco (ADR-0122): posição TEC, boneco de agasalho e link para a página dele. Não
 * entra na contagem do Elenco nem na escalação provável.
 */
/** Time sem Técnico: quem decide os Pedidos, Convites e Trocas casadas (ADR-0152); da T4, joga no padrão (ADR-0158). */
export function quemDecideNoTime(d: TimePublico['decide']): ReturnType<typeof html> | '' {
  if (!d) return '';
  if (d.tipo === 'PADRAO') return html`<p class="tecnico-do-time sem-decisor"><span class="cargo">Sem Técnico</span> O Time joga no padrão: um Técnico decide Postura, Formação e Pedidos</p>`;
  if (d.tipo === 'CAPITAO')
    return html`<p class="tecnico-do-time"><span class="cargo">Sem Técnico</span> Quem decide é o Capitão, ${d.apelido ?? `@${d.username}`}</p>`;
  return html`<p class="tecnico-do-time sem-decisor"><span class="cargo">Sem Técnico</span> Nem Capitão com Vínculo: ninguém responde pelo Time</p>`;
}

function linhaDoTecnico(t: TimeId, tecnico: { id: string; username: string; apelido: string | null }, itens: ItensEquipados | null | undefined): ReturnType<typeof html> {
  return html`<li><a href="#/jogador/${tecnico.id}" class="elenco-linha linha-tecnico">
    ${bonecoDoTecnicoImg(t, tecnico.username, itens, 2)}
    <span class="quem">${tecnico.apelido || `@${tecnico.username}`}</span>
    <span class="dado">Técnico</span>
    <span class="ovr pos-tec" title="Técnico">TEC</span>
  </a></li>`;
}

/** Ícone do Instagram em traço, na cor do texto. */
function iconeInstagram(): ReturnType<typeof html> {
  return html`<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>`;
}

export const paginaTime: Pagina = async (main, [idTexto]) => {
  const t = (idTexto ?? '').toUpperCase() as TimeId;
  if (!TIMES.includes(t)) {
    main.innerHTML = html`<p class="placa vazio">Esse Time não existe. <a href="#/times">Ver os Times</a>.</p>`.s;
    return;
  }
  const [l, js, tecs] = await Promise.all([liga(), jogadores(), tecnicos()]);
  const id = IDENTIDADE[t];
  // Perfil do Time (ADR-0100): o Instagram que os Jogadores criaram e a Liga reconheceu.
  const perfil = l.times.find((x) => x.id === t)?.instagram ?? null;
  // Técnico do Time (ADR-0111).
  const tecnicoDoTime = l.times.find((x) => x.id === t)?.tecnico ?? null;
  const elenco = js.filter((j) => j.time === t).sort((a, b) => b.ovr - a.ovr || a.username.localeCompare(b.username));
  const serie = serieDoTime(l, t);
  const tabela = tabelaDaSerie(l, serie);
  const linha = tabela.find((x) => x.time === t);
  const pos = tabela.findIndex((x) => x.time === t) + 1;
  const estreante = !timesAtivos(l).includes(t);
  const jogos = l.calendario.filter((p) => p.mandante === t || p.visitante === t);
  // Mata-mata (ADR-0057): quem se inscreveu depois do último jogo do Time na Fase de Liga estreia na próxima Temporada.
  // Copa (ADR-0088): quem chegou com ela em andamento estreia na Fase de Liga.
  const limite = limiteDoProximoJogo(l.calendario, t, l.travaDaSupercopa);
  const inscritosAte = limite?.ate ?? null;
  const naCopa = limite?.estreia === 'LIGA';
  const onze = onzeEmCampo(temporadaDoApp(l) ?? 0);
  definirOnzeNoSite(onze, temporadaDoApp(l) ?? 0);
  const novatos = elenco.filter((j) => foraDoMataMata(j, inscritosAte));
  // Com o Plano do Capitão (ADR-0086), a escalação provável sai na Formação escolhida.
  const provavel = (formacao: Formacao | FormacaoT4 | null, fixados: readonly string[] = []) => {
    // Sem Formação escolhida, a T2 em diante escala no 2-2-2 com fora de posição, como a Escalação (ADR-0044).
    const lugares = onze
      ? escalacaoProvavelT4(elenco, inscritosAte, ehFormacaoT4(formacao) ? formacao : (formacaoValendo(null) as FormacaoT4), fixados, temVagaFlexivel(temporadaDoApp(l) ?? 0))
      : escalacaoProvavel(elenco, inscritosAte, (ehFormacao(formacao) ? formacao : null) ?? (temRegrasT2(temporadaDoApp(l) ?? 0) ? FORMACAO_PADRAO : null), fixados);
    return html`<h2 class="secao">Escalação provável <small>${limite?.fora ? `próximo jogo · ${limite.fora === 'SUPERCOPA' ? 'Supercopa' : 'Mundial'}` : naCopa ? 'próximo jogo · Copa' : inscritosAte ? 'próximo jogo · Mata-mata' : 'próximo jogo'}${formacao ? ` · ${nomeNaTela(formacao)}` : ''}</small></h2>
      ${forcaHtml(forcaDaEscalacao(lugares), 'OVR da escalação provável')}
      ${campinho(
        lugares.map((x) => ({
          posicao: x.posicao,
          time: t,
          username: x.jogador?.username ?? null,
          apelido: x.jogador?.apelido ?? null,
          ovr: x.ovr ?? OVR_JOGADOR_DA_BASE,
          ...(x.jogador ? { href: `#/jogador/${x.jogador.id}` } : {}),
        })),
        undefined,
        [formacaoValendo(formacao)],
      )}`;
  };
  // Do Time (ADR-0216): a provável vem da Liga, pela mesma conta da Escalação, já com a Presença.
  const provavelDaLiga = (formacao: string | null, pl: NonNullable<PainelDoTime['plano']>) =>
    html`<h2 class="secao">Escalação provável <small>se o Corte fosse agora${formacao ? ` · ${nomeNaTela(formacao as Formacao | FormacaoT4)}` : ''}</small></h2>
      ${forcaHtml(forcaDaEscalacao(pl.provavel!.titulares), 'OVR da escalação provável')}
      ${campinho(
        pl.provavel!.titulares.map((x) => {
          const j = elenco.find((e) => e.id === x.jogadorId);
          return {
            posicao: x.posicao,
            time: t,
            username: j?.username ?? null,
            apelido: j?.apelido ?? null,
            ovr: x.ovr,
            ...(j ? { href: `#/jogador/${j.id}`, confirmou: pl.confirmados?.includes(j.id) ?? false } : {}),
          };
        }),
        undefined,
        [formacaoValendo(formacao)],
      )}
      <p class="legenda"><span class="nc-visto" aria-hidden="true">✓</span> confirmou Presença. Muda a cada confirmação, até o Corte.</p>`;
  main.innerHTML = html`<article class="pagina-time" style="--cor:${id.primaria};--cor2:${id.secundaria};--sobre:${tintaSobre(id.primaria)}">
    <header class="faixa-time">
      ${escudoImg(t, 5, '', { reservar: true })}
      <div>
        <h1>${id.nome}</h1>
        <p class="bordao">“${FALA_DO_TIME[t].bordao}”</p>
        ${tecnicoDoTime ? html`<p class="tecnico-do-time"><span class="cargo">Técnico</span> ${tecnicoDoTime.apelido ?? `@${tecnicoDoTime.username}`}</p>` : quemDecideNoTime(l.times.find((x) => x.id === t)?.decide)}
        ${perfil ? html`<p class="perfil-do-time"><a href="https://www.instagram.com/${perfil}/" target="_blank" rel="noopener">${iconeInstagram()}<span>@${perfil.split(/(?<=[._])/).map((parte, i) => (i ? html`<wbr>${parte}` : parte))}</span></a><small>Perfil oficial do Time</small></p>` : ''}
        ${titulosNoTopo(l, t)}
        ${linha ? html`<p class="campanha">${temSeries(l) ? `Série ${serie} · ` : ''}${pos}º lugar · ${linha.pontos} pontos · ${linha.vitorias}V ${linha.empates}E ${linha.derrotas}D · saldo ${linha.saldo > 0 ? '+' : ''}${linha.saldo}</p>` : ''}
        ${(formaDosTimes(l).get(t) ?? []).length ? html`<p class="forma-time">Últimos jogos ${formaHtml(formaDosTimes(l).get(t)!)}</p>` : ''}
        ${forcaHtml(forcaDoElenco(elenco), 'OVR geral do Time')}
        <p class="legenda-forca">OVR geral: média de todo o Elenco.</p>
        ${estreante ? html`<p class="campanha">Estreia na próxima Temporada, na Série B. Quem comentar ENTRO ${curto(t).toUpperCase()} já entra quando ela começar.</p>` : ''}
      </div>
    </header>
    <div class="time-colunas">${abas(
      'time',
      [
        {
          id: 'escalacao',
          rotulo: 'Escalação',
          conteudo: estreante
            ? ''
            : html`<div data-plano hidden></div><section aria-label="Escalação provável"><div data-provavel>${provavel(null)}</div>
              ${novatos.length
                ? limite?.fora
                  ? avisoForaDoMundial(novatos, limite.fora)
                  : naCopa
                  ? html`<p class="legenda aviso-mata-mata">${novatos.length === 1 ? 'Quem chegou' : `Os ${novatos.length} que chegaram`} com a Copa em andamento não ${novatos.length === 1 ? 'joga' : 'jogam'} a Copa: ${novatos.length === 1 ? 'estreia' : 'estreiam'} na Fase de Liga.</p>`
                  : html`<p class="legenda aviso-mata-mata">${novatos.length === 1 ? 'Quem chegou' : `Os ${novatos.length} que chegaram`} depois do último jogo da Fase de Liga não ${novatos.length === 1 ? 'joga' : 'jogam'} o Mata-mata: ${novatos.length === 1 ? 'estreia' : 'estreiam'} na próxima Temporada.</p>`
                : ''}</section>`,
        },
        {
          id: 'elenco',
          rotulo: `Elenco (${elenco.length})`,
          conteudo: html`<section aria-labelledby="titulo-elenco">
        <h2 id="titulo-elenco" class="secao">Elenco <small>${elenco.length} inscritos${tecnicoDoTime ? ' + Técnico' : ''} · ordenado por OVR</small></h2>
        ${tecnicoDoTime
          ? html`<div class="grupo-posicao"><h3>Técnico</h3><ul class="elenco">${linhaDoTecnico(t, tecnicoDoTime, tecs.find((x) => x.id === tecnicoDoTime.id)?.itens)}</ul></div>`
          : ''}
        ${elenco.length
          ? posicoesDaTemporada(onzeEmCampo(temporadaDoApp(l) ?? 0)).map((pos) => {
              const da = elenco.filter((j) => j.posicao === pos);
              return html`<div class="grupo-posicao"><h3>${pluralDaPosicao(pos)} <small>${da.length}</small></h3>
                ${da.length ? html`<ul class="elenco">${da.map((j) => linhaDoElenco(j, inscritosAte, l.temporada ? `T${l.temporada.numero + 1}` : undefined, limite?.estreia, limite?.fora))}</ul>` : html`<p class="vazio-pequeno">Ninguém ainda: a Base completa a vaga.</p>`}</div>`;
            })
          : html`<p class="placa vazio">Ninguém inscrito ainda. Comente <span class="comando pequeno">ENTRO ${curto(t).toUpperCase()} ATACANTE</span> para ser o primeiro.</p>`}
      </section>`,
        },
        {
          id: 'jogos',
          rotulo: 'Jogos',
          conteudo: html`<section aria-labelledby="titulo-jogos-time">
        <h2 id="titulo-jogos-time" class="secao">Jogos</h2>
        <ul class="lista-partidas">${jogos.map((p) => linhaDePartida(p, { comDia: true }))}</ul>
      </section>`,
        },
        // Uniforme montado (ADR-0153), a partir da T4: todos veem; quem decide monta (ligarPainelDoTime).
        ...(temMontador(temporadaDoApp(l) ?? 0) && !estreante
          ? [{ id: 'uniforme', rotulo: 'Uniforme', conteudo: html`<div data-uniforme>${blocoDoUniforme(t, l.times.find((x) => x.id === t)?.uniforme)}</div>` }]
          : []),
        { id: 'trofeus', rotulo: 'Troféus', conteudo: salaDoTime(l, t) },
      ],
      estreante ? 'elenco' : 'escalacao',
    )}</div>
  </article>`.s;

  const lugarDoUniforme = main.querySelector<HTMLElement>('[data-uniforme]');
  if (lugarDoUniforme) ligarVisaoDoUniforme(lugarDoUniforme, t, l.times.find((x) => x.id === t)?.uniforme);
  // T3 (ADR-0111): Plano do Time, Contratações e o "Jogar no Time" de quem é de outro Time.
  const vinculado = jogadorVinculado();
  if (!estreante && vinculado && temRegrasT3(temporadaDoApp(l) ?? 0)) {
    ligarPainelDoTime(main, {
      time: t,
      l,
      elenco,
      todos: js,
      // O Plano do Time (só para quem é dele): Formação e titulares fixados mudam a escalação provável.
      aoMudarPlano: (f, fixados, plano) => {
        const prov = main.querySelector<HTMLElement>('[data-provavel]');
        // Quem ainda não está nos dados públicos (acabou de se inscrever) apareceria como Base: espera a próxima publicação.
        if (prov && plano?.provavel && plano.provavel.titulares.every((x) => !x.jogadorId || elenco.some((e) => e.id === x.jogadorId))) {
          prov.innerHTML = provavelDaLiga(f, plano).s;
          return;
        }
        if (prov && (f || fixados.length)) prov.innerHTML = provavel(f as Formacao | FormacaoT4 | null, fixados).s;
      },
    });
    return;
  }
  // Plano do Capitão (ADR-0086): só para quem tem Vínculo com um Jogador deste Time.
  if (estreante || !vinculado || !elenco.some((j) => j.id === vinculado)) return;
  const pagina = main.querySelector('.pagina-time');
  // O último plano visto aparece na hora; a resposta da borda confere e só redesenha se mudou (ADR-0094).
  let mostrado: string | null = null;
  const mostrar = (r: { jogadorId: string; capitania: Capitania } | null) => {
    const lugar = main.querySelector<HTMLElement>('[data-plano]');
    if (!r || r.jogadorId !== vinculado || !lugar || !pagina?.isConnected) return;
    const chave = JSON.stringify(r.capitania);
    if (chave === mostrado) return;
    mostrado = chave;
    const aberto = lugar.querySelector<HTMLDetailsElement>('.escolhas-no-time')?.open ?? false;
    lugar.outerHTML = html`<div data-plano>${blocoDoPlano(r.capitania, r.jogadorId, new Date(), curto(t))}</div>`.s;
    const prov = main.querySelector<HTMLElement>('[data-provavel]');
    if (prov) prov.innerHTML = provavel(planoDaCapitania(r.capitania).formacao).s;
    // O Capitão também escolhe aqui (ADR-0091): Postura, Formação e Batedores.
    const novo = main.querySelector<HTMLElement>('[data-plano]');
    const dobra = novo?.querySelector<HTMLDetailsElement>('.escolhas-no-time');
    if (dobra) dobra.open = aberto;
    for (const form of novo?.querySelectorAll<HTMLFormElement>('form.escolha-t2') ?? []) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const estado = form.querySelector<HTMLElement>('.estado-escolha')!;
        estado.textContent = 'Enviando...';
        estado.className = 'estado-escolha';
        void enviarEscolhaDoVinculo(form.dataset.tipo as 'POSTURA' | 'FORMACAO' | 'BATEDORES', valorDoFormulario(form)).then((res) => {
          if (res.aplicada) {
            mostrado = null;
            mostrar(capitaniaGuardada());
            const depois = main.querySelector<HTMLElement>(`[data-plano] form[data-tipo="${form.dataset.tipo}"] .estado-escolha`);
            if (depois) {
              depois.textContent = res.mensagem;
              depois.className = 'estado-escolha sucesso';
            }
            return;
          }
          estado.textContent = res.mensagem;
          estado.className = `estado-escolha ${res.ok ? '' : 'erro'}`;
        });
      });
    }
  };
  mostrar(capitaniaGuardada());
  void capitaniaDoVinculo().then(mostrar);
};
