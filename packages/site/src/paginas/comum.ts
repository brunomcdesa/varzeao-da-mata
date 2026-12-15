/** Blocos usados em várias páginas: linha de Partida, tabela, chamadas para comentar. */
import { IDENTIDADE, TIMES_QUE_TROCAM_DE_SERIE, type ChanceDaPartida, faixaDoOvrInicialDaLiga, etapaDa, nomeDaEtapa, type LigaPublica, type LinhaTabelaPublica, type PartidaNoCalendario, type Serie, type TimeId } from '@liga/shared';
import { INSTAGRAM, contagem, diaCurto, hora, situacaoAgora, timesAtivos } from '../dados.js';
import { curto, escudoImg, formaHtml, html, rotuloClassico, taca, type Html } from '../ui.js';
import type { CorridosDaSerie } from '../corridos.js';

/**
 * Chance de vitória (ADR-0142): barra Mandante / Empate / Visitante com as cores dos Times. Na
 * versão compacta (lista de Jogos), só os números; na página da Partida, com os nomes.
 */
export function barraDaChance(mandante: TimeId, visitante: TimeId, c: ChanceDaPartida, o: { compacta?: boolean } = {}): Html {
  const parte = (lado: 'mandante' | 'empate' | 'visitante', cor: string, rotulo: string) =>
    c[lado] > 0 ? html`<span class="chance-${lado}" style="flex-grow:${c[lado]};--cor:${cor}"><b>${c[lado]}%</b>${o.compacta ? '' : html` <small>${rotulo}</small>`}</span>` : '';
  return html`<span class="chance ${o.compacta ? 'compacta' : ''}" role="img" aria-label="Chance de vitória: ${curto(mandante)} ${c.mandante}%, empate ${c.empate}%, ${curto(visitante)} ${c.visitante}%">
    ${o.compacta ? '' : html`<span class="chance-titulo">Chance de vitória</span>`}
    <span class="chance-barra">${parte('mandante', IDENTIDADE[mandante].primaria, curto(mandante))}${parte('empate', '#B9AE98', 'empate')}${parte('visitante', IDENTIDADE[visitante].primaria, curto(visitante))}</span>
  </span>`;
}

export function linhaDePartida(p: PartidaNoCalendario, o: { comDia?: boolean; destaque?: boolean; vale?: string | null } = {}): Html {
  const s = situacaoAgora(p);
  const classico = rotuloClassico(p.mandante, p.visitante);
  const placar =
    s === 'ENCERRADA' && p.placar
      ? html`<span class="gols">${p.placar.mandante}</span><span class="x">×</span><span class="gols">${p.placar.visitante}</span>`
      : s === 'AO_VIVO'
        ? html`<span class="ao-vivo-selo">Ao vivo</span>`
        : html`<span class="x">×</span>`;
  const penaltis = s === 'ENCERRADA' && p.placar?.penaltis ? html`<span class="penaltis">pênaltis ${p.placar.penaltis.mandante}–${p.placar.penaltis.visitante}</span>` : '';
  const quando = o.comDia ? html`<span class="data">${diaCurto(p.apito)}</span>${hora(p.apito)}` : html`${hora(p.apito)}`;
  return html`<li>
    <a class="partida-linha situacao-${s.toLowerCase()} ${p.classico ? 'classico' : ''} ${o.destaque ? 'em-destaque' : ''}" href="#/partida/${p.id}" ${o.destaque ? 'aria-current="true"' : ''}>
      <span class="quando">${quando}</span>
      <span class="lado mandante"><span class="nome">${curto(p.mandante)}</span>${escudoImg(p.mandante, 1.5)}</span>
      <span class="placar">${placar}${penaltis}</span>
      <span class="lado visitante">${escudoImg(p.visitante, 1.5)}<span class="nome">${curto(p.visitante)}</span></span>
      <span class="extra">${p.amistoso ? html`<span class="etapa amistoso">Amistoso</span>` : p.fase === 'MATA_MATA' ? html`<span class="etapa">${nomeDaEtapa(p.fase, p.rodada, p.copa)}</span>` : o.vale && s !== 'ENCERRADA' ? html`<span class="etapa vale">${o.vale}</span>` : ''}${
        p.fase === 'MATA_MATA' && !p.amistoso && s !== 'ENCERRADA' ? html`<span>empate vai para os pênaltis</span>` : ''
      }${s === 'ENCERRADA' && p.classificado ? html`<span class="avanca">${curto(p.classificado)} ${p.placar?.penaltis ? 'venceu nos pênaltis' : ''}${p.placar?.penaltis ? ', ' : ''}${p.copa ? (p.copa === 'FINAL' ? 'campeão da Copa' : p.copa === 'SEMIFINAL' ? 'na final da Copa' : 'avança') : etapaDa(p.fase, p.rodada) === 'FINAL' ? 'campeão' : 'na final'}</span>` : ''}${classico ? html`<span class="classico-nome">${classico}</span>` : ''}${
        s === 'AGENDADA' ? html`<span class="falta">${p.escalada ? 'Escalação saiu' : contagem(p.apito)}</span>` : ''
      }</span>
      ${p.chance ? barraDaChance(p.mandante, p.visitante, p.chance, { compacta: true }) : ''}
    </a>
  </li>`;
}

