/**
 * Reels de Natal da Liga (15 s, com o tema): publica no feed o vídeo que a arte de Natal gera.
 *
 *   pnpm postar-natal --postar --video <natal.mp4>   sobe no R2 e publica no Instagram
 *   pnpm postar-natal                                só mostra a legenda
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { Instagram, conectar, nuvemDoAmbiente, prepararBanco, tokenGuardado } from '../src/index.js';

const { values: args } = parseArgs({ options: { postar: { type: 'boolean' }, video: { type: 'string' } } });
const sair = (m: string): never => {
  console.error(m);
  process.exit(1);
};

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
  if (!args.video) sair('Passe --video com o arquivo MP4.');
  const arquivo = await readFile(resolve(process.env.INIT_CWD ?? process.cwd(), args.video!));
  const nuvem = nuvemDoAmbiente() ?? sair('Faltam as variáveis do Cloudflare.');
  const banco = conectar();
  try {
    await prepararBanco(banco);
    const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
    if (!process.env.IG_USER_ID || !token) sair('Faltam IG_USER_ID e IG_ACCESS_TOKEN.');
    const chave = `videos/natal-${Date.now()}.mp4`;
    await nuvem.armazenamento.enviar('publico', chave, new Uint8Array(arquivo), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
    const ig = new Instagram({ userId: process.env.IG_USER_ID!, token: token! });
    const container = await ig.criarReels({ videoUrl: nuvem.armazenamento.urlPublica(chave), legenda: LEGENDA, capaEmMs: CAPA_EM_MS });
    await ig.esperarContainer(container);
    const mediaId = await ig.publicar(container);
    console.log(`Publicado: ${(await ig.linkDaMidia(mediaId)) ?? mediaId}`);
  } finally {
    await banco.fechar();
  }
}
