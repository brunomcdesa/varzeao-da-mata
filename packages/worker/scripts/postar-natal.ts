/**
 * Reels de Natal da Liga (15 s, com o tema): publica no feed o vídeo que a arte de Natal gera.
 *
 *   pnpm postar-natal --postar --video <natal.mp4>   sobe no R2 e publica no Instagram
 *   pnpm postar-natal                                só mostra a legenda
 */
import { parseArgs } from 'node:util';
import { caminhoDoDono, carregarEnv, comBanco, nuvemOuSair, publicarReels, sair, subirVideo } from './postarReels.js';

carregarEnv();
const { values: args } = parseArgs({ options: { postar: { type: 'boolean' }, video: { type: 'string' } } });

// Sem pedir nome de Time nos comentários: a coleta poderia ler como pedido.
const LEGENDA = [
  '🎄⚽ Feliz Natal da várzea!',
  '',
  'Na nossa árvore cabem os 20 Times da Liga. Obrigado a todo mundo que joga, torce e comenta com a gente. 💚',
  '',
  '#varzeaodamata #futebol #varzea #natal',
].join('\n');
/** Capa: árvore completa e taça no alto. */
const CAPA_EM_MS = 12_000;

console.log(`Legenda:\n${LEGENDA}\n`);
if (args.postar) {
  const video = args.video ?? sair('Passe --video com o arquivo MP4.');
  const { armazenamento } = nuvemOuSair();
  await comBanco(async (banco) => publicarReels(banco, { videoUrl: await subirVideo(armazenamento, 'natal', caminhoDoDono(video)), legenda: LEGENDA, capaEmMs: CAPA_EM_MS }));
}
