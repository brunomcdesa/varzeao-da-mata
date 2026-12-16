/**
 * Prévia da Briga nos pontos corridos (ADR-0187) no Reels da Partida, sem voz: título na última
 * Rodada, título com antecedência, acesso e queda. Partidas e tabelas de exemplo; imprime as falas.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-briga-corridos.ts <pasta>
 */
import { resolve } from 'node:path';
import type { BrigaPeloMataMata, LinhaDaBriga, TimeId } from '@liga/shared';
import { faixaDaBriga, plaquinhasDaBriga } from '../src/desenho.js';
import { aberturaDaBriga, desfechoDaBriga, falaDosGarantidos, falasDaNecessidade, seAcabarAssim } from '../src/narracao.js';
import { gravarReels } from './gravacao.js';
import { partidaT2 } from './partidasDasNovidades.js';

const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-briga-corridos');
const l = (time: TimeId, pontos: number, saldo: number): LinhaDaBriga => ({ time, pontos, vitorias: Math.floor(pontos / 3.4), saldo, golsPro: 24 + saldo });
const A = (onc: number, cap: number): LinhaDaBriga[] => [l('ONC', onc, 15), l('CAP', cap, 11), l('PRE', 31, 6), l('ARA', 27, 3), l('SAG', 25, 1), l('QUA', 22, -2), l('TAM', 20, -4), l('TUC', 19, -6), l('TAT', 17, -9), l('GAM', 9, -15)];
const B: LinhaDaBriga[] = [l('BES', 36, 12), l('LEA', 33, 9), l('BOT', 29, 5), l('SUC', 28, 4), l('COR', 24, 1), l('LOB', 23, -1), l('JAC', 21, -3), l('TAR', 20, -5), l('JAB', 14, -9), l('TEI', 12, -13)];
const j = (mandante: TimeId, visitante: TimeId, hora: number) => ({ mandante, visitante, hora });
const CASOS: { nome: string; m: TimeId; v: TimeId; quer: (a: number, b: number) => boolean; subtitulo: string; briga: BrigaPeloMataMata }[] = [
  { nome: 'titulo', m: 'ONC', v: 'CAP', quer: (a, b) => a > b, subtitulo: 'Última Rodada, jogo das 18h', briga: { serie: 'A', caem: 3, tabela: A(38, 37), depois: [], corridos: { sobem: 0, jogados: [] } } },
  {
    nome: 'antecipado', m: 'ONC', v: 'ARA', quer: (a, b) => a > b, subtitulo: 'Rodada 17 de 18, jogo das 17h',
    briga: { serie: 'A', caem: 3, rodada: 17, ultimaRodada: 18, tabela: A(38, 37).map((x) => (x.time === 'CAP' ? { ...x, pontos: 36 } : x)), depois: [j('GAM', 'CAP', 18), j('ONC', 'PRE', 18), j('CAP', 'TUC', 17), j('TAM', 'TAT', 16), j('SAG', 'QUA', 15), j('ARA', 'GAM', 14)], corridos: { sobem: 0 } },
  },
  { nome: 'acesso', m: 'BOT', v: 'SUC', quer: (a, b) => a < b, subtitulo: 'Última Rodada, jogo das 12h', briga: { serie: 'B', tabela: B, depois: [j('BES', 'LEA', 13)], corridos: { sobem: 3 } } },
  { nome: 'queda', m: 'TAM', v: 'TUC', quer: (a, b) => a < b, subtitulo: 'Última Rodada, jogo das 16h', briga: { serie: 'A', caem: 3, tabela: A(38, 34), depois: [j('QUA', 'TAT', 17), j('ONC', 'GAM', 18)], corridos: { sobem: 0 } } },
];
// No título antecipado, o rival já perdeu o jogo dele: a Onça só precisa vencer.
CASOS[1]!.briga.tabela = A(38, 35);
CASOS[1]!.briga.depois = [j('ONC', 'PRE', 18), j('CAP', 'TUC', 17), j('TAM', 'TAT', 16), j('SAG', 'QUA', 15), j('ARA', 'GAM', 14)];
for (const c of CASOS) {
  let p = partidaT2(1, c.m, c.v, { t3: 'NORMAL' });
  for (let s = 2; !c.quer(p.resultado.gols.mandante, p.resultado.gols.visitante); s++) p = partidaT2(s, c.m, c.v, { t3: 'NORMAL' });
  const ts = { mandante: c.m, visitante: c.v };
  const zero = { mandante: 0, visitante: 0 };
  const g = p.resultado.gols;
  const placas = (x: ReturnType<typeof plaquinhasDaBriga>) => `${x.mandante.texto} | ${x.visitante.texto}`;
  console.log(`\n== ${c.nome}: ${c.m} ${g.mandante} × ${g.visitante} ${c.v}\nFaixa: ${faixaDaBriga(c.briga, ts)}\nPlaquinhas: ${placas(plaquinhasDaBriga(c.briga, ts, zero, false, true))} → ${placas(plaquinhasDaBriga(c.briga, ts, g, false))} → ${placas(plaquinhasDaBriga(c.briga, ts, g, true))}`);
  console.log(`Abertura: ${aberturaDaBriga(c.briga, ts)}\nInício: ${[falaDosGarantidos(c.briga, ts), ...falasDaNecessidade(c.briga, ts)].filter(Boolean).join(' ')}\nGol: ${seAcabarAssim(c.briga, ts, g, zero)}\nFim: ${desfechoDaBriga(c.briga, ts, g).join(' ')}`);
  if (!process.argv.includes('--falas')) await gravarReels({ ...p, briga: c.briga, subtitulo: c.subtitulo }, { saida: resolve(pasta, `${c.nome}.mp4`), previa: resolve(pasta, c.nome) });
}
