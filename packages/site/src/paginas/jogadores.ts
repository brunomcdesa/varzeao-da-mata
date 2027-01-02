/** Jogadores: busca e ranking, o Card de cada um e a comparação lado a lado. */
import { HABILIDADES_T4, temMoedas, DESTAQUE_DA_POSICAO, NOME_DA_HABILIDADE_T4, PESOS_OVR_T4, onzeEmCampo, type HabilidadeT4, type PosicaoT4, IDENTIDADE, ORDEM_DOS_TROFEUS, nomeVisivel, temporadaDoApp, NOME_DA_HABILIDADE, PESOS_OVR, TIMES, nomeDaEtapa, type HabilidadeId, type Habilidades, type Estatisticas, type TipoTrofeu, type Trofeu, type JogadorPublico, type TecnicoPublico, type Posicao, type TimeId, temRegrasT2, temRegrasT3, treinoJogavel, doTime, temBoneco } from '@liga/shared';
import { avisoDoJogadorForaDoMundial } from '../foraDoMundial.js';
import { jogadores, liga, semTime, tecnicos, timesAtivos, trocasFechadas } from '../dados.js';
import { bonecoDoTecnicoImg, bonecoImg, comCamisa, curto, escudoImg, esc, html, nota, NOME_DA_POSICAO, pluralDaPosicao, posicoesDaTemporada, taca, tintaSobre, type Html, faixaC, cartaozinho } from '../ui.js';
import { turnoDasTransferencias } from '../corridos.js';
import type { Pagina } from './tipos.js';
import { abas } from '../abas.js';
import { blocoDoDono, enviarEscolhaDoVinculo, jogadorVinculado, ligarMeuPersonagem } from '../meuPersonagem.js';
import { ligarMercado } from '../ligarPainel.js';
import { definirOnzeNoSite } from '../planoDoTime.js';
import { pontosDoOvr, variacaoDoOvr, type PontoDoOvr } from '../pontosDoOvr.js';

type Criterio = 'ovr' | 'gols' | 'assistencias' | 'notaMedia' | 'jogos' | 'desarmes' | 'defesas' | 'dribles' | 'bloqueios' | 'titulos' | 'craqueDaRodada' | 'craqueDaTemporada';
const CRITERIOS: Record<Criterio, string> = {
  ovr: 'OVR',
  gols: 'Gols',
  assistencias: 'Assistências',
  notaMedia: 'Nota média',
  jogos: 'Jogos',
  desarmes: 'Desarmes',
  defesas: 'Defesas',
  dribles: 'Dribles',
  bloqueios: 'Bloqueios',
  titulos: 'Títulos',
  craqueDaRodada: 'Craque da Rodada',
  craqueDaTemporada: 'Craque da Temporada',
};
type Periodo = 'temporada' | 'carreira';
const DA_TEMPORADA = new Set<Criterio>(['gols', 'assistencias', 'notaMedia', 'jogos', 'desarmes', 'defesas', 'dribles', 'bloqueios']);
/** Números de estatística seguem o período; OVR e conquistas são sempre da carreira. */
function valor(j: JogadorPublico, c: Criterio, p: Periodo): number | null {
  if (DA_TEMPORADA.has(c) && p === 'temporada') return j.nestaTemporada[c as keyof Estatisticas] as number | null;
  return j[c] as number | null;
}

/** Filtros guardados só nesta aba, para voltar do Card sem perder a busca. */
const filtros = { busca: '', time: '' as TimeId | 'SEM' | '', posicao: '' as Posicao | 'TEC' | '', criterio: 'ovr' as Criterio, periodo: 'temporada' as Periodo, marcados: [] as string[] };

