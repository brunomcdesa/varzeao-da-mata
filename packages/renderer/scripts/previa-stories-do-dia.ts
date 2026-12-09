/**
 * Prévia dos Stories do dia (ADR-0126) com dados de exemplo (não é a Rodada real).
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-stories-do-dia.ts <pasta>
 */
import { resolve } from 'node:path';
import { GRUPOS_DA_A_DE_16, nomeDoClassico, type Posicao, type TimeId } from '@liga/shared';
import type { JogoDoDia, VagasDoTime } from '../src/storiesDoDia.js';
import { exportarStoriesDoDia } from './gravacao.js';

const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-stories');
const PARES: [TimeId, TimeId][] = [['CAP', 'SUC'], ['ARA', 'BOT'], ['TAT', 'JAC'], ['PRE', 'TAR'], ['ONC', 'LEA'], ['SAG', 'BES'], ['TAM', 'LOB'], ['TUC', 'COR']];
const jogos: JogoDoDia[] = PARES.map(([mandante, visitante], i) => ({
  hora: 11 + i,
  mandante,
  visitante,
  grupo: GRUPOS_DA_A_DE_16.CHAO.includes(mandante) ? 'CHAO' : 'COPA',
  classico: nomeDoClassico(mandante, visitante) ?? null,
  fase: 'Rodada 7',
}));
const livres = (k: number): Record<Posicao, number> => ({ GOL: k % 3, ZAG: (k * 3) % 5, MEI: (k * 7) % 5, ATA: k % 2 ? 0 : (k * 2) % 5, LAT: 0, VOL: 0, PON: 0 });
const vagas = (g: 'CHAO' | 'COPA'): VagasDoTime[] => GRUPOS_DA_A_DE_16[g].map((time, i) => ({ time, livres: livres(i + (g === 'COPA' ? 3 : 0)) }));

await exportarStoriesDoDia(pasta, [
  { arquivo: '1-jogos-de-hoje.jpg', tipo: 'JOGOS_DE_HOJE', dia: 'Segunda, 30/11 · Rodada 7', jogos },
  { arquivo: '2-proximo-jogo.jpg', tipo: 'PROXIMO_JOGO', quando: 'HOJE · 15h', jogo: jogos[4]! },
  { arquivo: '3-proximo-jogo-comum.jpg', tipo: 'PROXIMO_JOGO', quando: 'HOJE · 12h', jogo: { ...jogos[1]!, classico: null } },
  { arquivo: '4-vagas-barro.jpg', tipo: 'VAGAS', rotulo: 'Grupo do Barro', times: vagas('CHAO') },
  { arquivo: '5-vagas-galho.jpg', tipo: 'VAGAS', rotulo: 'Grupo do Galho', times: vagas('COPA') },
]);
