/**
 * Grava o Reels da Amistosos (ADR-0129), para a prévia:
 *
 *   pnpm amistosos --previa ./previa
 *
 * O Reels de verdade é gravado pelo job `programados`. A voz vem do Gemini (GEMINI_API_KEY);
 * sem chave, sai muda.
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gravarAmistosos } from './gravacao.js';

try {
  process.loadEnvFile(resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'));
} catch {
  /* sem .env: vale o que estiver no ambiente */
}

const { values: args } = parseArgs({
  options: {
    saida: { type: 'string', default: 'amistosos.mp4' },
    previa: { type: 'string' },
    instantes: { type: 'string' },
    crf: { type: 'string', default: '18' },
  },
});

const base = process.env.INIT_CWD ?? process.cwd();
await gravarAmistosos({
  saida: resolve(base, args.saida!),
  crf: Number(args.crf),
  ...(args.previa ? { previa: resolve(base, args.previa) } : {}),
  ...(args.instantes ? { instantes: args.instantes.split(',').map(Number) } : {}),
});