export const paginaJogadores: Pagina = async (main) => {
  const [todos, l, tecs, sem] = await Promise.all([jogadores(), liga(), tecnicos(), semTime()]);
  main.innerHTML = html`<h1 class="titulo-pagina">Jogadores <small>${todos.length} inscritos${tecs.length ? ` · ${tecs.length} Técnico${tecs.length === 1 ? '' : 's'}` : ''}</small></h1>
    <form class="filtros" role="search">
      <label class="busca"><span class="sr">Buscar pelo @</span><input type="search" name="busca" placeholder="Buscar @" autocomplete="off" value="${filtros.busca}" /></label>
      <label><span>Time</span><select name="time"><option value="">Todos</option>${timesAtivos(l).map((t) => html`<option value="${t}" ${filtros.time === t ? 'selected' : ''}>${curto(t)}</option>`)}${sem.length ? html`<option value="SEM" ${filtros.time === 'SEM' ? 'selected' : ''}>Sem Time</option>` : ''}</select></label>
      <label><span>Posição</span><select name="posicao"><option value="">Todas</option>${posicoesDaTemporada(onzeEmCampo(temporadaDoApp(l) ?? 0)).map((p) => html`<option value="${p}" ${filtros.posicao === p ? 'selected' : ''}>${NOME_DA_POSICAO[p]}</option>`)}${tecs.length ? html`<option value="TEC" ${filtros.posicao === 'TEC' ? 'selected' : ''}>Técnico</option>` : ''}</select></label>
      <label><span>Período</span><select name="periodo"><option value="temporada" ${filtros.periodo === 'temporada' ? 'selected' : ''}>Esta Temporada</option><option value="carreira" ${filtros.periodo === 'carreira' ? 'selected' : ''}>Carreira</option></select></label>
      <label><span>Ordenar por</span><select name="criterio">${(Object.keys(CRITERIOS) as Criterio[]).map((c) => html`<option value="${c}" ${filtros.criterio === c ? 'selected' : ''}>${CRITERIOS[c]}</option>`)}</select></label>
    </form>
    <p class="legenda">Marque dois Jogadores para comparar.</p>
    <div class="ranking-caixa"><table class="ranking">
      <thead><tr><th scope="col"><span class="sr">Comparar</span></th><th scope="col" class="num">#</th><th scope="col">Jogador</th><th scope="col" title="OVR">OVR</th><th scope="col" title="Jogos">J</th><th scope="col" title="Gols">G</th><th scope="col" title="Assistências">A</th><th scope="col" title="Nota média">Nota</th><th scope="col" class="extra-col" data-extra></th></tr></thead>
      <tbody></tbody>
    </table></div>
    <p class="vazio-pequeno" hidden data-nada>Ninguém com esse filtro.</p>
    <div class="barra-comparar" hidden><span data-quem></span><a class="botao" data-ir href="#/">Comparar</a></div>`.s;

  const form = main.querySelector('form')!;
  const corpo = main.querySelector('tbody')!;
  const barra = main.querySelector<HTMLElement>('.barra-comparar')!;
  const nada = main.querySelector<HTMLElement>('[data-nada]')!;

  function desenhar(): void {
    const termo = filtros.busca.trim().replace(/^@/, '').toLowerCase();
    const c = filtros.criterio;
    const peloNome = (j: JogadorPublico) => !termo || j.username.toLowerCase().includes(termo) || (j.apelido ?? '').toLowerCase().includes(termo);
    const passa = (j: JogadorPublico) => peloNome(j) && (!filtros.time || j.time === filtros.time);
    // Sem Time (ADR-0140): depois de quem joga, antes dos Técnicos; só no filtro "Sem Time" ou em Todos.
    const semTimeNaLista = (!filtros.time || filtros.time === 'SEM') && filtros.posicao !== 'TEC'
      ? sem.filter((j) => peloNome(j) && (!filtros.posicao || j.posicao === filtros.posicao)).sort((a, b) => b.ovr - a.ovr || a.username.localeCompare(b.username))
      : [];
    const lista = todos
      .filter((j) => passa(j) && (!filtros.posicao || j.posicao === filtros.posicao))
      .sort((a, b) => (valor(b, c, filtros.periodo) ?? -1) - (valor(a, c, filtros.periodo) ?? -1) || b.ovr - a.ovr || a.username.localeCompare(b.username));
    const e = (j: JogadorPublico) => (filtros.periodo === 'temporada' ? j.nestaTemporada : j);
    // Técnicos (ADR-0122): no fim de qualquer ordem, sem OVR nem números (não jogam).
    const tecnicosNaLista = !filtros.posicao || filtros.posicao === 'TEC' ? tecs.filter(passa).sort((a, b) => a.username.localeCompare(b.username)) : [];
    nada.hidden = lista.length + semTimeNaLista.length + tecnicosNaLista.length > 0;
    const extra = main.querySelector<HTMLElement>('[data-extra]')!;
    extra.textContent = ['ovr', 'jogos', 'gols', 'assistencias', 'notaMedia'].includes(c) ? '' : CRITERIOS[c];
    corpo.innerHTML = lista
      .slice(0, 300)
      .map(
        (j, i) => html`<tr>
          <td><input type="checkbox" data-id="${j.id}" aria-label="Comparar @${j.username}" ${filtros.marcados.includes(j.id) ? 'checked' : ''} /></td>
          <td class="num">${i + 1}</td>
          <th scope="row"><a class="jogador-celula" href="#/jogador/${j.id}">${bonecoImg(j.time, j.posicao, j.username, 2)}<span><span class="arroba">${comCamisa(nomeVisivel(j), j.numero)}</span>${j.apelido ? html`<small class="sub-arroba">@${j.username}</small>` : ''}<small>${escudoImg(j.time, 0.75)} ${curto(j.time)} · ${j.posicao}</small></span></a></th>
          <td class="ovr ${c === 'ovr' ? 'ordem' : ''}">${j.ovr}</td>
          <td class="${c === 'jogos' ? 'ordem' : ''}">${e(j).jogos}</td>
          <td class="${c === 'gols' ? 'ordem' : ''}">${e(j).gols}</td>
          <td class="${c === 'assistencias' ? 'ordem' : ''}">${e(j).assistencias}</td>
          <td class="${c === 'notaMedia' ? 'ordem' : ''}">${nota(e(j).notaMedia)}</td>
          ${!['ovr', 'jogos', 'gols', 'assistencias', 'notaMedia'].includes(c) ? html`<td class="ordem extra-col">${valor(j, c, filtros.periodo) ?? '–'}</td>` : html`<td class="extra-col"></td>`}
        </tr>`.s,
      )
      .join('') +
      semTimeNaLista
        .map(
          (j) => html`<tr class="linha-sem-time">
          <td></td>
          <td class="num">–</td>
          <th scope="row"><a class="jogador-celula" href="#/jogador/${j.id}">${bonecoImg(j.time, j.posicao, j.username, 2)}<span><span class="arroba">${nomeVisivel(j)}</span>${j.apelido ? html`<small class="sub-arroba">@${j.username}</small>` : ''}<small>Sem Time · ${j.posicao}</small></span></a></th>
          <td class="ovr">${j.ovr}</td>
          <td>${e(j).jogos}</td><td>${e(j).gols}</td><td>${e(j).assistencias}</td><td>${nota(e(j).notaMedia)}</td><td class="extra-col"></td>
        </tr>`.s,
        )
        .join('') +
      tecnicosNaLista
        .map(
          (t) => html`<tr class="linha-tecnico">
          <td></td>
          <td class="num">–</td>
          <th scope="row"><a class="jogador-celula" href="#/jogador/${t.id}">${bonecoDoTecnicoImg(t.time, t.username, t.itens, 2)}<span><span class="arroba">${nomeVisivel(t)}</span>${t.apelido ? html`<small class="sub-arroba">@${t.username}</small>` : ''}<small>${escudoImg(t.time, 0.75)} ${curto(t.time)} · TEC</small></span></a></th>
          <td class="ovr">–</td><td>–</td><td>–</td><td>–</td><td>–</td><td class="extra-col"></td>
        </tr>`.s,
        )
        .join('');
    atualizarBarra();
  }
  function atualizarBarra(): void {
    const m = filtros.marcados.map((id) => todos.find((j) => j.id === id)).filter(Boolean) as JogadorPublico[];
    barra.hidden = m.length === 0;
    barra.querySelector('[data-quem]')!.textContent = m.length === 1 ? `@${m[0]!.username}: marque mais um` : m.map((j) => `@${j.username}`).join(' × ');
    const ir = barra.querySelector<HTMLAnchorElement>('[data-ir]')!;
    ir.hidden = m.length < 2;
    if (m.length === 2) ir.href = `#/comparar/${m[0]!.id}/${m[1]!.id}`;
  }
  form.addEventListener('input', () => {
    const d = new FormData(form);
    filtros.busca = String(d.get('busca') ?? '');
    filtros.time = String(d.get('time') ?? '') as TimeId | 'SEM' | '';
    filtros.posicao = String(d.get('posicao') ?? '') as Posicao | 'TEC' | '';
    filtros.criterio = String(d.get('criterio') ?? 'ovr') as Criterio;
    filtros.periodo = String(d.get('periodo') ?? 'temporada') as Periodo;
    desenhar();
  });
  corpo.addEventListener('change', (e) => {
    const cb = e.target as HTMLInputElement;
    const id = cb.dataset.id!;
    filtros.marcados = cb.checked ? [...filtros.marcados.filter((x) => x !== id), id].slice(-2) : filtros.marcados.filter((x) => x !== id);
    for (const outro of corpo.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')) outro.checked = filtros.marcados.includes(outro.dataset.id!);
    atualizarBarra();
  });
  desenhar();
};

// ---------------------------------------------------------------- Card

/** Conquistas da carreira, da mais rara para a mais comum. */
function medalhas(j: JogadorPublico): [string, number][] {
  const lista: [string, number][] = [
    ['Campeão', j.titulos],
    ['Craque da Temporada', j.craqueDaTemporada],
    ['Craque da Rodada', j.craqueDaRodada],
    ['Rei do Clássico', j.reiDoClassico],
  ];
  return lista.filter(([, n]) => n > 0);
}

const NOME_DO_TROFEU: Record<TipoTrofeu, string> = {
  CAMPEAO_MUNDIAL: 'Campeão do Mundial da Mata',
  CAMPEAO: 'Campeão',
  CAMPEAO_COPA: 'Campeão da Copa',
  CAMPEAO_SUPERCOPA: 'Campeão da Supercopa',
  CHUTEIRA_DE_OURO: 'Chuteira de Ouro',
  GARCOM_DE_OURO: 'Garçom de Ouro',
  MURALHA_DE_OURO: 'Muralha de Ouro',
  LUVA_DE_OURO: 'Luva de Ouro',
  CRAQUE_TEMPORADA: 'Craque da Temporada',
  SELECAO_TEMPORADA: 'Seleção da Temporada',
  CRAQUE_RODADA: 'Craque da Rodada',
  SELECAO_RODADA: 'Seleção da Rodada',
  REI_DO_CLASSICO: 'Rei do Clássico',
};

/** Troféus do Mundial da Mata (ADR-0211): o Título e os prêmios individuais. */
const MUNDIAL_DA_SALA: ReadonlySet<TipoTrofeu> = new Set(['CAMPEAO_MUNDIAL', 'CHUTEIRA_DE_OURO', 'GARCOM_DE_OURO', 'MURALHA_DE_OURO', 'LUVA_DE_OURO']);

function salaDeTrofeus(j: JogadorPublico): Html {
  if (!j.trofeus.length) return html``;
  const tipos = ORDEM_DOS_TROFEUS.filter((t) => j.trofeus.some((x) => x.tipo === t));
  const quando = (t: Trofeu) =>
    (t.posicao ? `${DESTAQUE_DA_POSICAO[t.posicao]} · ` : '') +
    (MUNDIAL_DA_SALA.has(t.tipo) ? `Mundial da Mata, T${t.temporada}` : t.tipo === 'CAMPEAO' || t.tipo === 'CAMPEAO_COPA' || t.tipo === 'CAMPEAO_SUPERCOPA' || t.tipo === 'CRAQUE_TEMPORADA' || t.tipo === 'SELECAO_TEMPORADA' ? `Temporada ${t.temporada}` : `${t.rodada && t.fase ? nomeDaEtapa(t.fase, t.rodada) : ''}, T${t.temporada}`);
  return html`<section class="sala" aria-labelledby="titulo-sala">
    <h2 id="titulo-sala" class="secao">Sala de troféus</h2>
    <ul class="sala-lista">${tipos.map((tipo) => {
      const deste = j.trofeus.filter((t) => t.tipo === tipo);
      return html`<li class="sala-item sala-${tipo.toLowerCase()}">
        <span class="sala-icone">${tipo === 'CAMPEAO_MUNDIAL' ? taca(30, 'trofeu trofeu-mundial') : tipo === 'CAMPEAO' || tipo === 'CAMPEAO_COPA' || tipo === 'CAMPEAO_SUPERCOPA' ? taca(30, 'trofeu') : html`<span class="estrela" aria-hidden="true"></span>`}</span>
        <span class="sala-nome">${NOME_DO_TROFEU[tipo]}<b>${deste.length}</b></span>
        <span class="sala-quando">${deste.map((t) => (t.partidaId ? html`<a href="#/partida/${t.partidaId}">${quando(t)}</a>` : html`<span>${quando(t)}</span>`))}</span>
      </li>`;
    })}</ul>
  </section>`;
}

/** Habilidades que pesam no OVR da Posição, da mais importante para a menos. */
export function habilidadesDaPosicao(posicao: Posicao, h?: Partial<Record<HabilidadeT4, number>>): HabilidadeT4[] {
  // Posições novas da T4 e quem já tem as 8 Habilidades pesam pelo OVR da T4 (ADR-0148).
  const t4 = !(posicao in PESOS_OVR) || typeof h?.CRU === 'number';
  const pesos = t4 ? PESOS_OVR_T4[posicao as PosicaoT4] : PESOS_OVR[posicao];
  return (Object.entries(pesos) as [HabilidadeT4, number][]).sort((a, b) => b[1] - a[1]).map(([k]) => k);
}

/** Quem desarma (zagueiro, lateral, volante) mostra Desarmes; goleiro, Defesas; o resto, Gols. */
const desarma = (p: Posicao): boolean => p === 'ZAG' || p === 'LAT' || p === 'VOL';

/** Barras de Habilidade em gomos (cada gomo = 10 pontos), como num jogo de futebol antigo. */
export function barrasDeHabilidade(posicao: Posicao, h: Habilidades, antes?: Habilidades, todas = false): Html {
  const hs = h as unknown as Partial<Record<HabilidadeT4, number>>;
  const as = antes as unknown as Partial<Record<HabilidadeT4, number>> | undefined;
  // No card pequeno, só as 4 que mais pesam.
  const daPosicao = habilidadesDaPosicao(posicao, hs).slice(0, todas ? undefined : 4);
  // Na tela do Jogador aparecem todas as que ele tem; as de menor peso vêm depois.
  const outras = todas ? HABILIDADES_T4.filter((id) => typeof hs[id] === 'number' && !daPosicao.includes(id)) : [];
  const barra = (id: HabilidadeT4): Html => {
    const v = Math.round(hs[id] ?? 0);
    const d = as?.[id] !== undefined ? v - Math.round(as[id]!) : 0;
    return html`<div class="hab" title="${NOME_DA_HABILIDADE_T4[id]}: ${v}${d ? ` (${d > 0 ? '+' : ''}${d} desde a estreia)` : ''}">
      <dt><span class="hab-nome">${NOME_DA_HABILIDADE_T4[id]}</span><abbr class="hab-sigla" title="${NOME_DA_HABILIDADE_T4[id]}">${id}</abbr></dt>
      <dd><span class="hab-barra" style="--v:${v}" aria-hidden="true"></span><b>${v}</b>${d ? html`<small class="${d > 0 ? 'sobe' : 'desce'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</small>` : ''}</dd>
    </div>`;
  };
  return html`<dl class="habilidades">${[...daPosicao, ...outras].map(barra)}</dl>`;
}

export function card(j: JogadorPublico, o: { pequeno?: boolean } = {}): Html {
  const id = IDENTIDADE[j.time];
  // A base é o último ajuste à mão do dono, quando houver (ADR-0079); senão, a estreia.
  const { delta, desde } = variacaoDoOvr(j);
  return html`<div class="card ${o.pequeno ? 'pequeno' : ''}" style="--cor:${id.primaria};--cor2:${id.secundaria};--sobre:${tintaSobre(id.primaria)}">
    <div class="card-topo">
      <span class="card-ovr">${j.ovr}</span>
      <span class="card-pos">${j.posicao}${faixaC(j.capitao)}</span>
      ${escudoImg(j.time, o.pequeno ? 1 : 1.5, 'card-escudo')}
    </div>
    <div class="card-boneco">${bonecoImg(j.time, j.posicao, j.username, o.pequeno ? 6 : 9)}</div>
    <p class="card-nome">${comCamisa(nomeVisivel(j), j.numero)}</p>
    ${j.apelido ? html`<p class="card-arroba">@${j.username}</p>` : ''}
    <p class="card-time">${curto(j.time)} · ${NOME_DA_POSICAO[j.posicao]}${j.capitao ? ' · Capitão' : ''}</p>
    ${barrasDeHabilidade(j.posicao, j.habilidades, o.pequeno ? undefined : (j.base?.habilidades ?? j.habilidadesIniciais), !o.pequeno)}
    <dl class="card-numeros">
      <div><dt>Jogos</dt><dd>${j.jogos}</dd></div>
      <div><dt>${j.posicao === 'GOL' ? 'Defesas' : desarma(j.posicao) ? 'Desarmes' : 'Gols'}</dt><dd>${j.posicao === 'GOL' ? j.defesas : desarma(j.posicao) ? j.desarmes : j.gols}</dd></div>
      <div><dt>Nota</dt><dd>${nota(j.notaMedia)}</dd></div>
    </dl>
    ${delta ? html`<p class="card-delta ${delta > 0 ? 'sobe' : 'desce'}">${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} ${desde}</p>` : ''}
    ${medalhas(j).length ? html`<p class="card-titulos">${medalhas(j).map(([rotulo, n]) => html`<span class="titulo">${rotulo}${n > 1 ? ` ×${n}` : ''}</span>`)}</p>` : ''}
  </div>`;
}

/**
 * O Card do Técnico (ADR-0122): no lugar do OVR, TEC; o boneco de agasalho do Time com os Itens
 * da Loja do Técnico; sem Habilidades (ele não joga).
 */
function cardDoTecnico(t: TimeId, tecnico: { username: string; apelido: string | null }, tp: TecnicoPublico | null): Html {
  const id = IDENTIDADE[t];
  return html`<div class="card card-tecnico" style="--cor:${id.primaria};--cor2:${id.secundaria};--sobre:${tintaSobre(id.primaria)}">
    <div class="card-topo">
      <span class="card-ovr">TEC</span>
      <span class="card-pos">Técnico</span>
      ${escudoImg(t, 1.5, 'card-escudo')}
    </div>
    <div class="card-boneco">${bonecoDoTecnicoImg(t, tecnico.username, tp?.itens, 9)}</div>
    <p class="card-nome">${tecnico.apelido || `@${tecnico.username}`}</p>
    ${tecnico.apelido ? html`<p class="card-arroba">@${tecnico.username}</p>` : ''}
    <p class="card-time">Técnico ${doTime(t)}</p>
    ${tp && medalhas(tp).length ? html`<p class="card-titulos">${medalhas(tp).map(([rotulo, n]) => html`<span class="titulo">${rotulo}${n > 1 ? ` ×${n}` : ''}</span>`)}</p>` : ''}
  </div>`;
}

/** OVR ao longo dos jogos (um ou dois Jogadores), em SVG. */
function graficoOvr(series: { j: JogadorPublico; cor: string; tracejado?: boolean }[]): Html {
  const w = 560;
  const h = 160;
  const m = { e: 28, d: 12, t: 16, b: 22 };
  const pontos = series.map((s) => pontosDoOvr(s.j));
  const n = Math.max(2, ...pontos.map((p) => p.length));
  const jogos = Math.max(1, ...series.map((s) => s.j.historico.length));
  const todos = pontos.flat().map((p) => p.v);
  const min = Math.min(...todos) - 2;
  const max = Math.max(...todos) + 2;
  const x = (i: number) => m.e + (i / (n - 1)) * (w - m.e - m.d);
  const y = (v: number) => m.t + (1 - (v - min) / (max - min || 1)) * (h - m.t - m.b);
  const marcas = [...new Set([min + 2, Math.round((min + max) / 2), max - 2])];
  // O degrau do ajuste à mão fala como um jogo (ADR-0079): sem marca própria.
  const rotulo = (p: PontoDoOvr) => (p.tipo === 'ESTREIA' || (p.tipo === 'DEGRAU' && p.jogo === 0) ? ' na estreia' : p.tipo === 'PISO' ? ' com o Piso da Temporada 1' : ` depois do ${p.jogo}º jogo`);
  const descricao = (j: JogadorPublico) =>
    `@${j.username}: OVR de ${j.ovrInicial} para ${j.ovr} em ${j.historico.length} jogos${j.pisoT1 ? `, com o Piso da Temporada 1 (de ${j.pisoT1.antes} para ${j.pisoT1.depois})` : ''}`;
  return html`<svg class="grafico" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(series.map((s) => descricao(s.j)).join('; '))}">
    ${marcas.map((v) => html`<line x1="${m.e}" x2="${w - m.d}" y1="${y(v)}" y2="${y(v)}" class="grade" /><text x="${m.e - 6}" y="${y(v) + 4}" text-anchor="end" class="eixo">${v}</text>`)}
    <text x="${m.e}" y="${h - 4}" class="eixo">estreia</text><text x="${w - m.d}" y="${h - 4}" text-anchor="end" class="eixo">${jogos}º jogo</text>
    ${series.map((s, k) => {
      const p = pontos[k]!;
      // O degrau do Piso é tracejado: não foi um jogo.
      const trechos = p.slice(1).map((b, i) => {
        const a = p[i]!;
        const tracejado = b.tipo === 'PISO' || s.tracejado;
        return html`<line x1="${x(i).toFixed(1)}" y1="${y(a.v).toFixed(1)}" x2="${x(i + 1).toFixed(1)}" y2="${y(b.v).toFixed(1)}" stroke="${s.cor}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="${tracejado ? '5 4' : 'none'}" />`;
      });
      return html`${trechos}
        ${p.map((v, i) =>
          v.tipo === 'PISO'
            ? html`<circle cx="${x(i)}" cy="${y(v.v)}" r="5" fill="var(--mata)" stroke="${s.cor}" stroke-width="2.5"><title>@${s.j.username}: OVR ${v.v}${rotulo(v)}</title></circle><text x="${x(i)}" y="${y(v.v) - 9}" text-anchor="middle" class="eixo">Piso</text>`
            : html`<circle cx="${x(i)}" cy="${y(v.v)}" r="3.5" fill="${s.cor}"><title>@${s.j.username}: OVR ${v.v}${rotulo(v)}</title></circle>`,
        )}`;
    })}
  </svg>`;
}

/** Cartões (ADR-0116): Suspensão para o próximo jogo do Time, ou Pendurado. */
function avisoDosCartoes(j: JogadorPublico): ReturnType<typeof html> | '' {
  const c = j.cartoes;
  if (c?.suspenso) {
    const porque = c.suspenso === 'EXPULSAO' ? 'foi expulso no último jogo' : `levou o ${c.amarelos}º amarelo da Temporada no último jogo`;
    return html`<p class="aviso-cartao suspenso">${cartaozinho(c.suspenso === 'EXPULSAO' ? 'vermelho' : 'amarelo')}<span><strong>Suspenso:</strong> fora do próximo jogo ${doTime(j.time)}. Ele ${porque}.</span></p>`;
  }
  if (c?.pendurado) return html`<p class="aviso-cartao pendurado">${cartaozinho('amarelo')}<span><strong>Pendurado:</strong> ${c.amarelos} amarelo${c.amarelos === 1 ? '' : 's'} na Temporada. Mais um e fica fora do jogo seguinte.</span></p>`;
  return '';
}

export const paginaJogador: Pagina = async (main, [id]) => {
  const [todos, l, tecs, sem] = await Promise.all([jogadores(), liga(), tecnicos(), semTime()]);
  const j = todos.find((x) => x.id === id);
  const fora = j ? undefined : sem.find((x) => x.id === id);
  if (fora) {
    // Sem Time (ADR-0140): fora do Elenco até o dono colocá-lo num Time.
    main.innerHTML = html`<article class="pagina-jogador pagina-sem-time">
      <div class="jogador-detalhes">
      <h1>${nomeVisivel(fora)}${fora.apelido ? html` <small>@${fora.username}</small>` : ''}</h1>
      <p class="ranking-frase">Sem Time · ${NOME_DA_POSICAO[fora.posicao]} · OVR ${fora.ovr}</p>
      <p>Pendurou as chuteiras para ser Técnico e deixou o cargo, sem vaga no Time de antes. Volta a jogar quando o dono o colocar num Time.</p>
      ${salaDeTrofeus(fora)}
      ${fora.jogos ? html`<section aria-labelledby="titulo-numeros"><h2 id="titulo-numeros" class="secao">Números</h2>${numeros(fora, fora)}</section>` : ''}
      </div>
    </article>`.s;
    return;
  }
  if (!j) {
    // Técnico (ADR-0111): fora do Elenco, a página dele leva ao Time que ele cuida.
    const cuida = l.times.find((x) => x.tecnico?.id === id);
    if (cuida?.tecnico) {
      const nome = cuida.tecnico.apelido ?? `@${cuida.tecnico.username}`;
      // ADR-0122: o boneco de agasalho e a Carreira de quando jogava (se jogou).
      const tp = tecs.find((x) => x.id === id) ?? null;
      const desde = tp ? new Date(tp.tecnicoDesde).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }) : null;
      main.innerHTML = html`<article class="pagina-jogador pagina-tecnico">
        ${cardDoTecnico(cuida.id, cuida.tecnico, tp)}
        <div class="jogador-detalhes">
        <h1 class="sr">${nome}, Técnico ${doTime(cuida.id)}</h1>
        <p class="ranking-frase">Técnico ${doTime(cuida.id)}${desde ? ` desde ${desde}` : ''}</p>
        <p>O Técnico cuida do Time: Formação, Postura, titulares fixados, Pedidos e Convites. Ele não joga: fica na beira do campo.</p>
        <p><a class="botao" href="#/time/${cuida.id}">Abrir o Time</a></p>
        ${tp ? blocoDoDono() : ''}
        ${tp ? salaDeTrofeus(tp) : ''}
        ${tp?.jogos
          ? html`<section aria-labelledby="titulo-quando-jogava"><h2 id="titulo-quando-jogava" class="secao">Quando jogava <small>${NOME_DA_POSICAO[tp.posicao]} · OVR ${tp.ovr}</small></h2>${numeros(tp, tp)}</section>`
          : ''}
        ${jogadorVinculado() === id
          ? html`<details class="dobra"><summary>Deixar o cargo</summary><p>O Time volta a ser decidido pelo Capitão. Se você já jogou, volta na hora ao seu Time e à sua Posição, se tiver vaga; sem vaga, fica Sem Time até o dono te colocar num Time.</p>
              <p><button type="button" class="botao secundario" data-acao="SAIR_DO_CARGO">Deixar o cargo de Técnico</button></p><p class="estado-escolha" role="status" aria-live="polite"></p></details>`
          : ''}
        </div>
      </article>`.s;
      const b = main.querySelector<HTMLButtonElement>('[data-acao="SAIR_DO_CARGO"]');
      b?.addEventListener('click', () => {
        b.disabled = true;
        void enviarEscolhaDoVinculo('SAIR_DO_CARGO', null).then((r) => {
          const e = main.querySelector<HTMLElement>('.estado-escolha');
          if (e) e.textContent = r.mensagem;
        });
      });
      // ADR-0238: o Técnico se vincula pela página dele, como qualquer Jogador.
      if (tp) return ligarMeuPersonagem(main, tp, todos, undefined, false, false, null, false, false, null, undefined, true);
      return;
    }
    main.innerHTML = html`<p class="placa vazio">Jogador não encontrado. <a href="#/jogadores">Buscar Jogadores</a>.</p>`.s;
    return;
  }
  const rankOvr = [...todos].sort((a, b) => b.ovr - a.ovr).findIndex((x) => x.id === j.id) + 1;
  const daPosicao = todos.filter((x) => x.posicao === j.posicao);
  const rankPos = [...daPosicao].sort((a, b) => b.ovr - a.ovr).findIndex((x) => x.id === j.id) + 1;
  const outros = todos.filter((x) => x.id !== j.id).sort((a, b) => a.username.localeCompare(b.username));
  main.innerHTML = html`<article class="pagina-jogador">
    ${card(j)}
    <div class="jogador-detalhes">
      <h1 class="sr">${j.apelido ? `${j.apelido} (@${j.username})` : `@${j.username}`}</h1>
      <p class="ranking-frase">${rankOvr}º maior OVR da Liga · ${rankPos}º entre ${daPosicao.length} ${pluralDaPosicao(j.posicao).toLowerCase()}</p>
      ${avisoDosCartoes(j)}
      ${avisoDoJogadorForaDoMundial(j, l)}
      ${temRegrasT2(temporadaDoApp(l) ?? 0) ? html`<p><a class="botao secundario" href="#/carreira/${j.id}">Ver a Carreira, temporada por temporada</a></p>` : ''}
      ${salaDeTrofeus(j)}
      <div class="mercado-do-jogador" data-mercado></div>
      ${blocoDoDono()}
      ${abas('jogador', [
        { id: 'numeros', rotulo: 'Números', conteudo: html`      <section aria-labelledby="titulo-numeros">
        <div class="numeros-cabeca">
          <h2 id="titulo-numeros" class="secao">Números</h2>
          ${j.temporadas > 1 || (l.temporada && j.nestaTemporada.jogos !== j.jogos)
            ? html`<div class="alternar" role="group" aria-label="Período">
                <button type="button" data-periodo="temporada" aria-pressed="true">Temporada ${l.temporada?.numero ?? ''}</button>
                <button type="button" data-periodo="carreira" aria-pressed="false">Carreira${j.temporadas > 1 ? ` (${j.temporadas} temporadas)` : ''}</button>
              </div>`
            : ''}
        </div>
        <div data-numeros="temporada">${numeros(j.nestaTemporada, j)}</div>
        <div data-numeros="carreira" hidden>${numeros(j, j)}</div>
        ${j.amistosos ? html`<p class="legenda numeros-amistosos">Amistosos (fora dos números acima): ${j.amistosos.jogos} ${j.amistosos.jogos === 1 ? 'jogo' : 'jogos'}, ${j.amistosos.gols} ${j.amistosos.gols === 1 ? 'gol' : 'gols'}, ${j.amistosos.assistencias} ${j.amistosos.assistencias === 1 ? 'assistência' : 'assistências'}, nota média ${nota(j.amistosos.notaMedia)}</p>` : ''}
      </section>
      <form class="comparar-com">
        <label><span>Comparar com</span>
          <select name="outro"><option value="">Escolha um Jogador</option>${outros.map((o) => html`<option value="${o.id}">@${o.username} (${curto(o.time)}, ${o.ovr})</option>`)}</select>
        </label>
      </form>
` },
        { id: 'ovr', rotulo: 'OVR', conteudo: html`      <section aria-labelledby="titulo-ovr"><h2 id="titulo-ovr" class="secao">OVR jogo a jogo</h2>
        ${j.historico.length ? graficoOvr([{ j, cor: 'var(--amarelo)' }]) : html`<p class="vazio-pequeno">Ainda não estreou. Cada jogada mexe numa Habilidade, e o OVR é a média delas com os pesos da Posição.</p>`}
      </section>
` },
        { id: 'jogos', rotulo: `Jogos (${j.historico.length})`, conteudo: j.historico.length
        ? html`<section aria-labelledby="titulo-hist"><h2 id="titulo-hist" class="secao">Jogos</h2>
            <ol class="historico">${[...j.historico].reverse().map(
              (h) => {
                const res = h.pro > h.contra ? 'v' : h.pro < h.contra ? 'd' : 'e';
                return html`<li><a href="#/partida/${h.partidaId}">
                  <span class="hist-etapa">${h.amistoso ? 'Amistoso' : nomeDaEtapa(h.fase, h.rodada)}${j.temporadas > 1 ? html`<small>T${h.temporada}</small>` : ''}</span>
                  <span class="hist-jogo">${h.emCasa ? 'em casa, contra' : 'fora, contra'} ${escudoImg(h.rival, 0.75)} ${curto(h.rival)}
                    <span class="hist-placar res-${res}">${h.pro}×${h.contra}</span></span>
                  <span class="hist-gols" title="Gols">${h.gols ? '●'.repeat(h.gols) : ''}</span>
                  <span class="nota-chip" title="Nota">${nota(h.nota)}</span>
                  <span class="ovr" title="OVR depois do jogo">${h.ovr}</span>
                </a></li>`;
              },
            )}</ol></section>`
        : '' },
      ])}
    </div>
  </article>`.s;
  for (const b of main.querySelectorAll<HTMLButtonElement>('[data-periodo]')) {
    b.addEventListener('click', () => {
      for (const x of main.querySelectorAll<HTMLButtonElement>('[data-periodo]')) x.setAttribute('aria-pressed', String(x === b));
      for (const d of main.querySelectorAll<HTMLElement>('[data-numeros]')) d.hidden = d.dataset.numeros !== b.dataset.periodo;
    });
  }
  main.querySelector<HTMLSelectElement>('select[name="outro"]')!.addEventListener('change', (e) => {
    const v = (e.target as HTMLSelectElement).value;
    if (v) location.hash = `#/comparar/${j.id}/${v}`;
  });
  // Transferência só para os Times que jogam a Temporada (com a Série B, os 16).
  // T3 (ADR-0111): os Convites e Trocas casadas que chegaram, só para o dono.
  const lugarDoMercado = main.querySelector<HTMLElement>('[data-mercado]');
  if (lugarDoMercado && jogadorVinculado() === j.id && temRegrasT3(temporadaDoApp(l) ?? 0)) ligarMercado(lugarDoMercado, j.id);
  definirOnzeNoSite(onzeEmCampo(temporadaDoApp(l) ?? 0), temporadaDoApp(l) ?? 0);
  return ligarMeuPersonagem(main, j, todos, timesAtivos(l), temRegrasT2(temporadaDoApp(l) ?? 0), temMoedas(temporadaDoApp(l) ?? 0), trocasFechadas(l, j.time), treinoJogavel(temporadaDoApp(l) ?? 0), temBoneco(temporadaDoApp(l) ?? 0), turnoDasTransferencias(l), l.travaDaSupercopa);
};

