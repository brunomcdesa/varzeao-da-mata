/** Partida: escalações a partir do Corte, transmissão ao vivo ou replay, lances e Notas. */
import { IDENTIDADE, NOME_DO_PERFIL_DO_JUIZ, duracaoAoVivoDaPartidaMs, forcaDaEscalacao, nomeDaEtapa, temPacoteDoReplay, type EscalacaoPublica, type PartidaPublica } from '@liga/shared';
import type { Desempenho, Lado, ResultadoPartida } from '@liga/sim';
import { contagem, diaLongo, hora, jogadores, liga, partida, situacaoAgora } from '../dados.js';
import { narradorDa, resultadoDaCobranca, todosDaEscalacao } from '@liga/renderer';
import { montarTimeline, transmitir } from '../transmissao.js';
import { controlesDaVisao, ligarVisao, camerasLiberadas } from '../visaoDoReplay.js';
import { textoDoLance } from '../textoDoLance.js';
import { desfechoDoMataMata } from '../mataMata.js';
import { REACOES, entrarNaSala } from '../reacoes.js';
import { jogadorVinculado } from '../meuPersonagem.js';
import { blocoDoPalpite, ligarPalpite } from '../palpite.js';
import type { Timeline } from '@liga/renderer';
import { bonecoImg, campinho, curto, duelaDeForcas, escudoImg, html, jogadorLink, nota, NOME_DA_POSICAO, rotuloClassico, type Html, comCamisa, comFaixa, cartaozinho, cartaoNoJogo } from '../ui.js';
import type { Pagina } from './tipos.js';
import { abas, mostrarAba } from '../abas.js';
import { numerosDoJogo } from './numerosDoJogo.js';
import { ladoInicial, ligarNumerosDosJogadores, numerosDosJogadores } from './numerosDosJogadores.js';
import { planoDaEscalacao } from '../painelDoTime.js';
import { quandoTrocou, trocaDeEntrada, trocaDeSaida } from '../trocaNoJogo.js';

const CORTE_MIN = 30;

/**
 * Linha do tempo do Replay: a pressão de cada Time a cada 10 minutos (quantos lances de ataque)
 * e os marcos (gols, escanteios, contra-ataques e cartões). Clicar num marco pula o Replay.
 */
