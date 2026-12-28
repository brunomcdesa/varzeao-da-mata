/**
 * O que os scripts `postar-*` têm em comum: ler o .env, abrir o banco, subir o vídeo no R2 e publicar.
 * `reelsAMao` é o fluxo em dois passos, para o dono conferir antes de ir ao ar:
 *
 *   --gravar [--copia arquivo.mp4]    grava, sobe no R2 e mostra VIDEO_URL=<link>
 *   --postar --video <link do R2>     publica com a legenda
 *   --so-legenda
 */
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Instagram, conectar, nuvemDoAmbiente, prepararBanco, tokenGuardado, type Armazenamento, type Banco } from '../src/index.js';

type Gravacao = typeof import('@liga/renderer/gravacao');

export const sair = (m: string): never => {
  console.error(m);
  process.exit(1);
};

/** Caminho escrito pelo dono, a partir da pasta em que ele chamou o comando. */
export const caminhoDoDono = (caminho: string): string => resolve(process.env.INIT_CWD ?? process.cwd(), caminho);

export function carregarEnv(): void {
  try {
    process.loadEnvFile(join(dirname(fileURLToPath(import.meta.url)), '../../../.env'));
  } catch {
    /* sem .env */
  }
}

export async function comBanco<T>(usar: (banco: Banco) => Promise<T>): Promise<T> {
  const banco = conectar();
  try {
    await prepararBanco(banco);
    return await usar(banco);
  } finally {
    await banco.fechar();
  }
}

export const nuvemOuSair = () => nuvemDoAmbiente() ?? sair('Faltam as variáveis do Cloudflare.');

/** Grava numa pasta temporária e a apaga no fim, dando certo ou não. */
export async function comVideoTemporario<T>(nome: string, usar: (arquivo: string) => Promise<T>): Promise<T> {
  const pasta = await mkdtemp(join(tmpdir(), `varzea-${nome}-`));
  try {
    return await usar(join(pasta, `${nome}.mp4`));
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

/** Sobe o vídeo no bucket público, de onde o Instagram baixa. Devolve o link. */
export async function subirVideo(armazenamento: Armazenamento, nome: string, arquivo: string): Promise<string> {
  const chave = `videos/${nome}-${Date.now()}.mp4`;
  await armazenamento.enviar('publico', chave, new Uint8Array(await readFile(arquivo)), { tipo: 'video/mp4', cache: 'public, max-age=31536000, immutable' });
  return armazenamento.urlPublica(chave);
}

export async function instagramDaLiga(banco: Banco): Promise<Instagram> {
  const token = (await tokenGuardado(banco))?.token ?? process.env.IG_ACCESS_TOKEN;
  const userId = process.env.IG_USER_ID;
  if (!userId || !token) return sair('Faltam IG_USER_ID e IG_ACCESS_TOKEN.');
  return new Instagram({ userId, token });
}

export interface PostDeReels {
  videoUrl: string;
  legenda: string;
  capaEmMs: number;
}

/** Cria o Reels e espera o Instagram processar. Devolve o container, pronto para publicar. */
export async function prepararPost(ig: Instagram, post: PostDeReels): Promise<string> {
  const container = await ig.criarReels(post);
  await ig.esperarContainer(container);
  return container;
}

export async function publicarContainer(ig: Instagram, container: string): Promise<string> {
  const mediaId = await ig.publicar(container);
  console.log(`Publicado: ${(await ig.linkDaMidia(mediaId)) ?? mediaId}`);
  return mediaId;
}

export const publicarReels = async (banco: Banco, post: PostDeReels): Promise<void> => {
  const ig = await instagramDaLiga(banco);
  await publicarContainer(ig, await prepararPost(ig, post));
};

export interface ReelsAMao<D> {
  /** Nome do arquivo no R2. */
  nome: string;
  capaEmMs: number;
  /** Opções de texto além das comuns, com o valor padrão (undefined = sem padrão). */
  opcoes?: Readonly<Record<string, string | undefined>>;
  lerDados(opcoes: Readonly<Record<string, string | undefined>>): Promise<D>;
  /** Texto fixo, ou escrito com os dados. */
  legenda: string | ((dados: D) => string);
  gravar(gravacao: Gravacao, dados: D, o: { saida: string; crf: number }): Promise<unknown>;
}

export async function reelsAMao<D>(reels: ReelsAMao<D>): Promise<void> {
  carregarEnv();
  const extras = Object.fromEntries(Object.entries(reels.opcoes ?? {}).map(([nome, padrao]) => [nome, { type: 'string' as const, ...(padrao ? { default: padrao } : {}) }]));
  const { values } = parseArgs({ options: { ...extras, gravar: { type: 'boolean' }, postar: { type: 'boolean' }, video: { type: 'string' }, copia: { type: 'string' }, 'so-legenda': { type: 'boolean' } } });
  const { video, copia } = values as { video?: string; copia?: string };
  const lerDados = () => reels.lerDados(values as Record<string, string | undefined>);
  const { legenda } = reels;
  const legendaPronta = async () => (typeof legenda === 'string' ? legenda : legenda(await lerDados()));

  if (values['so-legenda']) {
    console.log(await legendaPronta());
  } else if (values.gravar) {
    const { armazenamento } = nuvemOuSair();
    const dados = await lerDados();
    console.log(`Legenda:\n${typeof legenda === 'string' ? legenda : legenda(dados)}\n`);
    await comVideoTemporario(reels.nome, async (saida) => {
      await reels.gravar(await import('@liga/renderer/gravacao'), dados, { saida, crf: 18 });
      const url = await subirVideo(armazenamento, reels.nome, saida);
      if (copia) await copyFile(saida, caminhoDoDono(copia));
      console.log(`VIDEO_URL=${url}`);
    });
  } else if (values.postar) {
    if (!video?.startsWith('https://')) return sair('Passe --video com o link do R2 que o --gravar mostrou.');
    const texto = await legendaPronta();
    await comBanco((banco) => publicarReels(banco, { videoUrl: video, legenda: texto, capaEmMs: reels.capaEmMs }));
  } else sair('Use --gravar, --postar --video <link> ou --so-legenda.');
}
