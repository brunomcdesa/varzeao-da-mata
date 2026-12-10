/**
 * Formação (ADR-0044 e ADR-0148): o mini campo de cada Formação no painel do Capitão. O gol do
 * Time fica embaixo; cada quadradinho é uma vaga. Até a T3 são 7 vagas; na T4, 11, com laterais e
 * pontas nas laterais do campo e volantes à frente da zaga.
 */
import { VAGAS_DA_FORMACAO, VAGAS_DA_FORMACAO_T4, ehFormacaoT4, type Formacao, type FormacaoT4, type Posicao } from '@liga/shared';
import { Html, html } from './ui.js';

const LINHA_Y: Record<Posicao, number> = { GOL: 68, ZAG: 56, LAT: 52, VOL: 44, MEI: 34, PON: 22, ATA: 14 };

/** x de cada vaga numa linha com `n` vagas (campo de 48 de largura). */
const xs = (n: number): number[] => (n <= 0 ? [] : n === 1 ? [24] : n === 2 ? [15, 33] : n === 3 ? [10, 24, 38] : [6, 17, 31, 42]);
/** Laterais e pontas ficam nas bordas; os outros dividem o meio do campo. */
const NA_BORDA = new Set<Posicao>(['LAT', 'PON']);
const BORDA_X = [5, 43];

/** Quadradinhos de uma Formação da T4 (as 7 Posições, no 4-4-2 e nas outras 5). */
export function vagasDoOnze(f: FormacaoT4): { posicao: Posicao; x: number; y: number }[] {
  const v = VAGAS_DA_FORMACAO_T4[f];
  return (Object.keys(LINHA_Y) as Posicao[]).flatMap((p) => {
    const n = v[p];
    const x = NA_BORDA.has(p) ? BORDA_X.slice(0, n) : xs(n);
    return x.map((x) => ({ posicao: p, x, y: LINHA_Y[p] }));
  });
}

export function desenhoDaFormacao(f: Formacao | FormacaoT4) {
  const bolas = (ehFormacaoT4(f)
    ? vagasDoOnze(f).map((v) => ({ p: v.posicao, x: v.x, y: v.y }))
    : (['GOL', 'ZAG', 'MEI', 'ATA'] as const).flatMap((p) => xs(VAGAS_DA_FORMACAO[f as Formacao][p]).map((x) => ({ p, x, y: LINHA_Y[p] })))
  ).map(({ p, x, y }) => `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" class="vaga vaga-${p.toLowerCase()}"/>`);
  return html`<svg class="mini-campo" viewBox="0 0 48 76" width="48" height="76" aria-hidden="true">
    <rect x="1" y="1" width="46" height="74" class="gramado"/>
    <line x1="1" y1="38" x2="47" y2="38" class="risca"/>
    <rect x="14" y="62" width="20" height="13" class="risca-area"/>
    <rect x="14" y="1" width="20" height="13" class="risca-area"/>
    ${new Html(bolas.join(''))}
  </svg>`;
}
