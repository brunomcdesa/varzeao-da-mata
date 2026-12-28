/**
 * Prévia do Rebote no onze (ADR-0225), 2D e 3D lado a lado: gol, zaga afastando e segunda defesa.
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-rebote.ts <pasta>
 */
import { execFileSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-rebote');
await mkdir(join(pasta, 'q'), { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-rebote/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
const pagina = await navegador.newPage();
pagina.on('pageerror', (e) => console.error('[página]', e.message));
await pagina.setContent('<canvas id="c" width="1080" height="960"></canvas>');
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const duracoes = (await pagina.evaluate('DURACOES')) as number[];
const FPS = 30;
let n = 0;
for (const [i, d] of duracoes.entries())
  for (let s = -1.2; s < d + 1.2; s += 1 / FPS) {
    const url = (await pagina.evaluate(`desenhar(${i}, ${s}); document.getElementById('c').toDataURL('image/jpeg', 0.92)`)) as string;
    await writeFile(join(pasta, 'q', `${String(n++).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1]!, 'base64'));
  }
await navegador.close();
console.log(duracoes, n);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(pasta, 'q/%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(pasta, 'previa-rebote.mp4')]);
await rm(join(pasta, 'q'), { recursive: true });
