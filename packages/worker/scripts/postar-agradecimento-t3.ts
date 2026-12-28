/**
 * Reels de agradecimento da Temporada 3, em dois passos:
 *
 *   pnpm postar-agradecimento-t3 --gravar [--copia arquivo.mp4]
 *   pnpm postar-agradecimento-t3 --postar --video <link do R2>
 *   pnpm postar-agradecimento-t3 --so-legenda
 *
 * A gravação gera uma prévia; publicar exige outra execução, depois da aprovação do dono.
 */
import { dadosDoAgradecimentoT3, legendaDoAgradecimentoT3 } from '../src/index.js';
import { comBanco, reelsAMao } from './postarReels.js';

await reelsAMao({
  nome: 'agradecimento-t3',
  capaEmMs: 2500,
  lerDados: () => comBanco(dadosDoAgradecimentoT3),
  legenda: legendaDoAgradecimentoT3,
  gravar: (g, dados, o) => g.gravarAgradecimentoT3(dados, o),
});