function numeros(e: Estatisticas, j: JogadorPublico): Html {
  return html`<dl class="numeros-grade">
    <div><dt>Jogos</dt><dd>${e.jogos}</dd></div>
    <div><dt>Gols</dt><dd>${e.gols}</dd></div>
    <div><dt>Assistências</dt><dd>${e.assistencias}</dd></div>
    ${j.posicao === 'GOL' ? html`<div><dt>Defesas</dt><dd>${e.defesas}<small>${e.golsSofridos} sofridos</small></dd></div>` : html`<div><dt>Desarmes</dt><dd>${e.desarmes}</dd></div>`}
    <div><dt>Vitórias</dt><dd>${e.vitorias}<small>${e.empates}E ${e.derrotas}D</small></dd></div>
    <div><dt>Nota média</dt><dd>${nota(e.notaMedia)}</dd></div>
    <div><dt>Melhor nota</dt><dd>${nota(e.melhorNota)}</dd></div>
    ${desarma(j.posicao)
      ? html`<div><dt>Bloqueios</dt><dd>${e.bloqueios ?? 0}</dd></div>`
      : j.posicao === 'GOL'
        ? html`<div><dt>Sofridos por jogo</dt><dd>${e.jogos ? (e.golsSofridos / e.jogos).toFixed(1).replace('.', ',') : '–'}</dd></div>`
        : html`<div><dt>Dribles</dt><dd>${e.dribles ?? 0}</dd></div>`}
  </dl>`;
}