/**
 * Tabela da Fase de Liga. `serie`: com Série B, a A marca os 2 últimos (Rebaixamento) e a
 * legenda diz a regra de cada Série (ADR-0017).
 */
export function tabelaDeClassificacao(linhas: LinhaTabelaPublica[], o: { compacta?: boolean; destaque?: string; semLegenda?: boolean; serie?: Serie; caem?: number; classificam?: number; porGrupo?: boolean; corridos?: CorridosDaSerie | null; sobem?: number; forma?: Map<TimeId, ('V' | 'E' | 'D')[]> } = {}): Html {
  // Zona de queda: os 2 últimos da A com Série B (ADR-0017); na T2, os 4 últimos de cada Grupo (ADR-0064).
  const nCaem = o.serie === 'B' ? 0 : (o.caem ?? (o.serie === 'A' ? TIMES_QUE_TROCAM_DE_SERIE : 0));
  const caem = nCaem ? linhas.length - nCaem : Infinity;
  // Pontos corridos (ADR-0187): o 1º leva a taça, os primeiros da B sobem e os últimos da A caem.
  const c = o.corridos;
  const sobem = c && o.serie === 'B' ? (o.sobem ?? 0) : 0;
  const classe = (t: TimeId, i: number) =>
    c
      ? `${i === 0 ? 'ponta' : ''} ${c.campeao === t ? 'campeao' : ''} ${i < sobem ? 'acesso' : ''} ${i === sobem - 1 ? 'fim-do-acesso' : ''}`
      : i < (o.classificam ?? 4)
        ? 'classifica'
        : '';
  return html`<table class="classificacao ${c ? 'corridos' : ''} ${o.compacta ? 'compacta' : ''}">
    <thead><tr>
      <th scope="col" class="pos"><span class="sr">Posição</span></th>
      <th scope="col" class="time">Time</th>
      <th scope="col" title="Pontos">P</th>
      <th scope="col" title="Jogos">J</th>
      ${o.compacta ? '' : html`<th scope="col" title="Vitórias">V</th><th scope="col" title="Empates">E</th><th scope="col" title="Derrotas">D</th><th scope="col" title="Gols pró">GP</th><th scope="col" title="Gols contra">GC</th>`}
      <th scope="col" title="Saldo de gols">SG</th>
      ${o.forma ? html`<th scope="col" class="col-forma" title="Últimos 5 jogos">Forma</th>` : ''}
    </tr></thead>
    <tbody>${linhas.map(
      (l, i) => html`<tr class="${l.time === o.destaque ? 'destaque' : ''} ${classe(l.time, i)} ${i >= caem ? 'rebaixamento' : ''}">
        <td class="pos">${c?.campeao === l.time ? html`${taca(16, 'trofeu')}<span class="sr">Campeão</span>` : i + 1}</td>
        <th scope="row" class="time"><a href="#/time/${l.time}">${escudoImg(l.time, 1)}<span>${curto(l.time)}${o.forma ? formaHtml(o.forma.get(l.time) ?? []) : ''}</span></a></th>
        <td class="pontos">${l.pontos}</td>
        <td>${l.jogos}</td>
        ${o.compacta ? '' : html`<td>${l.vitorias}</td><td>${l.empates}</td><td>${l.derrotas}</td><td>${l.golsPro}</td><td>${l.golsContra}</td>`}
        <td>${l.saldo > 0 ? `+${l.saldo}` : l.saldo}</td>
        ${o.forma ? html`<td class="col-forma">${formaHtml(o.forma.get(l.time) ?? [])}</td>` : ''}
      </tr>`,
    )}</tbody>
  </table>
  ${o.semLegenda
    ? ''
    : c
      ? legendaDosCorridos(o.serie, sobem, nCaem)
    : o.porGrupo
      ? html`<p class="legenda">Os 2 primeiros de cada Grupo vão para as Semifinais (1º de um Grupo × 2º do outro); empate no Mata-mata vai para os pênaltis. Os ${nCaem} últimos de cada Grupo caem para a Série B, que começa na próxima temporada. Desempate na tabela: vitórias, saldo e gols pró.</p>`
    : html`<p class="legenda">Os 4 primeiros vão para o Mata-mata (1º × 4º e 2º × 3º); empate no Mata-mata vai para os pênaltis.${
        o.serie === 'B' ? ' Os 2 finalistas do Mata-mata sobem para a Série A.' : nCaem ? ` Os ${nCaem} últimos caem para a Série B${o.serie ? '' : ', que começa na próxima temporada'}.` : ''
      } Desempate na tabela: vitórias, saldo e gols pró.</p>`}`;
}

