/**
 * Prévia da Supercopa de 4 (ADR-0202), sem voz: a cartela da Abertura da T6, o Resumo do dia das
 * Semifinais (placares e Final de amanhã) e o fim do Reels de uma Semifinal. Dados de exemplo.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-supercopa-de-quatro.ts <pasta>
 */
import { resolve } from 'node:path';
import type { MataMataDaPartida } from '@liga/shared';
import { RoteiroAberturaDaTemporada, dadosDaAberturaT4, narracaoDaAbertura } from '../src/aberturaTemporada.js';
import { desfechoDoMataMata, aberturaDoMataMata } from '../src/narracao.js';
import { RoteiroResumo, narracaoDoResumo, type DadosDoResumo } from '../src/resumo.js';
import { gravarAberturaDaTemporada, gravarReels, gravarResumo } from './gravacao.js';
import { partidaT2 } from './partidasDasNovidades.js';

const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-supercopa-de-quatro');

// 1) Abertura da T6: a cartela da Supercopa com as duas Semifinais.
const abertura = {
  ...dadosDaAberturaT4({
    serieA: ['CAP', 'ONC', 'TAT', 'JAC', 'PRE', 'SAG', 'ARA', 'BOT', 'TAM', 'SUC'],
    serieB: ['LOB', 'LEA', 'TUC', 'COR', 'BES', 'TAR', 'QUA', 'GAM', 'JAB', 'TEI'],
    supercopa: {
      mandante: 'ONC',
      visitante: 'SAG',
      dia: '2027-01-30',
      estreiaDaCopa: '2027-02-02',
      estreiaDaLiga: '2027-02-07',
      semis: [
        { mandante: 'ONC', visitante: 'SAG', hora: 18, vagas: ['Campeão da A', 'Campeão da Copa'] },
        { mandante: 'QUA', visitante: 'LOB', hora: 17, vagas: ['Campeão da B', 'Vice da Copa'] },
      ],
    },
  }),
  temporada: 6,
};
const roteiro = new RoteiroAberturaDaTemporada(abertura);
const seg = roteiro.segmentos.find((s) => s.cartela === 'SUPERCOPA')!;
for (const f of narracaoDaAbertura(roteiro)) console.log('Abertura:', f.texto);
await gravarAberturaDaTemporada(abertura, { saida: resolve(pasta, 'abertura/abertura.mp4'), previa: resolve(pasta, 'abertura'), instantes: [seg.inicio + (seg.fim - seg.inicio) * 0.9] });

// 2) Resumo do dia das Semifinais: placares da Supercopa e a Final de amanhã.
const resumo: DadosDoResumo = {
  temporada: 6,
  rodada: 99,
  fase: 'MATA_MATA',
  placares: [
    { mandante: 'QUA', visitante: 'LOB', golsMandante: 2, golsVisitante: 1, penaltis: null, hora: 17, etapa: 'SUPERCOPA' },
    { mandante: 'ONC', visitante: 'SAG', golsMandante: 1, golsVisitante: 1, penaltis: { mandante: 3, visitante: 4 }, hora: 18, etapa: 'SUPERCOPA' },
  ],
  tabela: [],
  final: [{ mandante: 'QUA', visitante: 'SAG', hora: 18 }],
  semisDaSupercopa: true,
  novosContratados: [],
  totalNovos: 0,
  candidatos: [],
} as unknown as DadosDoResumo;
const r = new RoteiroResumo(resumo);
for (const f of narracaoDoResumo(r)) console.log(`Resumo: ${f.texto}`);
await gravarResumo(resumo, { saida: resolve(pasta, 'resumo/resumo.mp4'), previa: resolve(pasta, 'resumo'), instantes: r.segmentos.map((s) => Math.round((s.inicio + (s.fim - s.inicio) * 0.85) * 10) / 10) });

// 3) Fim do Reels da Semifinal 2: o Rato vence e vai à Final da Supercopa.
let p = partidaT2(1, 'QUA', 'LOB', { t3: 'NORMAL' });
for (let s = 2; p.resultado.gols.mandante <= p.resultado.gols.visitante; s++) p = partidaT2(s, 'QUA', 'LOB', { t3: 'NORMAL' });
p.resultado.vencedor = 'mandante';
const mataMata: MataMataDaPartida = { etapa: 'SEMIFINAL', temporada: 6, serie: null, supercopa: true };
console.log('Reels:', aberturaDoMataMata(mataMata, 'QUA', 'LOB', 1), '|', desfechoDoMataMata(mataMata, 'QUA', 'mandante'));
await gravarReels({ ...p, mataMata, subtitulo: 'Supercopa · Semifinal' }, { saida: resolve(pasta, 'reels/semi.mp4'), previa: resolve(pasta, 'reels') });
