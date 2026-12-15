/**
 * Prévia do fim do Reels de Partida na Copa de 20 (ADR-0182), sem voz: direto às Quartas, Repescagem
 * e ainda depende. Partidas de exemplo.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-destino-da-copa.ts <pasta>
 */
import { resolve } from 'node:path';
import type { DestinoNaCopa, MataMataDaPartida, TimeId } from '@liga/shared';
import { desfechoDoMataMata } from '../src/narracao.js';
import { gravarReels } from './gravacao.js';
import { partidaT2 } from './partidasDasNovidades.js';

const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-destino');
const CASOS: [DestinoNaCopa, TimeId, TimeId][] = [['QUARTAS', 'COR', 'TUC'], ['REPESCAGEM', 'RAT', 'GAT'], ['DEPENDE', 'SAG', 'BES']];
for (const [destino, time, rival] of CASOS) {
  // A primeira semente em que o mandante vence.
  let p = partidaT2(1, time, rival, { t3: 'NORMAL' });
  for (let s = 2; p.resultado.gols.mandante <= p.resultado.gols.visitante; s++) p = partidaT2(s, time, rival, { t3: 'NORMAL' });
  p.resultado.vencedor = 'mandante';
  const mataMata: MataMataDaPartida = { etapa: 'SEMIFINAL', temporada: 4, serie: null, copa: 'CLASSICO', destino: { mandante: destino, visitante: 'REPESCAGEM' } };
  console.log(`${destino}: ${desfechoDoMataMata(mataMata, time, 'mandante')}`);
  await gravarReels({ ...p, mataMata, subtitulo: 'Copa · Fase do Clássico' }, { saida: resolve(pasta, `${destino}.mp4`), previa: resolve(pasta, destino) });
}
