/**
 * Reels de agradecimento da Temporada 1 (ADR-0047), em dois passos, à mão:
 *
 *   pnpm postar-agradecimento-t1 --gravar [--copia arquivo.mp4]   grava com os números do banco e a voz do Seu Dito
 *   pnpm postar-agradecimento-t1 --postar --video <link do R2>    publica com a legenda (depois da aprovação do dono)
 *   pnpm postar-agradecimento-t1 --so-legenda
 *
 * O Reels sai sozinho pelo job `resumo` no dia seguinte ao Resumo da Temporada (jobAgradecimentoT1).
 * Este script é para a prévia (gravar com os números de hoje) ou para postar à mão se precisar.
 */
import { PISO_DA_TEMPORADA_1, RODADAS_DO_BONUS_T1 } from '@liga/shared';
import { PARAMETROS_T2 } from '@liga/sim';
import { legendaDoAgradecimentoT1, numerosDaTemporada1 } from '../src/index.js';
import { comBanco, reelsAMao } from './postarReels.js';

await reelsAMao({
  nome: 'agradecimento-t1',
  capaEmMs: 2500,
  lerDados: () => comBanco(numerosDaTemporada1),
  legenda: legendaDoAgradecimentoT1(),
  gravar: (g, numeros, o) =>
    g.gravarAgradecimentoT1({ ...numeros, piso: PISO_DA_TEMPORADA_1, rodadasDoBonus: RODADAS_DO_BONUS_T1, multiplicadorDoBonus: PARAMETROS_T2.multiplicadorBonusT1 }, o),
});
