/**
 * Reels de abertura da Temporada 4, em dois passos:
 *
 *   pnpm postar-abertura-t4 --gravar [--copia arquivo.mp4]
 *   pnpm postar-abertura-t4 --postar --video <link do R2>
 *
 * A gravação gera uma prévia; publicar exige outra execução, depois da aprovação do dono.
 */
import { dadosDaAberturaT4 } from '@liga/renderer';
import { legendaDaAberturaT4, seriesDaTemporadaPeloNumero } from '../src/index.js';
import { somarDias } from '../src/calendario.js';
import { supercopaDaTemporada } from '../src/supercopa.js';
import { comBanco, reelsAMao } from './postarReels.js';

await reelsAMao({
  nome: 'abertura-t4',
  capaEmMs: 1800,
  lerDados: () =>
    comBanco(async (banco) => {
      const supercopa = await supercopaDaTemporada(banco, 4);
      if (!supercopa) throw new Error('A Supercopa da Temporada 4 ainda não está no banco.');
      const series = await seriesDaTemporadaPeloNumero(banco, 4);
      const estreiaDaCopa = somarDias(supercopa.dia, 2);
      return dadosDaAberturaT4({ serieA: series.A, serieB: series.B, supercopa: { ...supercopa, estreiaDaCopa, estreiaDaLiga: somarDias(estreiaDaCopa, 3) } });
    }),
  legenda: (dados) => legendaDaAberturaT4(dados.supercopa!),
  gravar: (g, dados, o) => g.gravarAberturaDaTemporada(dados, o),
});
