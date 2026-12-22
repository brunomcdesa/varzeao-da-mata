/**
 * Vídeo da prévia da Jogada em passos (ADR-0210): o mesmo minuto de jogo no Ao Vivo, em tempo real,
 * sem e com os passos, lado a lado.
 *
 * BUSCA=1: os dois lados na T5, sem e com a bola solta buscada (quem joga corre até ela).
 *
 *   SEED=3 DURACAO=40 pnpm --filter @liga/renderer exec tsx scripts/previa-jogada-em-passos.ts <pasta>
 */
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-jogada-em-passos');
const FPS = 24;
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-jogada-em-passos/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
await pagina.addScriptTag({ content: `globalThis.SEED=${process.env.SEED ?? 3};globalThis.DURACAO=${process.env.DURACAO ?? 40};globalThis.BUSCA=${process.env.BUSCA ? 1 : 0};` });
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const { de, ate } = (await pagina.evaluate(() => (globalThis as unknown as { INFO: unknown }).INFO)) as { de: number; ate: number };
for (const novo of [false, true]) {
  const dir = join(pasta, novo ? 'depois' : 'antes');
  await mkdir(dir, { recursive: true });
  const n = Math.floor((ate - de) * FPS);
  for (let q = 0; q < n; q++) {
    const url = (await pagina.evaluate(([s, nv]) => {
      const c = document.getElementById('c') as HTMLCanvasElement;
      (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, s: number, n: boolean) => void }).desenhar(c, s as number, nv as boolean);
      return c.toDataURL('image/png');
    }, [de + q / FPS, novo] as const)) as string;
    await writeFile(join(dir, `${String(q).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
  }
}
await navegador.close();
const saida = join(pasta, 'previa-jogada-em-passos.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(pasta, 'antes/%04d.png'), '-framerate', String(FPS), '-i', join(pasta, 'depois/%04d.png'), '-filter_complex', 'hstack=inputs=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '24', saida]);
console.log(saida);
