/**
 * Reels de anúncio do vínculo pela DM (ADR-0013), em dois passos, para conferir antes:
 *
 *   pnpm postar-anuncio --gravar [--copia arquivo.mp4]   grava, sobe no R2 e mostra o link
 *   pnpm postar-anuncio --postar --video <link do R2>     publica no Instagram, com a legenda
 *   pnpm postar-anuncio --so-legenda
 */
import { reelsAMao } from './postarReels.js';

const LEGENDA = [
  '📲 Novidade no Varzeão da Mata: agora você cuida do seu personagem pelo site!',
  '',
  'Dá para:',
  '🔁 trocar de time, de posição ou dos dois (1 vez por temporada)',
  '🎨 mudar o visual do boneco: pele, cabelo e corte',
  '👕 escolher o número da camisa',
  '⭐ votar no Craque com o seu @',
  '',
  'Como vincular:',
  '1️⃣ Abra o site (link na bio) e ache o seu @',
  '2️⃣ Toque em "Vincular pela DM": aparece um código, tipo VZ-1234',
  '3️⃣ Mande o código aqui na nossa DM, pela sua conta',
  '4️⃣ Volte no site e toque em "Já mandei"',
  '',
  'Prefere comentar? Escreva TRANSFERIR + time + posição (ex.: TRANSFERIR Preguiça zagueiro).',
  'Só não dá para ir para time lotado: a Liga mantém os times equilibrados. ⚖️',
  '',
  '#varzeaodamata #futebol #varzea',
].join('\n');

await reelsAMao({
  nome: 'anuncio-vinculo',
  capaEmMs: 1500,
  lerDados: async () => null,
  legenda: LEGENDA,
  gravar: (g, _, o) => g.gravarAnuncio(o),
});
