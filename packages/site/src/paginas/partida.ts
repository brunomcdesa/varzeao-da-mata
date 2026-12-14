/** Partida: escalações a partir do Corte, transmissão ao vivo ou replay, lances e Notas. */
import { IDENTIDADE, NOME_DO_PERFIL_DO_JUIZ, TAMANHO_ESCALACAO, duracaoAoVivoDaPartidaMs, forcaDaEscalacao, nomeDaEtapa, type EscalacaoPublica, type PartidaPublica } from '@liga/shared';
import type { Desempenho, Lado, ResultadoPartida, SlotRef } from '@liga/sim';
import { contagem, diaLongo, hora, jogadores, partida, situacaoAgora } from '../dados.js';
import { narradorDa, ocupanteNoLance, resultadoDaCobranca, todosDaEscalacao } from '@liga/renderer';
import { montarTimeline, transmitir } from '../transmissao.js';
import { desfechoDoMataMata } from '../mataMata.js';
import { REACOES, entrarNaSala } from '../reacoes.js';
import { enviarEscolhaDoVinculo, jogadorVinculado } from '../meuPersonagem.js';
import type { Timeline } from '@liga/renderer';
import { bonecoImg, campinho, curto, duelaDeForcas, escudoImg, html, jogadorLink, nota, NOME_DA_POSICAO, rotuloClassico, type Html, comCamisa, comFaixa, cartaozinho } from '../ui.js';
import type { Pagina } from './tipos.js';
import { abas, mostrarAba } from '../abas.js';
import { barraDaChance } from './comum.js';
import { numerosDoJogo } from './numerosDoJogo.js';

const CORTE_MIN = 30;

/**
 * Linha do tempo do Replay: a pressão de cada Time a cada 10 minutos (quantos lances de ataque)
 * e os marcos (gols, escanteios, contra-ataques e cartões). Clicar num marco pula o Replay.
 */
function linhaDoTempo(r: ResultadoPartida, timeline: Timeline): Html {
  const cor = { mandante: IDENTIDADE[r.times.mandante].primaria, visitante: IDENTIDADE[r.times.visitante].primaria };
  const faixas = Array.from({ length: 9 }, (_, k) => ({ mandante: 0, visitante: 0, k }));
  for (const l of r.lances) faixas[Math.min(8, Math.floor((l.minuto - 1) / 10))]![l.ataque]++;
  const maior = Math.max(1, ...faixas.flatMap((f) => [f.mandante, f.visitante]));
  const marcos = r.lances.flatMap((l, i) => {
    const tipo = l.tipo === 'GOL' ? 'gol' : l.falta?.cartao === 'VERMELHO' ? 'vermelho' : l.falta?.cartao === 'AMARELO' ? 'amarelo' : l.bolaParada === 'ESCANTEIO' ? 'escanteio' : l.contraAtaque ? 'contra' : null;
    if (!tipo) return [];
    const nome = { gol: 'Gol', vermelho: 'Cartão vermelho', amarelo: 'Cartão amarelo', escanteio: 'Escanteio', contra: 'Contra-ataque' }[tipo];
    const x = Math.min(100, (timeline.instanteDoLance(i) / timeline.duracaoDoJogo) * 100);
    return [html`<button type="button" class="lance marco marco-${tipo} ${l.ataque}" data-indice="${i}" style="left:${x.toFixed(2)}%;--cor:${cor[l.ataque]}" title="${l.minuto}' ${nome} ${curto(r.times[l.ataque])}" aria-label="${l.minuto} minutos: ${nome} do ${curto(r.times[l.ataque])}"></button>`];
  });
  return html`<section class="linha-do-tempo" aria-labelledby="titulo-ldt">
    <h2 id="titulo-ldt" class="secao">Linha do tempo</h2>
    <div class="ldt">
      <div class="ldt-pressao mandante" aria-hidden="true">${faixas.map((f) => html`<span style="height:${Math.round((f.mandante / maior) * 100)}%;background:${cor.mandante}"></span>`)}</div>
      <div class="ldt-eixo"><span class="ldt-cursor" data-cursor></span>${marcos}</div>
      <div class="ldt-pressao visitante" aria-hidden="true">${faixas.map((f) => html`<span style="height:${Math.round((f.visitante / maior) * 100)}%;background:${cor.visitante}"></span>`)}</div>
      <div class="ldt-minutos" aria-hidden="true"><span>0'</span><span>45'</span><span>90'</span></div>
    </div>
    <p class="legenda">Barras: lances de ataque a cada 10 minutos (${curto(r.times.mandante)} em cima, ${curto(r.times.visitante)} embaixo). ● gol · ⚑ escanteio · » contra-ataque · ▮ cartão. Toque num marco para ver o lance.</p>
  </section>`;
}

