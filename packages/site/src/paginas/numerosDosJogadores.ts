import { estatisticasDaPartida, type EscalacaoPublica, type PartidaPublica, type TimeId } from '@liga/shared';
import { ocupanteNoLance, titularesDoResultado, todosDaEscalacao } from '@liga/renderer';
import type { Desempenho, Lado, ResultadoPartida } from '@liga/sim';
import { bonecoImg, cartaozinho, comCamisa, curto, escudoImg, html, jogadorLink, nota, NOME_DA_POSICAO, type Html } from '../ui.js';
import { quandoTrocou, trocaDeEntrada, trocaDeSaida } from '../trocaNoJogo.js';

/** As contas que só existem nas Partidas de onze (a partir da T4). */
type DesempenhoDeOnze = Desempenho & { corridas?: number; cruzamentos?: number; possesGanhas?: number };

export interface NumerosDoJogador {
  d: DesempenhoDeOnze;
  chutes: number;
  noGol: number;
}

/** Um Jogador da Base não tem id: vale o lugar dele em campo. */
const chave = (jogadorId: string | null, lugar: number) => jogadorId ?? `base-${lugar}`;

/** Os que jogaram de um lado, da maior Nota para a menor, com os chutes contados pelos lances. */
export function numerosPorJogador(r: ResultadoPartida, e: EscalacaoPublica, lado: Lado): NumerosDoJogador[] {
  const elenco = todosDaEscalacao(e);
  const titulares = titularesDoResultado(r, lado);
  const chutes = new Map<string, { chutes: number; noGol: number }>();
  r.lances.forEach((l, i) => {
    if (l.ataque !== lado || !l.finalizador) return;
    // A mesma regra dos Números do jogo (ADR-0158), para a soma bater com a do Time.
    const conta = estatisticasDaPartida([l])[lado];
    if (!conta.chutes) return;
    // O lance aponta o lugar em campo: depois de uma troca, ele é do reserva (ADR-0061).
    const k = chave(elenco[ocupanteNoLance(r, titulares, lado, l.finalizador.indice, i)]?.jogadorId ?? null, l.finalizador.indice);
    const antes = chutes.get(k) ?? { chutes: 0, noGol: 0 };
    chutes.set(k, { chutes: antes.chutes + conta.chutes, noGol: antes.noGol + conta.noGol });
  });
  return r.desempenhos
    .filter((d) => d.slot.lado === lado)
    .map((d) => ({ d, ...(chutes.get(chave(d.jogadorId, d.slot.indice)) ?? { chutes: 0, noGol: 0 }) }))
    .sort((a, b) => b.d.nota - a.d.nota || b.d.gols - a.d.gols || a.d.slot.indice - b.d.slot.indice);
}

const conta = (n: number | undefined, um: string, varios: string): string[] => (n ? [`${n} ${n === 1 ? um : varios}`] : []);

/** O que o Jogador fez, em palavras; o que ficou em zero não aparece. */
export function feitosDoJogador({ d, chutes, noGol }: NumerosDoJogador): string[] {
  return [
    ...conta(d.gols, 'gol', 'gols'),
    ...conta(d.assistencias, 'assistência', 'assistências'),
    ...conta(d.defesas, 'defesa', 'defesas'),
    ...(d.posicao === 'GOL' ? conta(d.golsSofridos, 'gol sofrido', 'gols sofridos') : []),
    ...conta(chutes, 'chute', 'chutes').map((t) => (noGol ? `${t} (${noGol} no gol)` : t)),
    ...conta(d.dribles, 'drible', 'dribles'),
    ...conta(d.cruzamentos, 'cruzamento', 'cruzamentos'),
    ...conta(d.desarmes, 'desarme', 'desarmes'),
    ...conta(d.bloqueios, 'bloqueio', 'bloqueios'),
    ...conta(d.possesGanhas, 'posse ganha', 'posses ganhas'),
    ...conta(d.corridas, 'corrida ganha', 'corridas ganhas'),
    ...conta(d.faltas, 'falta', 'faltas'),
  ];
}

type Escalacoes = NonNullable<PartidaPublica['escalacoes']>;

/** O Time que abre no celular: o de quem está vinculado (o do jogo; senão, o atual) ou o mandante. */
export function ladoInicial(escalacoes: Escalacoes, eu: string | null, timeAtual?: TimeId): Lado {
  const jogou = (lado: Lado) => !!eu && todosDaEscalacao(escalacoes[lado]).some((j) => j.jogadorId === eu);
  if (jogou('mandante')) return 'mandante';
  return jogou('visitante') || (!!eu && timeAtual === escalacoes.visitante.time) ? 'visitante' : 'mandante';
}