// ---------------------------------------------------------------- Comparar

const LINHAS: { rotulo: string; v: (j: JogadorPublico) => number | null; fmt?: (n: number | null) => string }[] = [
  { rotulo: 'OVR', v: (j) => j.ovr },
  { rotulo: 'Jogos', v: (j) => j.jogos },
  { rotulo: 'Gols', v: (j) => j.gols },
  { rotulo: 'Assistências', v: (j) => j.assistencias },
  { rotulo: 'Desarmes', v: (j) => j.desarmes },
  { rotulo: 'Defesas', v: (j) => j.defesas },
  { rotulo: 'Dribles', v: (j) => j.dribles ?? 0 },
  { rotulo: 'Bloqueios', v: (j) => j.bloqueios ?? 0 },
  { rotulo: 'Nota média', v: (j) => j.notaMedia, fmt: nota },
  { rotulo: 'Melhor nota', v: (j) => j.melhorNota, fmt: nota },
  { rotulo: 'Vitórias', v: (j) => j.vitorias },
  { rotulo: 'Títulos', v: (j) => j.titulos },
  { rotulo: 'Craque da Temporada', v: (j) => j.craqueDaTemporada },
  { rotulo: 'Craque da Rodada', v: (j) => j.craqueDaRodada },
  { rotulo: 'Rei do Clássico', v: (j) => j.reiDoClassico },
];

