/**
 * Prévia do site da T4 (7 Posições): monta uma Temporada 4 em memória, inscreve Jogadores
 * em todas as Posições e exporta os dados do site. Uso:
 *   pnpm --filter @liga/worker exec tsx scripts/previa-site-t4.ts <pasta-de-dados>
 */
import { TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import { criarTemporada } from '../src/calendario.js';
import { processarComentario } from '../src/coletar.js';
import { escreverSite, exportarSite } from '../src/site.js';
import { bancoDeTeste } from '../test/banco-de-teste.js';

const pasta = process.argv[2]!;
const banco = await bancoDeTeste();
await criarTemporada(banco, { numero: 4, primeiraRodada: '2027-01-04', seed: 8, series: { A: TIMES_FUNDADORES, B: TIMES_NOVOS } });
const frases = ['GOLEIRO', 'ZAGUEIRO', 'ZAGUEIRO', 'LATERAL', 'LATERAL', 'VOLANTE', 'VOLANTE', 'MEIA', 'MEIA', 'PONTA', 'PONTA', 'ATACANTE', 'ATACANTE', 'LATERAL', 'PONTA', 'VOLANTE'];
let n = 0;
for (const f of frases) {
  n++;
  await processarComentario(banco, { igCommentId: `c${n}`, igMediaId: 'm', igUserId: `u${n}`, username: `jogador_${n}_${f.toLowerCase()}`, texto: `ENTRO ONC ${f}`, comentadoEm: new Date('2026-12-20T12:00:00Z') }, { rodadaEmVotacao: null });
}
await banco.query(`UPDATE jogador SET time_id = 'ONC'`);
const escritos = await escreverSite(await exportarSite(banco, new Date('2026-12-21T12:00:00Z')), pasta);
console.log(`${escritos.length} arquivos em ${pasta}`);
await banco.fechar();