/** As cores da tabela e o desempate dos pontos corridos (ADR-0187). */
function legendaDosCorridos(serie: Serie | undefined, sobem: number, caem: number): Html {
  return html`<ul class="zonas">
      <li class="zona-ponta">1º: campeão${serie ? ` da Série ${serie}` : ''}</li>
      ${sobem ? html`<li class="zona-acesso">Os ${sobem} primeiros sobem para a Série A</li>` : ''}
      ${caem ? html`<li class="zona-queda">Os ${caem} últimos caem para a Série B</li>` : ''}
    </ul>
    <p class="legenda">Todos contra todos, ida e volta: não tem Semifinal nem Final. Desempate: vitórias, saldo, gols pró, confronto direto e sorteio.</p>`;
}

import { noMataMata } from '../mataMata.js';

const perfil = () => (INSTAGRAM ? html`<a href="https://www.instagram.com/${INSTAGRAM}/" rel="noopener">@${INSTAGRAM}</a>` : html`nosso Instagram`);

export function comoEntrar(l: LigaPublica): Html {
  // Depois da T1, quem chega sorteia no máximo o Piso da Temporada 1 (ADR-0056).
  const faixa = faixaDoOvrInicialDaLiga(l);
  return html`<section class="placa como-entrar" aria-labelledby="titulo-entrar">
    <h2 id="titulo-entrar">Quer jogar?</h2>
    <p>Comente num post do ${perfil()} o seu Time e a sua posição:</p>
    <p class="comando">ENTRO ONÇA ATACANTE</p>
    <p>Você ganha um OVR entre ${faixa.min} e ${faixa.max} e entra na escalação do seu Time ${noMataMata(l) ? 'na próxima Temporada: quem chega durante o Mata-mata entra no Elenco, mas não joga o Mata-mata' : 'no próximo jogo'}. Joga bem, o OVR sobe.</p>
    <details>
      <summary>Times e apelidos que valem</summary>
      <ul class="times-validos">${timesAtivos(l).map((t) => html`<li>${escudoImg(t, 1)} ${curto(t)}</li>`)}</ul>
      <p>Posições: goleiro, zagueiro, meia ou atacante (GOL, ZAG, MEI, ATA também valem).</p>
    </details>
  </section>`;
}

/** O que se comenta para votar: o número (ADR-0011), ou "A3"/"B3" com duas Séries (ADR-0017). */
export function chamadaDeVoto(rotulo: string | number): Html {
  return html`<span class="comando pequeno">${rotulo}</span>`;
}

export { perfil };
