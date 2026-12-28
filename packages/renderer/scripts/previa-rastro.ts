/**
 * Prévia do Rastro de fogo em todo chute (ADR-0224): gol, defesa, fora e trave, em velocidade
 * normal e em câmera lenta (1/4). 2D antes, 2D depois e 3D depois, lado a lado.
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-rastro.ts <pasta>
 */
import { execFileSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-rastro');
await mkdir(join(pasta, 'q'), { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-rastro/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
const pagina = await navegador.newPage();
pagina.on('pageerror', (e) => console.error('[página]', e.message));
await pagina.setContent('<canvas id="c" width="1620" height="960"></canvas>');
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const quantos = (await pagina.evaluate('QUANTOS')) as number;
const foto = async (i: number, s: number, rotulo: string, arquivo: string) => {
  const url = (await pagina.evaluate(`desenhar(${i}, ${s}, ${JSON.stringify(rotulo)}); document.getElementById('c').toDataURL('image/jpeg', 0.92)`)) as string;
  await writeFile(arquivo, Buffer.from(url.split(',')[1]!, 'base64'));
};
const FPS = 30;
let n = 0;
for (let i = 0; i < quantos; i++)
  for (const lento of [1, 4]) {
    const [de, ate] = lento === 1 ? [-1.5, 1] : [-0.6, 0.3];
    for (let q = 0; q < (ate - de) * FPS * lento; q++) await foto(i, de + q / (FPS * lento), lento === 1 ? 'normal' : 'lenta', join(pasta, 'q', `${String(n++).padStart(4, '0')}.jpg`));
  }
for (let i = 0; i < quantos; i++) await foto(i, -0.08, 'foto', join(pasta, `foto-${i}.jpg`));
await navegador.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(pasta, 'q/%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(pasta, 'previa-rastro.mp4')]);
await rm(join(pasta, 'q'), { recursive: true });
