/** Reels de Ano Novo (15 s, 1080 × 1920, com o tema da Liga) e as artes paradas, da mesma página. */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium, type Page } from 'playwright';
import { DURACAO_DO_STORY, codificarWav, trilhaDoStory } from '../src/audio.js';

const aqui = dirname(fileURLToPath(import.meta.url));
const FPS = 30;

async function comPagina<T>(usar: (pagina: Page) => Promise<T>): Promise<T> {
  const js = await build({ entryPoints: [join(aqui, 'previa-ano-novo/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', loader: { '.woff2': 'dataurl', '.png': 'dataurl' } });
  const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  try {
    const pagina = await navegador.newPage();
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
    return await usar(pagina);
  } finally {
    await navegador.close();
  }
}

export async function exportarArteDeAnoNovo(qual: 'post' | 'story', saida: string): Promise<void> {
  await comPagina(async (pagina) => {
    const url = await pagina.evaluate((q) => (globalThis as unknown as { arteDeAnoNovo: (q: string) => Promise<string> }).arteDeAnoNovo(q), qual);
    await writeFile(saida, Buffer.from(url.split(',')[1]!, 'base64'));
  });
}

export async function gravarAnoNovo(o: { saida: string; crf?: number }): Promise<{ duracao: number }> {
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-ano-novo-'));
  try {
    const audio = join(pasta, 'trilha.wav');
    const { esq, dir } = trilhaDoStory();
    await writeFile(audio, codificarWav(esq, dir));
    await comPagina(async (pagina) => {
      const ff = spawn('ffmpeg', [
        '-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-', '-i', audio,
        '-map', '0:v', '-map', '1:a', '-t', String(DURACAO_DO_STORY),
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', String(o.crf ?? 16), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', o.saida,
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
    });
    return { duracao: DURACAO_DO_STORY };
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}
