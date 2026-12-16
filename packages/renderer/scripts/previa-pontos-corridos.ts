/**
 * Prévia das cartelas dos pontos corridos (ADR-0187), com números inventados e sem voz.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-pontos-corridos.ts <pasta> <chances|campeao|fim>
 */
import { resolve } from 'node:path';
import { chancesNosPontosCorridos, type TimeId } from '@liga/shared';
import { RoteiroResumo, narracaoDoResumo, type Cartela, type DadosDoResumo } from '../src/resumo.js';
import { gravarResumo } from './gravacao.js';

const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-pontos-corridos');
const qual = process.argv[3] ?? 'chances';
const A: TimeId[] = ['ONC', 'CAP', 'PRE', 'ARA', 'SAG', 'QUA', 'TAM', 'TUC', 'TAT', 'GAM'];
const B: TimeId[] = ['BES', 'LEA', 'BOT', 'SUC', 'COR', 'LOB', 'JAC', 'TAR', 'JAB', 'TEI'];
const PONTOS: Record<string, [number[], number[], number]> = {
  chances: [[27, 25, 24, 20, 18, 16, 15, 14, 12, 7], [25, 24, 22, 20, 20, 18, 16, 15, 11, 9], 13],
  campeao: [[40, 32, 29, 24, 22, 20, 18, 16, 14, 8], [31, 30, 27, 26, 25, 21, 20, 19, 12, 11], 16],
  fim: [[43, 38, 33, 27, 25, 23, 21, 19, 17, 11], [36, 34, 31, 28, 26, 26, 23, 21, 16, 14], 18],
};
const [pa, pb, rodada] = PONTOS[qual]!;
const linhas = (ts: TimeId[], pts: number[]) =>
  ts.map((time, k) => {
    const vitorias = Math.floor(pts[k]! / 3.4);
    const empates = pts[k]! - vitorias * 3;
    const saldo = 14 - k * 3;
    return { time, jogos: rodada, pontos: pts[k]!, vitorias, empates, derrotas: rodada - vitorias - empates, golsPro: 26 - k, golsContra: 26 - k - saldo, saldo };
  });
/** Todos contra todos: as Rodadas que faltam do returno. */
const faltam = (ts: TimeId[]) => {
  const a = [...ts];
  const todas = Array.from({ length: 9 }, () => {
    const jogos = Array.from({ length: 5 }, (_, i) => ({ mandante: a[i]!, visitante: a[9 - i]! }));
    a.splice(1, 0, a.pop()!);
    return jogos;
  });
  return todas.slice(rodada - 9).flat();
};
const tabela = linhas(A, pa);
const tabelaB = linhas(B, pb);
const placar = (m: TimeId, v: TimeId, serie: 'A' | 'B', gm: number, gv: number) => ({ mandante: m, visitante: v, golsMandante: gm, golsVisitante: gv, serie });
const dados: DadosDoResumo = {
  temporada: 5,
  rodada,
  fase: 'LIGA',
  corridos: { rodadas: 18, sobem: 3, ultima: qual === 'fim' },
  caem: 3,
  placares: [placar('ONC', 'GAM', 'A', 3, 0), placar('CAP', 'ARA', 'A', 1, 1), placar('BES', 'BOT', 'B', 2, 1)] as DadosDoResumo['placares'],
  tabela,
  tabelaB,
  ...(qual === 'fim'
    ? { campeao: 'ONC' as TimeId, campeaoB: 'BES' as TimeId, votacao: 'TEMPORADA' as const }
    : {
        chances: [
          { serie: 'A' as const, corridos: true, classificam: 1, caem: 3, times: chancesNosPontosCorridos(tabela, faltam(A), { sobem: 0, caem: 3 }) },
          { serie: 'B' as const, corridos: true, classificam: 3, caem: 0, times: chancesNosPontosCorridos(tabelaB, faltam(B), { sobem: 3, caem: 0 }) },
        ],
      }),
  ...(qual === 'campeao' ? { jaCampeao: [{ serie: 'A' as const, time: 'ONC' as TimeId, faltam: 2 }] } : {}),
  novosContratados: [],
  totalNovos: 0,
  candidatos: [],
};
const roteiro = new RoteiroResumo(dados);
const falas = narracaoDoResumo(roteiro);
const MOSTRAR: Cartela[] = ['JA_CAMPEAO', 'CAMPEAO', 'TABELA', 'CHANCES', 'ACESSO'];
roteiro.segmentos.forEach((s, i) => console.log(`${s.cartela}${s.serie ? ` ${s.serie}` : ''}: ${falas[i]!.texto}`));
await gravarResumo(dados, { saida: resolve(pasta, 'resumo.mp4'), previa: pasta, instantes: roteiro.segmentos.filter((s) => MOSTRAR.includes(s.cartela)).map((s) => s.inicio + (s.fim - s.inicio) * 0.9) });
