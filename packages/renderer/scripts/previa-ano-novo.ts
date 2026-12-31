/**
 * Arte de Ano Novo para o perfil: post (1080 × 1350) e Story (1080 × 1920) em PNG, e o Reels de 15 s
 * (1080 × 1920) com o tema da Liga.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-ano-novo.ts <pasta>
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { DURACAO_DO_STORY, codificarWav, trilhaDoStory } from '../src/audio.js';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.env.INIT_CWD ?? process.cwd(), process.argv[2] ?? 'ano-novo');
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-ano-novo/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', loader: { '.woff2': 'dataurl', '.png': 'dataurl' } });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
try {
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (e) => console.error('[página]', e.message));
  await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
  for (const qual of ['post', 'story'] as const) {
    const url = await pagina.evaluate((q) => (globalThis as unknown as { arteDeAnoNovo: (q: string) => Promise<string> }).arteDeAnoNovo(q), qual);
    const arquivo = join(pasta, `ano-novo-${qual}.png`);
    await writeFile(arquivo, Buffer.from(url.split(',')[1]!, 'base64'));
    console.log(arquivo);
  }

  const FPS = 30;
  const audio = join(pasta, 'trilha.wav');
  const video = join(pasta, 'ano-novo.mp4');
  const { esq, dir } = trilhaDoStory();
  await writeFile(audio, codificarWav(esq, dir));
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-', '-i', audio,
    '-map', '0:v', '-map', '1:a', '-t', String(DURACAO_DO_STORY),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', video,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fim = once(ff, 'close');
  const total = DURACAO_DO_STORY * FPS;
  for (let n = 0; n < total; n += 15) {
    const tempos = Array.from({ length: Math.min(15, total - n) }, (_, i) => (n + i) / FPS);
    const quadros = await pagina.evaluate((ts) => (globalThis as unknown as { quadrosDeAnoNovo: (ts: number[]) => Promise<string[]> }).quadrosDeAnoNovo(ts), tempos);
    for (const q of quadros) if (!ff.stdin.write(Buffer.from(q, 'base64'))) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [codigo] = await fim;
  if (codigo !== 0) throw new Error(`ffmpeg saiu com código ${codigo}`);
  await rm(audio);
  console.log(video);
} finally {
  await navegador.close();
}