/** Habilidades que mais pesam para pelo menos um dos dois, na ordem de importância. */
function linhasDeHabilidade(a: JogadorPublico, b: JogadorPublico): typeof LINHAS {
  const de = (j: JogadorPublico) => habilidadesDaPosicao(j.posicao, j.habilidades as unknown as Partial<Record<HabilidadeT4, number>>).slice(0, 4);
  const ids = [...new Set([...de(a), ...de(b)])];
  return ids.map((id) => ({ rotulo: NOME_DA_HABILIDADE_T4[id], v: (j: JogadorPublico) => Math.round((j.habilidades as unknown as Partial<Record<HabilidadeT4, number>>)[id] ?? 0) }));
}

export const paginaComparar: Pagina = async (main, [a, b]) => {
  const todos = await jogadores();
  const ja = todos.find((x) => x.id === a);
  const jb = todos.find((x) => x.id === b);
  if (!ja || !jb) {
    main.innerHTML = html`<p class="placa vazio">Escolha dois Jogadores na <a href="#/jogadores">lista</a> para comparar.</p>`.s;
    return;
  }
  main.innerHTML = html`<article class="pagina-comparar">
    <h1 class="titulo-pagina">@${ja.username} <span class="x">×</span> @${jb.username}</h1>
    <div class="dupla">${card(ja, { pequeno: true })}${card(jb, { pequeno: true })}</div>
    <table class="duelo">
      <caption class="sr">Estatísticas lado a lado</caption>
      <thead><tr><th scope="col">@${ja.username}</th><th scope="col"><span class="sr">Estatística</span></th><th scope="col">@${jb.username}</th></tr></thead>
      <tbody>${[...linhasDeHabilidade(ja, jb), ...LINHAS].map((l) => {
        const va = l.v(ja);
        const vb = l.v(jb);
        const max = Math.max(va ?? 0, vb ?? 0) || 1;
        const fmt = l.fmt ?? ((n: number | null) => String(n ?? '–'));
        const ganha = (x: number | null, y: number | null) => (x ?? -1) > (y ?? -1);
        return html`<tr>
          <td class="lado-a ${ganha(va, vb) ? 'ganha' : ''}"><span class="barra" style="--p:${((va ?? 0) / max) * 100}%"></span><span class="valor">${fmt(va)}</span></td>
          <th scope="row">${l.rotulo}</th>
          <td class="lado-b ${ganha(vb, va) ? 'ganha' : ''}"><span class="barra" style="--p:${((vb ?? 0) / max) * 100}%"></span><span class="valor">${fmt(vb)}</span></td>
        </tr>`;
      })}</tbody>
    </table>
    <section aria-labelledby="titulo-ovr-dupla"><h2 id="titulo-ovr-dupla" class="secao">OVR jogo a jogo</h2>
      <p class="legenda-grafico"><span class="amostra a"></span>@${ja.username} <span class="amostra b"></span>@${jb.username}</p>
      ${graficoOvr([{ j: ja, cor: 'var(--amarelo)' }, { j: jb, cor: 'var(--cal)', tracejado: true }])}
    </section>
  </article>`.s;
};
