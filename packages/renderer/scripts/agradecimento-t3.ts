/**
 * Gera uma prévia local do Reels de Fim da Temporada 3:
 *
 *   pnpm agradecimento-t3 --previa ./previa --jogadores 184 --jogos 59 --gols 231
 *
 * O Reels final é gravado pelo worker com os números lidos do banco.
 */
import { TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { DadosDoAgradecimentoT3 } from '../src/agradecimentoT3.js';
import { gravarAgradecimentoT3 } from './gravacao.js';

try {
  process.loadEnvFile(resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'));
} catch {
  /* sem .env: vale o que estiver no ambiente */
}

const { values: args } = parseArgs({
  options: {
    saida: { type: 'string', default: 'fim-da-t3.mp4' },
    previa: { type: 'string' },
    instantes: { type: 'string' },
    crf: { type: 'string', default: '18' },
    jogadores: { type: 'string' },
    jogos: { type: 'string' },
    gols: { type: 'string' },
  },
});

const base = process.env.INIT_CWD ?? process.cwd();
const numeros = [args.jogadores, args.jogos, args.gols].map(Number);
if (numeros.some((n) => !Number.isInteger(n) || n < 0)) {
  throw new Error('Informe --jogadores, --jogos e --gols como números inteiros não negativos.');
}

const dados: DadosDoAgradecimentoT3 = {
  jogadores: numeros[0]!,
  jogos: numeros[1]!,
  gols: numeros[2]!,
  times: [...TIMES_FUNDADORES, ...TIMES_NOVOS],
};

await gravarAgradecimentoT3(dados, {
  saida: resolve(base, args.saida!),
  crf: Number(args.crf),
  ...(args.previa ? { previa: resolve(base, args.previa) } : {}),
  ...(args.instantes ? { instantes: args.instantes.split(',').map(Number) } : {}),
});