/** Técnico e Marcação individual da cartela (ADRs 0111 e 0112). */
interface ExtrasDaCartela {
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
  const doReserva = (jogadorId: string | null): Desempenho | undefined => (jogadorId ? r?.desempenhos.find((d) => d.slot.lado === lado && d.jogadorId === jogadorId && d.substituicao === 'ENTROU') : undefined);
  const titularDoLugar = (lugar: number) => e.jogadores.find((j) => j.lugar === lugar);
  const linhaDoBanco = (j: NonNullable<EscalacaoPublica['banco']>[number]): Html => {
    const d = doReserva(j.jogadorId);
    const saiu = d ? titularDoLugar(d.slot.indice) : undefined;
    const delta = d ? d.ovrDepois - d.ovrAntes : 0;
    return html`<li class="${d ? 'entrou' : 'nao-entrou'}">
      ${bonecoImg(e.time, j.posicao, j.username, 2)}
      <span class="pos" title="${NOME_DA_POSICAO[j.posicao]}">${j.posicao}</span>
      <span class="quem">${comCamisa(jogadorLink(j.jogadorId, j.username, j.apelido), j.jogadorId ? camisas.get(j.jogadorId) : null)}${j.pendurado ? html`<small class="pendurado-tag" title="Se levar amarelo, fica fora do próximo jogo">${cartaozinho('amarelo')}pendurado</small>` : ''}
        <small class="troca">${d ? html`<span class="sobe">▲</span> entrou no intervalo${saiu ? `, no lugar de ${saiu.apelido || (saiu.username ? `@${saiu.username}` : 'Base')}` : ''}${d.posicaoDeOrigem ? ` (jogou de ${NOME_DA_POSICAO[d.posicao].toLowerCase()})` : ''}` : r ? 'não entrou' : 'no Banco'}</small></span>
      ${d && (d.gols || d.assistencias) ? html`<span class="feitos">${'●'.repeat(d.gols)}${d.assistencias ? html`<small>+${d.assistencias} assist.</small>` : ''}</span>` : html`<span class="feitos"></span>`}
      <span class="ovr" title="OVR antes do jogo">${j.ovr}${d && delta ? html`<small class="${delta > 0 ? 'sobe' : 'desce'}">${delta > 0 ? '▲' : '▼'}${Math.abs(delta)}</small>` : ''}</span>
      ${d ? html`<span class="nota-chip" title="Nota da Partida">${nota(d.nota)}</span>` : html`<span></span>`}
    </li>`;
  };
  return html`<section class="escalacao placa" aria-labelledby="esc-${lado}">
    <h3 id="esc-${lado}">${escudoImg(e.time, 1.5)} ${curto(e.time)}</h3>
    ${x.tecnico ? html`<p class="tecnico-da-escalacao"><span>Técnico</span> <strong>${x.tecnico.apelido ?? `@${x.tecnico.nome}`}</strong></p>` : ''}
    ${marcador && alvo ? html`<p class="marcacao-da-escalacao"><span>Marcação</span> ${NOME_DA_POSICAO[marcador.posicao].toLowerCase()} ${nomeDe(marcador)} em cima do ${NOME_DA_POSICAO[alvo.posicao].toLowerCase()} ${nomeDe(alvo)}</p>` : ''}
    <ol>${[...e.jogadores]
      .sort((a, b) => a.lugar - b.lugar)
      .map((j) => {
        const d = desempenho(j.lugar);
        const delta = d ? d.ovrDepois - d.ovrAntes : 0;
        return html`<li>
          ${bonecoImg(e.time, j.posicao, j.username, 2)}
          <span class="pos" title="${NOME_DA_POSICAO[j.posicao]}">${j.posicao}</span>
          <span class="quem">${comFaixa(comCamisa(jogadorLink(j.jogadorId, j.username, j.apelido), j.jogadorId ? camisas.get(j.jogadorId) : null), j.capitao)}${j.fixado ? html`<small class="fixado-tag" title="Titular fixado pelo Técnico">fixo</small>` : ''}${j.pendurado ? html`<small class="pendurado-tag" title="Se levar amarelo, fica fora do próximo jogo">${cartaozinho('amarelo')}pendurado</small>` : ''}${d?.substituicao === 'SAIU' ? html`<small class="troca"><span class="desce">▼</span> saiu no intervalo</small>` : ''}</span>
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

function textoDoLance(r: ResultadoPartida, nomes: Record<Lado, (string | null)[]>, i: number): string {
  const l = r.lances[i]!;
  // Substituição (ADR-0061): no 2º tempo, o lugar pode ser do reserva que entrou.
  const n = (s: SlotRef | undefined) => (s ? (nomes[s.lado][ocupanteNoLance(r, TAMANHO_ESCALACAO, s.lado, s.indice, i)] ?? 'a Base') : '');
  const de = (s: SlotRef | undefined) => (n(s) === 'a Base' ? 'da Base' : `de ${n(s)}`);
  const inicio = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const driblou = l.drible && l.marcador ? `, depois de driblar ${n(l.marcador) === 'a Base' ? 'o zagueiro da Base' : n(l.marcador)}` : '';
  if (l.bolaParada === 'ESCANTEIO') {
    switch (l.tipo) {
      case 'GOL':
        return `Gol de cabeça ${de(l.finalizador)}, escanteio cobrado ${n(l.criador) === 'a Base' ? 'pela Base' : `por ${n(l.criador)}`}`;
      case 'DEFESA':
        return inicio(`escanteio: ${n(l.defensor)} defende a cabeçada ${de(l.finalizador)}`);
      case 'FORA':
        return inicio(`escanteio: ${n(l.finalizador)} cabeceia para fora`);
      default:
        return inicio(`escanteio: ${n(l.defensor)} afasta de cabeça`);
    }
  }
  // Temporada 2 (ADR-0024): a falta e as cobranças. Partidas da T1 nunca têm esses lances.
  if (l.tipo === 'FALTA' && l.falta) {
    const onde = l.falta.local === 'AREA' ? 'na área: pênalti' : l.falta.local === 'ENTRADA' ? 'na entrada da área' : 'no meio do caminho';
    const cartao = l.falta.cartao === 'VERMELHO' ? (l.falta.segundoAmarelo ? ', segundo amarelo e expulsão' : ', vermelho direto') : l.falta.cartao === 'AMARELO' ? ', cartão amarelo' : '';
    const vitima = n(l.finalizador ?? l.criador);
    return inicio(`falta ${de(l.falta.autor)} ${vitima === 'a Base' ? 'na Base' : `em ${vitima}`} ${onde}${cartao}`);
  }
  if (l.bolaParada === 'PENALTI') {
    const canto = l.canto ? ` (bateu no canto ${l.canto.cobrador === 'ESQUERDA' ? 'esquerdo' : l.canto.cobrador === 'DIREITA' ? 'direito' : 'do meio'})` : '';
    if (l.tipo === 'GOL') return `Gol de pênalti ${de(l.finalizador)}${canto}`;
    if (l.tipo === 'DEFESA') return inicio(`${n(l.defensor)} pega o pênalti ${de(l.finalizador)}${canto}`);
    return inicio(`${n(l.finalizador)} manda o pênalti para fora`);
  }
  if (l.bolaParada === 'FALTA_DIRETA') {
    if (l.tipo === 'GOL') return `Gol de falta ${de(l.finalizador)}, por cima da barreira`;
    if (l.tipo === 'BLOQUEIO' || l.barreira) return inicio(`a barreira para a cobrança ${de(l.finalizador)}`);
    if (l.tipo === 'DEFESA') return inicio(`${n(l.defensor)} defende a cobrança de falta ${de(l.finalizador)}`);
    return inicio(`${n(l.finalizador)} cobra a falta para fora`);
  }
  if (l.bolaParada === 'FALTA_CRUZADA' || l.bolaParada === 'FALTA_CURTA') {
    const jogada = l.bolaParada === 'FALTA_CRUZADA' ? `falta cruzada ${n(l.criador) === 'a Base' ? 'pela Base' : `por ${n(l.criador)}`}` : `falta ensaiada, toque curto ${de(l.criador)}`;
    if (l.tipo === 'GOL') return `Gol ${de(l.finalizador)} na ${jogada}`;
    if (l.tipo === 'DEFESA') return inicio(`${jogada}: ${n(l.defensor)} defende o chute ${de(l.finalizador)}`);
    if (l.tipo === 'FORA') return inicio(`${jogada}: ${n(l.finalizador)} manda para fora`);
    return inicio(`${jogada}: ${n(l.defensor)} corta`);
  }
  const doLateral = l.bolaParada === 'LATERAL' ? ' (começou num lateral)' : l.contraAtaque ? (l.contraAtaque.recomposto ? ' (contra-ataque)' : ' (contra-ataque com a defesa aberta)') : '';
  switch (l.tipo) {
    case 'GOL':
      return (n(l.criador) !== n(l.finalizador) || n(l.criador) === 'a Base' ? `Gol ${de(l.finalizador)}, passe ${de(l.criador)}` : `Gol ${de(l.finalizador)}`) + driblou + doLateral;
    case 'DEFESA':
      return inicio(`${n(l.defensor)} defende o chute ${de(l.finalizador)}`) + driblou;
    case 'FORA':
      return inicio(`${n(l.finalizador)} manda para fora`) + driblou;
    case 'BLOQUEIO':
      return inicio(`${n(l.defensor)} bloqueia o chute ${de(l.finalizador)}`);
    case 'DESARME':
      return l.drible && l.finalizador
        ? inicio(`${n(l.finalizador)} tenta o drible e ${n(l.defensor)} desarma`)
        : inicio(`${n(l.defensor)} desarma ${n(l.criador)}`);
    default:
      return '';
  }
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const ROTULO: Record<string, string> = { GOL: 'Gol', DEFESA: 'Defesa', BLOQUEIO: 'Bloqueio', FORA: 'Fora', DESARME: 'Desarme', FALTA: 'Falta' };

export const paginaPartida: Pagina = async (main, [idTexto]) => {
  const id = Number(idTexto);
  const [p, todos] = await Promise.all([partida(id, true), jogadores().catch(() => [])]);
  const camisas = new Map(todos.filter((j) => j.numero).map((j) => [j.id, j.numero!]));
  if (!p) {
    main.innerHTML = html`<section class="placa vazio"><h1>Partida não encontrada</h1><p>Ela ainda não foi escalada ou não existe. <a href="#/jogos">Ver todos os jogos</a>.</p></section>`.s;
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
        ${p.chance ? barraDaChance(p.mandante, p.visitante, p.chance) : ''}
      </header>

      ${abas('partida', [
        { id: 'jogo', rotulo: s === 'AO_VIVO' ? 'Ao Vivo' : s === 'AGENDADA' ? 'Palpite' : 'Replay', conteudo: html`      ${timeline && s !== 'AGENDADA'
        ? html`<section class="transmissao" aria-label="${s === 'AO_VIVO' ? 'Transmissão ao vivo' : 'Replay'}">
            ${s === 'AO_VIVO' ? html`<div class="campo-ao-vivo"><canvas width="540" height="960"></canvas></div>` : html`<canvas width="540" height="960"></canvas>`}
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
              : html`<p class="legenda">Ao vivo no tempo da Liga: 90 minutos em 4 e meio. Não dá para adiantar.</p>`}
            ${p.narracao
              ? html`<p><button type="button" class="botao" data-acao="narracao" aria-pressed="false">🔊 Ligar narração</button> <span class="legenda">Narração: ${p.resultado ? narradorDa((p.resultado as { seed: number }).seed).nome : ''}</span></p>`
              : ''}
            ${p.video ? html`<p><a class="botao secundario" href="${p.video}" rel="noopener">Melhores momentos (Reels)</a></p>` : ''}
          </section>`
        : ''}
      ${mostrarFinal && timeline ? linhaDoTempo(r, timeline) : ''}
      ${mostrarFinal && p.estatisticas ? numerosDoJogo(r) : ''}
      ${p.palpite && Date.now() < Date.parse(p.apito) - CORTE_MIN * 60_000 && jogadorVinculado()
        ? html`<section class="placa palpite" aria-labelledby="titulo-palpite">
            <h2 id="titulo-palpite" class="secao">Seu Palpite <small>até o Corte</small></h2>
            <form class="form-palpite" data-partida="${p.id}">
              <label><span>${curto(p.mandante)}</span><input type="number" name="mandante" min="0" max="20" value="${meuPalpite(p.id)?.mandante ?? ''}" required inputmode="numeric" /></label>
              <span aria-hidden="true">×</span>
              <label><span>${curto(p.visitante)}</span><input type="number" name="visitante" min="0" max="20" value="${meuPalpite(p.id)?.visitante ?? ''}" required inputmode="numeric" /></label>
              <button type="submit" class="botao">Palpitar</button>
            </form>
            <p class="legenda">Resultado certo vale 2 Moedas; placar exato, 5. Até 10 Moedas de Palpite por dia.</p>
            <p class="estado-escolha" role="status" aria-live="polite"></p>
          </section>`
        : ''}` },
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
            )}
            <div class="escalacoes">${escalacao(p.escalacoes.mandante, 'mandante', mostrarFinal ? r : null, camisas, { tecnico: p.tecnicos?.mandante, marcacao: p.marcacoes?.mandante, rival: p.escalacoes.visitante })}${escalacao(p.escalacoes.visitante, 'visitante', mostrarFinal ? r : null, camisas, { tecnico: p.tecnicos?.visitante, marcacao: p.marcacoes?.visitante, rival: p.escalacoes.mandante })}</div>
            ${p.juiz ? html`<p class="juiz-da-partida juiz-${p.juiz.toLowerCase()}">Juiz: <strong>${NOME_DO_PERFIL_DO_JUIZ[p.juiz]}</strong> <small>${p.juiz === 'RIGOROSO' ? 'marca mais faltas e dá mais cartões' : p.juiz === 'DEIXA_JOGAR' ? 'deixa o jogo correr: menos faltas e cartões' : 'arbitragem normal'}</small></p>` : ''}
            ${mostrarFinal ? html`<p class="legenda">● gol · ▲▼ OVR depois do jogo · Nota de 0 a 10, comparada ao que se espera do OVR.</p>` : html`<p class="legenda">OVR antes do jogo. Vaga sem inscrito é completada pela Base (OVR 55).</p>`}`
        : html`<section class="placa vazio"><p>A escalação sai no Corte, ${CORTE_MIN} minutos antes do apito: quem tem menos jogos entra primeiro.</p></section>`}` },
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
      if (elMinuto) elMinuto.textContent = t > timeline.duracaoDoJogo ? 'pênaltis' : `${Math.min(90, Math.floor(t / timeline.segundosPorMinuto))}'`;
      // Mata-mata (ADR-0048): no apito final do Ao Vivo aparece quem foi pra Final ou o campeão.
      if (elDesfecho) elDesfecho.hidden = t < timeline.duracao;
      if (elPen && timeline.disputa) {
        const e = timeline.estado(t).penaltis;
        elPen.hidden = !e;
        if (e) elPen.textContent = `pênaltis ${e.placar.mandante}–${e.placar.visitante}`;
      }
      for (const b of botoes) b.classList.toggle('futuro', t < timeline.instanteDoLance(Number(b.dataset.indice)));
      if (cursor) cursor.style.left = `${Math.min(100, (t / timeline.duracaoDoJogo) * 100).toFixed(2)}%`;
    },
  });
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

