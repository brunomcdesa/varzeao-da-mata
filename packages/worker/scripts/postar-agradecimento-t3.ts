/**
 * Reels de agradecimento da Temporada 3, em dois passos:
 *
 *   pnpm postar-agradecimento-t3 --gravar [--copia arquivo.mp4]
 *   pnpm postar-agradecimento-t3 --postar --video <link do R2>
 *   pnpm postar-agradecimento-t3 --so-legenda
 *
 * A gravação gera uma prévia; publicar exige outra execução, depois da aprovação do dono.
 */
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Instagram, conectar, dadosDoAgradecimentoT3, legendaDoAgradecimentoT3, nuvemDoAmbiente, prepararBanco, tokenGuardado } from '../src/index.js';

const raizRepo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
try {
  process.loadEnvFile(join(raizRepo, '.env'));
} catch {
  /* sem .env */
}
const { values: args } = parseArgs({ options: { gravar: { type: 'boolean' }, postar: { type: 'boolean' }, video: { type: 'string' }, copia: { type: 'string' }, 'so-legenda': { type: 'boolean' } } });
const sair = (m: string): never => {
  console.error(m);
  process.exit(1);
};

async function lerDados() {
  const banco = conectar();
  try {
    await prepararBanco(banco);
    return await dadosDoAgradecimentoT3(banco);
  } finally {
    await banco.fechar();
  }
}

if (args['so-legenda']) {
  const dados = await lerDados();
  console.log(legendaDoAgradecimentoT3(dados));
  process.exit(0);
}

if (args.gravar) {
  const nuvem = nuvemDoAmbiente() ?? sair('Faltam as variáveis do Cloudflare.');
  const dados = await lerDados();
  console.log(`Números: ${dados.jogadores} jogadores, ${dados.jogos} jogos, ${dados.gols} gols`);
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-agradecimento-t3-'));
  const arquivo = join(pasta, 'agradecimento-t3.mp4');
  try {
    const { gravarAgradecimentoT3 } = await import('@liga/renderer/gravacao');
    await gravarAgradecimentoT3(dados, { saida: arquivo, crf: 18 });
    const chave = `videos/agradecimento-t3-${Date.now()}.mp4`;
    await nuvem.armazenamento.enviar('publico', chave, new Uint8Array(await readFile(arquivo)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
    if (args.copia) await copyFile(arquivo, resolve(process.env.INIT_CWD ?? process.cwd(), args.copia));
    console.log(`VIDEO_URL=${nuvem.armazenamento.urlPublica(chave)}`);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
} else if (args.postar) {
  if (!args.video?.startsWith('https://')) sair('Passe --video com o link do R2 que o --gravar mostrou.');
  const banco = conectar();
  try {
    await prepararBanco(banco);
    const dados = await dadosDoAgradecimentoT3(banco);
    const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
    if (!process.env.IG_USER_ID || !token) sair('Faltam IG_USER_ID e IG_ACCESS_TOKEN.');
    const ig = new Instagram({ userId: process.env.IG_USER_ID!, token: token! });
    const container = await ig.criarReels({ videoUrl: args.video!, legenda: legendaDoAgradecimentoT3(dados), capaEmMs: 2500 });
    await ig.esperarContainer(container);
    const mediaId = await ig.publicar(container);
    console.log(`Publicado: ${(await ig.linkDaMidia(mediaId)) ?? mediaId}`);
  } finally {
    await banco.fechar();
  }
} else sair('Use --gravar, --postar --video <link> ou --so-legenda.');