/** Números dos Jogadores (a partir da T4): a Nota e o que cada um fez, com a Partida encerrada. */
export function numerosDosJogadores(r: ResultadoPartida, escalacoes: Escalacoes, camisas: Map<string, number>, eu: string | null = null, aberto: Lado = 'mandante'): Html {
  const doTime = (lado: Lado): Html => {
    const e = escalacoes[lado];
    const nomes = new Map(todosDaEscalacao(e).flatMap((j) => (j.jogadorId ? [[j.jogadorId, j] as const] : [])));
    return html`<section class="placa jogadores-do-jogo" data-lado="${lado}" aria-labelledby="num-${lado}">
      <h3 id="num-${lado}">${escudoImg(e.time, 1.5)} ${curto(e.time)}</h3>
      <ol>${numerosPorJogador(r, e, lado).map((n) => {
        const { d } = n;
        const j = d.jogadorId ? nomes.get(d.jogadorId) : undefined;
        const feitos = feitosDoJogador(n);
        const entrada = trocaDeEntrada(r, lado, d.jogadorId);
        const saida = trocaDeSaida(r, lado, d.jogadorId, d.slot.indice);
        const souEu = eu !== null && d.jogadorId === eu;
        return html`<li class="${souEu ? 'sou-eu' : ''}">
          ${bonecoImg(e.time, d.posicao, j?.username ?? null, 2)}
          <span class="pos" title="${NOME_DA_POSICAO[d.posicao]}">${d.posicao}</span>
          <div class="quem">
            <p class="nome">${comCamisa(jogadorLink(d.jogadorId, j?.username ?? null, j?.apelido), d.jogadorId ? camisas.get(d.jogadorId) : null)}${d.amarelos ? html`<span role="img" aria-label="Levou amarelo">${cartaozinho('amarelo')}</span>` : ''}${d.expulso ? html`<span role="img" aria-label="Expulso">${cartaozinho('vermelho')}</span>` : ''}${souEu ? html`<span class="selo-voce">você</span>` : ''}${entrada ? html`<small><span class="sobe">▲</span> entrou ${quandoTrocou(entrada)}</small>` : ''}${saida ? html`<small><span class="desce">▼</span> saiu ${quandoTrocou(saida)}</small>` : ''}</p>
            ${feitos.length ? html`<ul class="feitos-do-jogo">${feitos.map((f, k) => html`<li class="${k === 0 && d.gols ? 'gol' : ''}">${f}</li>`)}</ul>` : html`<p class="sem-feitos">Sem números neste jogo</p>`}
          </div>
          <span class="nota-chip" title="Nota da Partida">${nota(d.nota)}</span>
        </li>`;
      })}</ol>
    </section>`;
  };
  return html`<section aria-labelledby="titulo-num-jogadores">
    <h2 id="titulo-num-jogadores" class="secao">Números dos Jogadores <small>da maior Nota para a menor</small></h2>
    <div class="escolha-do-time" role="group" aria-label="Time">${(['mandante', 'visitante'] as const).map(
      (lado) => html`<button type="button" data-ver-lado="${lado}" aria-pressed="${String(lado === aberto)}">${escudoImg(escalacoes[lado].time, 1)} ${curto(escalacoes[lado].time)}</button>`,
    )}</div>
    <div class="escalacoes times-do-jogo" data-aberto="${aberto}">${doTime('mandante')}${doTime('visitante')}</div>
    <p class="legenda">Sem contar a disputa de pênaltis. Posse ganha: a bola disputada no meio. Corrida ganha: a disputa na velocidade.</p>
  </section>`;
}

/** No celular aparece um Time de cada vez; no computador os botões somem e ficam os dois. */
export function ligarNumerosDosJogadores(raiz: HTMLElement): void {
  const times = raiz.querySelector<HTMLElement>('.times-do-jogo');
  const botoes = [...raiz.querySelectorAll<HTMLButtonElement>('[data-ver-lado]')];
  if (!times) return;
  for (const b of botoes) {
    b.addEventListener('click', () => {
      times.dataset.aberto = b.dataset.verLado!;
      for (const x of botoes) x.setAttribute('aria-pressed', String(x === b));
    });
  }
}