/** O último Palpite deste navegador em cada Partida (para o formulário já vir preenchido). */
const CHAVE_PALPITES = 'varzeao:palpites';
function meuPalpite(partidaId: number): { mandante: number; visitante: number } | null {
  try {
    return (JSON.parse(localStorage.getItem(CHAVE_PALPITES) ?? '{}') as Record<string, { mandante: number; visitante: number }>)[partidaId] ?? null;
  } catch {
    return null;
  }
}
function guardarPalpite(partidaId: number, x: { mandante: number; visitante: number }): void {
  try {
    const todos = JSON.parse(localStorage.getItem(CHAVE_PALPITES) ?? '{}') as Record<string, unknown>;
    todos[partidaId] = x;
    localStorage.setItem(CHAVE_PALPITES, JSON.stringify(todos));
  } catch {
    /* sem armazenamento: o Palpite vale do mesmo jeito */
  }
}

/** Palpite (ADR-0089): vai pela borda como escolha do site, "partida:mandante-visitante". */
export function ligarPalpite(raiz: HTMLElement): void {
  const form = raiz.querySelector<HTMLFormElement>('.form-palpite');
  if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const dados = new FormData(form);
    const x = { mandante: Number(dados.get('mandante')), visitante: Number(dados.get('visitante')) };
    const estado = form.parentElement!.querySelector<HTMLElement>('.estado-escolha')!;
    estado.textContent = 'Enviando...';
    estado.className = 'estado-escolha';
    void enviarEscolhaDoVinculo('PALPITE', `${form.dataset.partida}:${x.mandante}-${x.visitante}`).then((r) => {
      if (r.ok) guardarPalpite(Number(form.dataset.partida), x);
      estado.textContent = r.mensagem;
      estado.className = `estado-escolha ${r.ok ? 'sucesso' : 'erro'}`;
    });
  });
}
