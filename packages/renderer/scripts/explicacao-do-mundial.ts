/**
 * Prévia do Reels que explica o Mundial da Mata (ADR-0211), com os campeões de 24/12/2026:
 *
 *   pnpm --filter @liga/renderer explicacao-do-mundial --previa ./previa
 *   pnpm --filter @liga/renderer explicacao-do-mundial --saida mundial.mp4
 *
 * O Reels de verdade é gravado pelo job `programados`, com os dados do banco. A voz vem do Gemini
 * (GEMINI_API_KEY); sem chave, sai muda.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { DadosDaExplicacaoDoMundial } from '../src/explicacaoDoMundial.js';
import { gravarExplicacaoDoMundial } from './gravacao.js';

try {
  process.loadEnvFile(resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'));
} catch {
  /* sem .env: vale o que estiver no ambiente */
}

const { values: args } = parseArgs({
  options: {
    saida: { type: 'string', default: 'mundial.mp4' },
    previa: { type: 'string' },
    instantes: { type: 'string' },
    crf: { type: 'string', default: '18' },
  },
});

const dados: DadosDaExplicacaoDoMundial = {
  edicao: 1,
  temporada: 4,
  garantidos: [
    { time: 'JAC', pontos: 7, titulos: ['COPA', 'SUPERCOPA'] },
    { time: 'PRE', pontos: 3, titulos: ['COPA'] },
    { time: 'BOT', pontos: 3, titulos: ['A'] },
    { time: 'ARA', pontos: 3, titulos: ['A'] },
    { time: 'ONC', pontos: 3, titulos: ['A'] },
    { time: 'TUC', pontos: 2, titulos: ['B'] },
  ],
  emAberto: ['A', 'B'],
  vagas: 8,
  comeca: '2027-01-01',
  fimDaLiga: '2026-12-28',
};

const base = process.env.INIT_CWD ?? process.cwd();
await gravarExplicacaoDoMundial(dados, {
  saida: resolve(base, args.saida!),
  crf: Number(args.crf),
  ...(args.previa ? { previa: resolve(base, args.previa) } : {}),
  ...(args.instantes ? { instantes: args.instantes.split(',').map(Number) } : {}),
});
