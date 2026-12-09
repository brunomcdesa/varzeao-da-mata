import { IDENTIDADE, estatisticasDaPartida } from '@liga/shared';
import type { ResultadoPartida } from '@liga/sim';
import { curto, html, type Html } from '../ui.js';

/** Números do jogo (ADR-0157, a partir da T4): chutes, chutes no gol e defesas de cada Time. */
export function numerosDoJogo(r: ResultadoPartida): Html {
  const e = estatisticasDaPartida(r.lances);
  const cor = { mandante: IDENTIDADE[r.times.mandante].primaria, visitante: IDENTIDADE[r.times.visitante].primaria };
  const linhas = [
    { nome: 'Chutes', m: e.mandante.chutes, v: e.visitante.chutes },
    { nome: 'Chutes no gol', m: e.mandante.noGol, v: e.visitante.noGol },
    { nome: 'Defesas do goleiro', m: e.mandante.defesas, v: e.visitante.defesas },
  ];
  const pct = (x: number, maior: number) => Math.round((x / Math.max(1, maior)) * 100);
  return html`<section class="numeros-do-jogo" aria-labelledby="titulo-numeros">
    <h2 id="titulo-numeros" class="secao">Números do jogo <small>${curto(r.times.mandante)} × ${curto(r.times.visitante)}</small></h2>
    <dl class="numeros">${linhas.map((l) => {
      const maior = Math.max(l.m, l.v);
      return html`<div class="numero-linha">
        <dt>${l.nome}</dt>
        <dd class="mandante"><b>${l.m}</b><span class="barra"><span style="width:${pct(l.m, maior)}%;background:${cor.mandante}"></span></span></dd>
        <dd class="visitante"><span class="barra"><span style="width:${pct(l.v, maior)}%;background:${cor.visitante}"></span></span><b>${l.v}</b></dd>
      </div>`;
    })}</dl>
    <p class="legenda">No tempo normal. Chutes: gol, defesa, para fora ou bloqueado.</p>
  </section>`;
}
