/**
 * Prévia do Treino jogável (ADR-0159), sem voz:
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-treino.ts <pasta>
 *
 * Gera treino.mp4 e quadros PNG de cada tela.
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-treino');
/** `todos`: um trecho de cada treino (treinos.mp4); sem nada, a sessão de Finalização (treino.mp4). */
const modo = process.argv[3];
const todos = modo === 'todos';
const reels = modo === 'reels';
const FPS = 30;

const ffmpeg = (args: string[]) =>
  new Promise<void>((ok, erro) => {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg ${c}`))));
  });

async function main() {
  await mkdir(pasta, { recursive: true });
  const js = await build({ entryPoints: [join(aqui, 'previa-treino/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', loader: { '.woff2': 'dataurl', '.png': 'dataurl' } });
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
  await pagina.setContent('<canvas id="c" width="1080" height="1920"></canvas>');
  await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
  await pagina.evaluate(() => (globalThis as unknown as { PRONTO: Promise<unknown> }).PRONTO);
  const duracao = await pagina.evaluate((n) => (globalThis as unknown as Record<string, number>)[n]!, reels ? 'DURACAO_REELS' : todos ? 'DURACAO_TODOS' : 'DURACAO');
  const quadros = join(pasta, 'quadros');
  await mkdir(quadros, { recursive: true });
  const total = duracao * FPS;
  for (let i = 0; i < total; i++) {
    const url = await pagina.evaluate(([t, fn]) => {
      const c = document.getElementById('c') as HTMLCanvasElement;
      (globalThis as unknown as Record<string, (c: HTMLCanvasElement, t: number) => void>)[fn as string]!(c, t as number);
      return c.toDataURL('image/png');
    }, [i / FPS, reels ? 'desenharReels' : todos ? 'desenharTodos' : 'desenhar'] as const);
    await writeFile(join(quadros, `${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
  }
  await ffmpeg(['-framerate', String(FPS), '-i', join(quadros, '%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(pasta, reels ? 'reels-treino.mp4' : todos ? 'treinos.mp4' : 'treino.mp4')]);
  await navegador.close();
  console.log(`Prévia em ${pasta}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
