/**
 * Prévia do Reels que explica a chave do Mundial da Mata (ADR-0211), com os 7 campeões da 1ª edição:
 *
 *   pnpm --filter @liga/renderer chave-do-mundial --previa ./previa
 *   pnpm --filter @liga/renderer chave-do-mundial --saida chave.mp4
 *
 * O Reels de verdade é gravado pelo job `programados`, com os dados do banco. A voz vem do Gemini
 * (GEMINI_API_KEY); sem chave, sai muda.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { DadosDaChaveDoMundial } from '../src/chaveDoMundial.js';
import { gravarChaveDoMundial } from './gravacao.js';

try {
  process.loadEnvFile(resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'));
} catch {
  /* sem .env: vale o que estiver no ambiente */
}

const { values: args } = parseArgs({
  options: {
    saida: { type: 'string', default: 'chave.mp4' },
    previa: { type: 'string' },
    instantes: { type: 'string' },
    crf: { type: 'string', default: '18' },
  },
});

const dados: DadosDaChaveDoMundial = {
  edicao: 1,
  comeca: '2027-01-01',
  ranking: [
    { time: 'JAC', pontos: 7, titulos: [{ tipo: 'COPA', temporada: 3 }, { tipo: 'SUPERCOPA', temporada: 4 }] },
    { time: 'ONC', pontos: 6, titulos: [{ tipo: 'A', temporada: 1 }, { tipo: 'A', temporada: 4 }] },
    { time: 'PRE', pontos: 3, titulos: [{ tipo: 'COPA', temporada: 4 }] },
    { time: 'BOT', pontos: 3, titulos: [{ tipo: 'A', temporada: 3 }] },
    { time: 'ARA', pontos: 3, titulos: [{ tipo: 'A', temporada: 2 }] },
    { time: 'ARN', pontos: 2, titulos: [{ tipo: 'B', temporada: 4 }] },
    { time: 'TUC', pontos: 2, titulos: [{ tipo: 'B', temporada: 3 }] },
  ],
};

const base = process.env.INIT_CWD ?? process.cwd();
await gravarChaveDoMundial(dados, {
  saida: resolve(base, args.saida!),
  crf: Number(args.crf),
  ...(args.previa ? { previa: resolve(base, args.previa) } : {}),
  ...(args.instantes ? { instantes: args.instantes.split(',').map(Number) } : {}),
});