function linhaDoTempo(r: ResultadoPartida, timeline: Timeline): Html {
  const cor = { mandante: IDENTIDADE[r.times.mandante].primaria, visitante: IDENTIDADE[r.times.visitante].primaria };
  // Com Prorrogação (T6), a linha vai até os 120 minutos.
  const ultimoMinuto = timeline.tempos.at(-1)!.minutoAte;
  const faixas = Array.from({ length: ultimoMinuto / 10 }, (_, k) => ({ mandante: 0, visitante: 0, k }));
  for (const l of r.lances) faixas[Math.min(faixas.length - 1, Math.floor((l.minuto - 1) / 10))]![l.ataque]++;
  const maior = Math.max(1, ...faixas.flatMap((f) => [f.mandante, f.visitante]));
  const marcos = r.lances.flatMap((l, i) => {
    const tipo = l.tipo === 'GOL' ? 'gol' : l.falta?.cartao === 'VERMELHO' ? 'vermelho' : l.falta?.cartao === 'AMARELO' ? 'amarelo' : l.bolaParada === 'ESCANTEIO' ? 'escanteio' : l.contraAtaque ? 'contra' : null;
    if (!tipo) return [];
    const nome = { gol: 'Gol', vermelho: 'Cartão vermelho', amarelo: 'Cartão amarelo', escanteio: 'Escanteio', contra: 'Contra-ataque' }[tipo];
    const x = Math.min(100, (timeline.minutoEm(timeline.instanteDoLance(i)) / ultimoMinuto) * 100);
    return [html`<button type="button" class="lance marco marco-${tipo} ${l.ataque}" data-indice="${i}" style="left:${x.toFixed(2)}%;--cor:${cor[l.ataque]}" title="${l.minuto}' ${nome} ${curto(r.times[l.ataque])}" aria-label="${l.minuto} minutos: ${nome} do ${curto(r.times[l.ataque])}"></button>`];
  });
  return html`<section class="linha-do-tempo" aria-labelledby="titulo-ldt">
    <h2 id="titulo-ldt" class="secao">Linha do tempo</h2>
    <div class="ldt">
      <div class="ldt-pressao mandante" aria-hidden="true">${faixas.map((f) => html`<span style="height:${Math.round((f.mandante / maior) * 100)}%;background:${cor.mandante}"></span>`)}</div>
      <div class="ldt-eixo"><span class="ldt-cursor" data-cursor></span>${marcos}</div>
      <div class="ldt-pressao visitante" aria-hidden="true">${faixas.map((f) => html`<span style="height:${Math.round((f.visitante / maior) * 100)}%;background:${cor.visitante}"></span>`)}</div>
      <div class="ldt-minutos" aria-hidden="true">${(ultimoMinuto > 90 ? [0, 30, 60, 90, 120] : [0, 45, 90]).map((m) => html`<span>${m}'</span>`)}</div>
    </div>
    <p class="legenda">Barras: lances de ataque a cada 10 minutos (${curto(r.times.mandante)} em cima, ${curto(r.times.visitante)} embaixo). ● gol · ⚑ escanteio · » contra-ataque · ▮ cartão. Toque num marco para ver o lance.</p>
  </section>`;
}

/** Técnico, Formação, Postura, Pressão e Marcação individual da cartela (ADRs 0111, 0112, 0203 e 0240). */
interface ExtrasDaCartela {
  plano?: NonNullable<PartidaPublica['planos']>['mandante'];
  tecnico?: { nome: string; apelido: string | null } | undefined;
  marcacao?: { marcador: string; alvo: string } | undefined;
  rival?: EscalacaoPublica;
}

function escalacao(e: EscalacaoPublica, lado: Lado, r: ResultadoPartida | null, camisas: Map<string, number>, x: ExtrasDaCartela = {}): Html {
  const nomeDe = (j: { username: string | null; apelido?: string | null } | undefined) => (j ? j.apelido || (j.username ? `@${j.username}` : 'Base') : '?');
  const marcador = x.marcacao ? e.jogadores.find((j) => j.jogadorId === x.marcacao!.marcador) : undefined;
  const alvo = x.marcacao && x.rival ? x.rival.jogadores.find((j) => j.jogadorId === x.marcacao!.alvo) : undefined;
  // Substituição (ADR-0061): no lugar de quem saiu há dois desempenhos; o do titular não é o ENTROU.
  const desempenho = (lugar: number): Desempenho | undefined => r?.desempenhos.find((d) => d.slot.lado === lado && d.slot.indice === lugar && d.substituicao !== 'ENTROU');
  const doReserva = (jogadorId: string | null): Desempenho | undefined => (jogadorId ? r?.desempenhos.find((d) => d.slot.lado === lado && d.jogadorId === jogadorId) : undefined);
  const linhaDoBanco = (j: NonNullable<EscalacaoPublica['banco']>[number]): Html => {
    const d = doReserva(j.jogadorId);
    const entrada = r && d ? trocaDeEntrada(r, lado, j.jogadorId) : undefined;
    const saida = r && d ? trocaDeSaida(r, lado, j.jogadorId, d.slot.indice) : undefined;
    // O lugar pode trocar mais de uma vez: quem saiu pode ser outro reserva.
    const saiu = entrada ? (entrada.saiu ? todosDaEscalacao(e).find((x) => x.jogadorId === entrada.saiu) : e.jogadores.find((x) => x.lugar === entrada.lugar)) : undefined;
    const delta = d ? d.ovrDepois - d.ovrAntes : 0;
    return html`<li class="${d ? 'entrou' : 'nao-entrou'}">
      ${bonecoImg(e.time, j.posicao, j.username, 2)}
      <span class="pos" title="${NOME_DA_POSICAO[j.posicao]}">${j.posicao}</span>
      <span class="quem">${comCamisa(jogadorLink(j.jogadorId, j.username, j.apelido), j.jogadorId ? camisas.get(j.jogadorId) : null)}${j.pendurado ? html`<small class="pendurado-tag" title="Se levar amarelo, fica fora do próximo jogo">${cartaozinho('amarelo')}pendurado</small>` : ''}${cartaoNoJogo(d)}
        <small class="troca">${d ? html`<span class="sobe">▲</span> entrou ${quandoTrocou(entrada)}${saiu ? `, no lugar de ${saiu.apelido || (saiu.username ? `@${saiu.username}` : 'Base')}` : ''}${d.posicaoDeOrigem ? ` (jogou de ${NOME_DA_POSICAO[d.posicao].toLowerCase()})` : ''}${saida ? html` · <span class="desce">▼</span> saiu ${quandoTrocou(saida)}` : ''}` : r ? 'não entrou' : 'no Banco'}</small></span>
      ${d && (d.gols || d.assistencias) ? html`<span class="feitos">${'●'.repeat(d.gols)}${d.assistencias ? html`<small>+${d.assistencias} assist.</small>` : ''}</span>` : html`<span class="feitos"></span>`}
      <span class="ovr" title="OVR antes do jogo">${j.ovr}${d && delta ? html`<small class="${delta > 0 ? 'sobe' : 'desce'}">${delta > 0 ? '▲' : '▼'}${Math.abs(delta)}</small>` : ''}</span>
      ${d ? html`<span class="nota-chip" title="Nota da Partida">${nota(d.nota)}</span>` : html`<span></span>`}
    </li>`;
  };
  return html`<section class="escalacao placa" aria-labelledby="esc-${lado}">
    <h3 id="esc-${lado}">${escudoImg(e.time, 1.5)} ${curto(e.time)}</h3>
    ${x.tecnico ? html`<p class="tecnico-da-escalacao"><span>Técnico</span> <strong>${x.tecnico.apelido ?? `@${x.tecnico.nome}`}</strong></p>` : ''}
    ${x.plano ? planoDaEscalacao(x.plano) : ''}
    ${marcador && alvo ? html`<p class="marcacao-da-escalacao"><span>Marcação</span> ${NOME_DA_POSICAO[marcador.posicao].toLowerCase()} ${nomeDe(marcador)} em cima do ${NOME_DA_POSICAO[alvo.posicao].toLowerCase()} ${nomeDe(alvo)}</p>` : ''}
    <ol>${[...e.jogadores]
      .sort((a, b) => a.lugar - b.lugar)
      .map((j) => {
        const d = desempenho(j.lugar);
        const delta = d ? d.ovrDepois - d.ovrAntes : 0;
        return html`<li>
          ${bonecoImg(e.time, j.posicao, j.username, 2)}
          <span class="pos" title="${NOME_DA_POSICAO[j.posicao]}">${j.posicao}</span>
          <span class="quem">${comFaixa(comCamisa(jogadorLink(j.jogadorId, j.username, j.apelido), j.jogadorId ? camisas.get(j.jogadorId) : null), j.capitao)}${j.fixado ? html`<small class="fixado-tag" title="Titular fixado pelo Técnico">fixo</small>` : ''}${j.pendurado ? html`<small class="pendurado-tag" title="Se levar amarelo, fica fora do próximo jogo">${cartaozinho('amarelo')}pendurado</small>` : ''}${cartaoNoJogo(d)}${d?.substituicao === 'SAIU' ? html`<small class="troca"><span class="desce">▼</span> saiu ${quandoTrocou(r ? trocaDeSaida(r, lado, j.jogadorId, j.lugar) : undefined)}</small>` : ''}</span>
          ${d && (d.gols || d.assistencias) ? html`<span class="feitos">${'●'.repeat(d.gols)}${d.assistencias ? html`<small>+${d.assistencias} assist.</small>` : ''}</span>` : html`<span class="feitos"></span>`}
          <span class="ovr" title="OVR antes do jogo">${j.ovr}${d && delta ? html`<small class="${delta > 0 ? 'sobe' : 'desce'}">${delta > 0 ? '▲' : '▼'}${Math.abs(delta)}</small>` : ''}</span>
          ${d ? html`<span class="nota-chip" title="Nota da Partida">${nota(d.nota)}</span>` : ''}
        </li>`;
      })}</ol>
    ${e.banco?.length ? html`<h4 class="banco-titulo">Banco</h4><ol class="banco">${[...e.banco].sort((a, b) => a.lugar - b.lugar).map(linhaDoBanco)}</ol>` : ''}
    ${e.fora?.length
      ? html`<h4 class="banco-titulo">Suspensos</h4><ul class="banco fora">${e.fora.map(
          (f) => html`<li>
            ${bonecoImg(e.time, f.posicao, f.username, 2)}
            <span class="pos" title="${NOME_DA_POSICAO[f.posicao]}">${f.posicao}</span>
            <span class="quem">${jogadorLink(f.jogadorId, f.username, f.apelido)}
              <small class="troca">${cartaozinho(f.motivo === 'EXPULSAO' ? 'vermelho' : 'amarelo')} ${f.motivo === 'EXPULSAO' ? 'expulso no jogo anterior' : `${f.amarelos}º amarelo no jogo anterior`}</small></span>
          </li>`,
        )}</ul>`
      : ''}
    ${e.jogadores.some((j) => j.pendurado) || e.banco?.some((j) => j.pendurado) ? html`<p class="legenda-pendurado">Pendurado: se levar amarelo, fica fora do próximo jogo.</p>` : ''}
  </section>`;
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const ROTULO: Record<string, string> = { GOL: 'Gol', DEFESA: 'Defesa', BLOQUEIO: 'Bloqueio', FORA: 'Fora', DESARME: 'Desarme', FALTA: 'Falta' };

export const paginaPartida: Pagina = async (main, [idTexto]) => {
  const id = Number(idTexto);
  const [p, todos, aLiga] = await Promise.all([partida(id, true), jogadores().catch(() => []), liga().catch(() => null)]);
  // Pacote do Replay (ADR-0179): Legenda, Visão tática e Seguir um Jogador, a partir da T5.
  const pacote = temPacoteDoReplay(aLiga?.temporada?.numero ?? 0);
  const camisas = new Map(todos.filter((j) => j.numero).map((j) => [j.id, j.numero!]));
  if (!p) {
    main.innerHTML = html`<section class="placa vazio"><h1>Partida não encontrada</h1><p>Ela ainda não foi publicada ou não existe. <a href="#/jogos">Ver todos os jogos</a>.</p></section>`.s;
    return;
  }
  const s = situacaoAgora(p);
  const r = (p.resultado as ResultadoPartida | null) ?? null;
  const timeline = montarTimeline(p);
  const classico = rotuloClassico(p.mandante, p.visitante);
  // Titulares e, depois, o Banco (ADR-0061).
  const nomes: Record<Lado, (string | null)[]> = {
    mandante: (p.escalacoes ? todosDaEscalacao(p.escalacoes.mandante) : []).map((j) => (j.username ? j.apelido || `@${j.username}` : null)),
    visitante: (p.escalacoes ? todosDaEscalacao(p.escalacoes.visitante) : []).map((j) => (j.username ? j.apelido || `@${j.username}` : null)),
  };
  const mostrarFinal = s === 'ENCERRADA' && r;
  const desfecho = r && p.mataMata ? desfechoDoMataMata(p, r) : null;
  const placar = mostrarFinal
    ? html`<span class="gols">${r.gols.mandante}</span><span class="x">×</span><span class="gols">${r.gols.visitante}</span>`
    : s === 'AO_VIVO' && timeline
      ? html`<span class="gols" data-placar="mandante">0</span><span class="x">×</span><span class="gols" data-placar="visitante">0</span>`
      : html`<span class="x">×</span>`;

  main.innerHTML = html`
    <article class="pagina-partida">
      <header class="tabua tabua-partida ${s === 'AO_VIVO' ? 'rolando' : ''}">
        <p class="tabua-titulo">${p.amistoso ? "Amistoso · sem valer pontos" : nomeDaEtapa(p.fase, p.rodada)} · ${diaLongo(p.apito)}, ${hora(p.apito)}</p>
        <h1 class="sr">${IDENTIDADE[p.mandante].nome} contra ${IDENTIDADE[p.visitante].nome}</h1>
        <div class="tabua-confronto">
          <a class="tabua-time" href="#/time/${p.mandante}">${escudoImg(p.mandante, 3)}<span>${curto(p.mandante)}</span></a>
          <div class="tabua-meio">
            <span class="tabua-placar">${placar}</span>
            ${mostrarFinal && r.penaltis && r.vencedor
              ? html`<span class="penaltis-placa">${curto(r.times[r.vencedor])} venceu nos pênaltis, ${r.penaltis.placar[r.vencedor]} a ${r.penaltis.placar[r.vencedor === 'mandante' ? 'visitante' : 'mandante']}</span>`
              : ''}
            ${mostrarFinal && r.prorrogacao && !r.penaltis && r.vencedor ? html`<span class="penaltis-placa">${curto(r.times[r.vencedor])} venceu na prorrogação</span>` : ''}
            ${s === 'AO_VIVO' && timeline?.disputa ? html`<span class="penaltis-placa" data-penaltis hidden></span>` : ''}
            ${desfecho && (mostrarFinal || s === 'AO_VIVO')
              ? html`<span class="mata-mata-placa${p.mataMata!.etapa === 'FINAL' ? ' campeao' : ''}" data-desfecho ${mostrarFinal ? '' : 'hidden'}>${desfecho}</span>`
              : ''}
            ${s === 'AO_VIVO' ? html`<span class="ao-vivo-selo">Ao vivo <span data-minuto>0'</span></span> <span class="publico-selo" data-publico hidden></span>` : ''}
            ${s === 'AGENDADA' ? html`<span class="falta">Apito ${contagem(p.apito)}</span>` : ''}
            ${classico ? html`<span class="classico-nome">${classico}</span>` : ''}
          </div>
          <a class="tabua-time" href="#/time/${p.visitante}">${escudoImg(p.visitante, 3)}<span>${curto(p.visitante)}</span></a>
        </div>
      </header>

      ${abas('partida', [
        { id: 'jogo', rotulo: s === 'AO_VIVO' ? 'Ao Vivo' : s === 'AGENDADA' ? 'Palpite' : 'Replay', conteudo: html`      ${timeline && s !== 'AGENDADA'
        ? html`<section class="transmissao" aria-label="${s === 'AO_VIVO' ? 'Transmissão ao vivo' : 'Replay'}">
            ${s === 'AO_VIVO' ? html`<div class="campo-ao-vivo"><canvas width="540" height="960"></canvas>${pacote ? html`<p class="legenda-do-lance" data-legenda-do-lance></p>` : ''}</div>` : pacote ? html`<div class="campo-do-replay"><canvas width="540" height="960"></canvas></div><p class="legenda-do-lance" data-legenda-do-lance></p>` : html`<canvas width="540" height="960"></canvas>`}
            ${s === 'AO_VIVO'
              ? html`<div class="reacoes" role="group" aria-label="Reagir ao lance">${REACOES.map((r) => html`<button type="button" data-reacao="${r.id}" aria-label="${r.nome}">${r.emoji}</button>`)}</div>`
              : ''}
            ${s === 'ENCERRADA'
              ? html`<div class="controles">
                  <button type="button" class="botao" data-acao="tocar" aria-pressed="true">Pausar</button>
                  <input type="range" min="0" step="1" value="0" aria-label="Minuto do jogo" />
                  <div class="velocidades" role="group" aria-label="Velocidade">
                    <button type="button" data-velocidade="20" aria-pressed="true">20×</button>
                    <button type="button" data-velocidade="45" aria-pressed="false">45×</button>
                    <button type="button" data-velocidade="120" aria-pressed="false">120×</button>
                  </div>
                </div>`
              : html`<p class="legenda">Ao vivo no tempo da Liga: 90 minutos em ${p.longa ? '7' : '4'} e meio${p.intervalo ? ', com 30 segundos de intervalo' : ''}. Não dá para adiantar.</p>`}
            ${pacote && camerasLiberadas(aLiga) && p.escalacoes ? controlesDaVisao(p, jogadorVinculado()) : ''}
            ${p.narracao
              ? html`<p><button type="button" class="botao" data-acao="narracao" aria-pressed="false">🔊 Ligar narração</button> <span class="legenda">Narração: ${p.resultado ? narradorDa((p.resultado as { seed: number }).seed).nome : ''}</span></p>`
              : ''}
            ${p.video ? html`<p><a class="botao secundario" href="${p.video}" rel="noopener">Melhores momentos (Reels)</a></p>` : ''}
          </section>`
        : ''}
      ${mostrarFinal && timeline ? linhaDoTempo(r, timeline) : ''}
      ${mostrarFinal && p.estatisticas ? numerosDoJogo(r) : ''}
      ${s === 'AGENDADA' ? blocoDoPalpite(p, jogadorVinculado() !== null) : ''}` },
        { id: 'escalacoes', rotulo: 'Escalações', conteudo: html`      ${p.escalacoes
        ? html`<section aria-labelledby="titulo-forca"><h2 id="titulo-forca" class="secao">Força em campo <small>OVR antes do jogo</small></h2>
            ${duelaDeForcas(
              forcaDaEscalacao(p.escalacoes.mandante.jogadores.map((j) => ({ posicao: j.posicao, ovr: j.jogadorId ? j.ovr : null }))),
              forcaDaEscalacao(p.escalacoes.visitante.jogadores.map((j) => ({ posicao: j.posicao, ovr: j.jogadorId ? j.ovr : null }))),
              [curto(p.mandante), curto(p.visitante)],
            )}</section>
            ${campinho(
              p.escalacoes.mandante.jogadores.map((j) => ({ posicao: j.posicao, time: p.mandante, username: j.username, apelido: j.apelido ?? null, ovr: j.ovr, ...(j.jogadorId ? { href: `#/jogador/${j.jogadorId}` } : {}) })),
              p.escalacoes.visitante.jogadores.map((j) => ({ posicao: j.posicao, time: p.visitante, username: j.username, apelido: j.apelido ?? null, ovr: j.ovr, ...(j.jogadorId ? { href: `#/jogador/${j.jogadorId}` } : {}) })),
              [p.planos?.mandante?.formacao, p.planos?.visitante?.formacao],
            )}
            <div class="escalacoes">${escalacao(p.escalacoes.mandante, 'mandante', mostrarFinal ? r : null, camisas, { tecnico: p.tecnicos?.mandante, plano: p.planos?.mandante, marcacao: p.marcacoes?.mandante, rival: p.escalacoes.visitante })}${escalacao(p.escalacoes.visitante, 'visitante', mostrarFinal ? r : null, camisas, { tecnico: p.tecnicos?.visitante, plano: p.planos?.visitante, marcacao: p.marcacoes?.visitante, rival: p.escalacoes.mandante })}</div>
            ${p.juiz ? html`<p class="juiz-da-partida juiz-${p.juiz.toLowerCase()}">Juiz: <strong>${NOME_DO_PERFIL_DO_JUIZ[p.juiz]}</strong> <small>${p.juiz === 'RIGOROSO' ? 'marca mais faltas e dá mais cartões' : p.juiz === 'DEIXA_JOGAR' ? 'deixa o jogo correr: menos faltas e cartões' : 'arbitragem normal'}</small></p>` : ''}
            ${mostrarFinal ? html`<p class="legenda">● gol · ▲▼ OVR depois do jogo · Nota de 0 a 10, comparada ao que se espera do OVR.</p>` : html`<p class="legenda">OVR antes do jogo. Vaga sem inscrito é completada pela Base (OVR 55).</p>`}`
        : html`<section class="placa vazio"><p>A escalação sai no Corte, ${CORTE_MIN} minutos antes do apito: quem tem menos jogos entra primeiro.</p></section>`}` },
        { id: 'jogadores', rotulo: 'Jogadores', conteudo: mostrarFinal && p.estatisticas && p.escalacoes ? numerosDosJogadores(r, p.escalacoes, camisas, jogadorVinculado(), ladoInicial(p.escalacoes, jogadorVinculado(), todos.find((j) => j.id === jogadorVinculado())?.time)) : '' },
        { id: 'lances', rotulo: 'Lance a lance', conteudo: html`      ${mostrarFinal
        ? html`<section aria-labelledby="titulo-lances"><h2 id="titulo-lances" class="secao">Lance a lance</h2>
            <ol class="lances">${r.lances.map(
              (l, i) => html`<li><button type="button" class="lance tipo-${l.tipo.toLowerCase()}" data-indice="${i}">
                <span class="min">${l.minuto}'</span><span class="chip${l.falta?.cartao ? ` cartao-${l.falta.cartao.toLowerCase()}` : ''}">${l.falta?.cartao === 'VERMELHO' ? 'Vermelho' : l.falta?.cartao === 'AMARELO' ? 'Amarelo' : ROTULO[l.tipo]}</span>
                <span class="txt">${textoDoLance(r, nomes, i)}</span><span class="sig">${IDENTIDADE[r.times[l.ataque]].sigla}</span>
              </button></li>`,
            )}</ol></section>
            ${r.penaltis && timeline?.disputa
              ? html`<section aria-labelledby="titulo-pen"><h2 id="titulo-pen" class="secao">Disputa de pênaltis <small>${curto(r.times.mandante)} ${r.penaltis.placar.mandante} × ${r.penaltis.placar.visitante} ${curto(r.times.visitante)}</small></h2>
                  <ol class="lances cobrancas">${r.penaltis.cobrancas.map((c, k) => {
                    const res = resultadoDaCobranca(timeline.disputa!, k, r.seed);
                    const quem = nomes[c.cobrador.lado][c.cobrador.indice] ?? 'a Base';
                    const goleiro = nomes[c.goleiro.lado][c.goleiro.indice] ?? 'a Base';
                    return html`<li><button type="button" class="lance cobranca tipo-${res === 'GOL' ? 'gol' : 'perdeu'}" data-cobranca="${k}">
                      <span class="min">${k + 1}ª</span><span class="chip">${res === 'GOL' ? 'Gol' : res === 'DEFESA' ? 'Defesa' : 'Fora'}</span>
                      <span class="txt">${maiuscula(res === 'GOL' ? `${quem} converte` : res === 'DEFESA' ? `${goleiro} pega a cobrança de ${quem}` : `${quem} manda para fora`)}</span>
                      <span class="sig">${IDENTIDADE[r.times[c.lado]].sigla}</span>
                    </button></li>`;
                  })}</ol></section>`
              : ''}`
        : ''}` },
      ])}
    </article>`.s;

  ligarPalpite(main);
  ligarNumerosDosJogadores(main);
  if (!timeline || s === 'AGENDADA') {
    if (s === 'AGENDADA') {
      // Atualiza quando sair a escalação (Corte) e quando a bola rolar.
      const corte = Date.parse(p.apito) - CORTE_MIN * 60_000;
      const espera = (p.escalacoes ? Date.parse(p.apito) : corte + 60_000) - Date.now();
      const id = espera > 0 && espera < 2 ** 31 - 1 ? setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), espera + 1000) : 0;
      return () => clearTimeout(id);
    }
    return;
  }
  const caixa = main.querySelector<HTMLElement>('.transmissao')!;
  const elPlacar = { mandante: main.querySelector('[data-placar="mandante"]'), visitante: main.querySelector('[data-placar="visitante"]') };
  const elMinuto = main.querySelector('[data-minuto]');
  const elPen = main.querySelector<HTMLElement>('[data-penaltis]');
  const elDesfecho = s === 'AO_VIVO' ? main.querySelector<HTMLElement>('[data-desfecho]') : null;
  const botoes = [...main.querySelectorAll<HTMLButtonElement>('.lance')];
  const cursor = main.querySelector<HTMLElement>('[data-cursor]');
  const tx = transmitir(caixa, p, timeline, {
    aoVivo: s === 'AO_VIVO',
    aoMudar(t) {
      if (elPlacar.mandante) {
        const pl = timeline.placarEm(t);
        elPlacar.mandante.textContent = String(pl.mandante);
        elPlacar.visitante!.textContent = String(pl.visitante);
      }
      if (elMinuto) elMinuto.textContent = t > timeline.duracaoDoJogo ? 'pênaltis' : timeline.pausaEm(t) ? (timeline.pausaEm(t)!.tipo === 'INTERVALO' ? 'intervalo' : 'prorrogação') : `${Math.floor(timeline.minutoEm(t))}'`;
      // Mata-mata (ADR-0048): no apito final do Ao Vivo aparece quem foi pra Final ou o campeão.
      if (elDesfecho) elDesfecho.hidden = t < timeline.duracao;
      if (elPen && timeline.disputa) {
        const e = timeline.estado(t).penaltis;
        elPen.hidden = !e;
        if (e) elPen.textContent = `pênaltis ${e.placar.mandante}–${e.placar.visitante}`;
      }
      for (const b of botoes) b.classList.toggle('futuro', t < timeline.instanteDoLance(Number(b.dataset.indice)));
      if (cursor) cursor.style.left = `${Math.min(100, (timeline.minutoEm(t) / timeline.tempos.at(-1)!.minutoAte) * 100).toFixed(2)}%`;
    },
  });
  ligarVisao(caixa, tx);
  // No fim do Ao Vivo a página vira a da Partida encerrada (placar, Notas, lance a lance).
  const sala = s === 'AO_VIVO' ? entrarNaSala(main, p.id) : null;
  const fimDoAoVivo = s === 'AO_VIVO' ? setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), Date.parse(p.apito) + duracaoAoVivoDaPartidaMs(p) - Date.now() + 500) : 0;
  for (const b of botoes) {
    b.addEventListener('click', () => {
      tx.irPara(Math.max(0, timeline.instanteDoLance(Number(b.dataset.indice)) - 20));
      // No celular, o lance mora noutra subaba: volta para o campo.
      const grupo = b.closest('.subabas');
      if (grupo) mostrarAba(grupo, 'jogo');
      caixa.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
  }
  for (const b of main.querySelectorAll<HTMLButtonElement>('[data-cobranca]')) {
    b.addEventListener('click', () => {
      tx.irPara(Math.max(0, timeline.instanteDaCobranca(Number(b.dataset.cobranca)) - 60));
      const grupo = b.closest('.subabas');
      if (grupo) mostrarAba(grupo, 'jogo');
      caixa.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
  }
  return () => {
    tx.parar();
    sala?.fechar();
    clearTimeout(fimDoAoVivo);
  };
};
