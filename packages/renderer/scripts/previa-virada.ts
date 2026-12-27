/**
 * Prévia dos Reels da virada da Temporada (ADR-0224), com dados de exemplo da virada T4 → T5:
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-virada.ts <pasta> [fim|abertura] [--video]
 *
 * Sem --video, só quadros parados. Os campeões das Séries da T4 e os Times do Mundial são inventados;
 * no Reels de verdade tudo vem do banco.
 */
import { join } from 'node:path';
import { NOVIDADES_DA_TEMPORADA, type TimeId } from '@liga/shared';
import type { DadosDaAberturaAutomatica } from '../src/aberturaDaTemporada.js';
import type { DadosDoFimDaTemporada } from '../src/fimDaTemporada.js';
import { gravarAberturaAutomatica, gravarFimDaTemporada } from './gravacao.js';

const [pasta, qual] = process.argv.slice(2);
const comVideo = process.argv.includes('--video');
if (!pasta) throw new Error('Diga a pasta da prévia.');

const serieA: TimeId[] = ['ARA', 'BOT', 'CAP', 'JAC', 'ONC', 'PRE', 'SUC', 'TUC', 'TAM', 'RAT'];
const serieB: TimeId[] = ['ARN', 'BES', 'ESC', 'GAT', 'LEA', 'SAG', 'TAR', 'TAT', 'COR', 'LOB'];

const t4 = {
  numero: 4,
  campeoes: [{ titulo: 'A', time: 'ONC' }, { titulo: 'B', time: 'TAM' }, { titulo: 'COPA', time: 'PRE' }, { titulo: 'SUPERCOPA', time: 'JAC' }],
  artilheiro: { username: 'joaopedrolimaaaaaaa', apelido: 'Pedrofarodegol', time: 'TAM', total: 18 },
} as const;

export const FIM_DE_EXEMPLO: DadosDoFimDaTemporada = {
  numeros: { jogadores: 285, jogos: 139, gols: 590 },
  times: [...serieA, ...serieB],
  temporada: t4,
  retrospectiva: {
    ano: 2026,
    quantas: 4,
    temporadas: [
      { numero: 1, campeoes: [{ titulo: 'A', time: 'ONC' }], artilheiro: { username: 'heliseu_10', time: 'ARA', total: 6 } },
      { numero: 2, campeoes: [{ titulo: 'A', time: 'ARA' }], artilheiro: { username: 'igor_silvaofc01', time: 'BOT', total: 9 } },
      { numero: 3, campeoes: [{ titulo: 'A', time: 'BOT' }, { titulo: 'B', time: 'TUC' }, { titulo: 'COPA', time: 'JAC' }], artilheiro: { username: 'luiz_felipr068', apelido: 'Foden Jr', time: 'COR', total: 13 } },
      t4,
    ],
    totais: { jogadores: 290, jogos: 327, gols: 1230 },
    recordes: {
      artilheiro: { username: 'joaopedrolimaaaaaaa', apelido: 'Pedrofarodegol', time: 'TAM', total: 34 },
      garcom: { username: 'apoloprodigio', apelido: 'Polo', time: 'BOT', total: 25 },
      maisJogos: { username: 'enzo._frioli', time: 'PRE', total: 36 },
    },
  },
  proxima: { aberturaAs: 21, mundialEm: '2027-01-01' },
};

export const ABERTURA_DE_EXEMPLO: DadosDaAberturaAutomatica = {
  temporada: 5,
  serieA,
  serieB,
  subiram: ['TAM', 'RAT'],
  cairam: ['COR', 'LOB'],
  trocam: 3,
  rodadas: 18,
  mundial: { edicao: 1, times: ['JAC', 'ONC', 'BOT', 'PRE', 'ARA', 'TUC', 'TAM'], comeca: '2027-01-01', final: '2027-01-03' },
  supercopa: { mandante: 'ONC', visitante: 'PRE', dia: '2027-01-04' },
  copaEm: '2027-01-06',
  ligaEm: '2027-01-11',
  novidades: NOVIDADES_DA_TEMPORADA[5]!,
};

const opcoes = (nome: string) => ({ saida: join(pasta, `${nome}.mp4`), ...(comVideo ? { crf: 20 } : { previa: join(pasta, nome) }) });
await Promise.all([
  ...(qual !== 'abertura' ? [gravarFimDaTemporada(FIM_DE_EXEMPLO, opcoes('fim'))] : []),
  ...(qual !== 'fim' ? [gravarAberturaAutomatica(ABERTURA_DE_EXEMPLO, opcoes('abertura'))] : []),
]);
