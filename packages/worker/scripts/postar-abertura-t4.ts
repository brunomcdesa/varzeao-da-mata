/**
 * Reels de abertura da Temporada 4, em dois passos:
 *
 *   pnpm postar-abertura-t4 --gravar [--copia arquivo.mp4]
 *   pnpm postar-abertura-t4 --postar --video <link do R2>
 *
 * A gravação gera uma prévia; publicar exige outra execução, depois da aprovação do dono.
 */
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Instagram, conectar, legendaDaAberturaT4, nuvemDoAmbiente, prepararBanco, seriesDaTemporadaPeloNumero, tokenGuardado } from '../src/index.js';
import { somarDias } from '../src/calendario.js';
import { supercopaDaTemporada } from '../src/supercopa.js';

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
    const supercopa = await supercopaDaTemporada(banco, 4);
    if (!supercopa) throw new Error('A Supercopa da Temporada 4 ainda não está no banco.');
    const series = await seriesDaTemporadaPeloNumero(banco, 4);
    const estreiaDaCopa = somarDias(supercopa.dia, 2);
    const estreiaDaLiga = somarDias(estreiaDaCopa, 3);
    const { dadosDaAberturaT4 } = await import('@liga/renderer');
    const dados = dadosDaAberturaT4({
      serieA: series.A,
      serieB: series.B,
      supercopa: { ...supercopa, estreiaDaCopa, estreiaDaLiga },
    });
    return { dados, legenda: legendaDaAberturaT4(dados.supercopa!) };
  } finally {
    await banco.fechar();
  }
}

if (args['so-legenda']) {
  const { legenda } = await lerDados();
  console.log(legenda);
} else if (args.gravar) {
  const nuvem = nuvemDoAmbiente() ?? sair('Faltam as variáveis do Cloudflare.');
  const { dados, legenda } = await lerDados();
  console.log(`Legenda:\n${legenda}`);
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-abertura-t4-'));
  const arquivo = join(pasta, 'abertura-t4.mp4');
  try {
    const { gravarAberturaDaTemporada } = await import('@liga/renderer/gravacao');
    await gravarAberturaDaTemporada(dados, { saida: arquivo, crf: 18 });
    const chave = `videos/abertura-t4-${Date.now()}.mp4`;
    await nuvem.armazenamento.enviar('publico', chave, new Uint8Array(await readFile(arquivo)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
    if (args.copia) await copyFile(arquivo, resolve(process.env.INIT_CWD ?? process.cwd(), args.copia));
    console.log(`VIDEO_URL=${nuvem.armazenamento.urlPublica(chave)}`);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
} else if (args.postar) {
  const video = args.video;
  if (!video || !video.startsWith('https://')) throw new Error('Passe --video com o link do R2 que o --gravar mostrou.');
  const banco = conectar();
  try {
    await prepararBanco(banco);
    const supercopa = await supercopaDaTemporada(banco, 4);
    if (!supercopa) throw new Error('A Supercopa da Temporada 4 ainda não está no banco.');
    const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
    const userId = process.env.IG_USER_ID;
    if (!userId || !token) throw new Error('Faltam IG_USER_ID e IG_ACCESS_TOKEN.');
    const estreiaDaCopa = somarDias(supercopa.dia, 2);
    const dados = { ...supercopa, estreiaDaCopa, estreiaDaLiga: somarDias(estreiaDaCopa, 3) };
    const ig = new Instagram({ userId, token });
    const container = await ig.criarReels({ videoUrl: video, legenda: legendaDaAberturaT4(dados), capaEmMs: 1800 });
    await ig.esperarContainer(container);
    const mediaId = await ig.publicar(container);
    console.log(`Publicado: ${(await ig.linkDaMidia(mediaId)) ?? mediaId}`);
  } finally {
    await banco.fechar();
  }
} else sair('Use --gravar, --postar --video <link> ou --so-legenda.');
