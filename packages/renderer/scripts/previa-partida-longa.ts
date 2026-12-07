/**
 * Prévia da Partida longa (ADR-0149), sem voz:
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-partida-longa.ts <pasta>
 *
 * Gera lado-a-lado.mp4 (a mesma Partida na T3 e na T4, os primeiros 90 s de Ao Vivo) e
 * partida-t4-acelerada.mp4 (o Ao Vivo inteiro da T4 em 4×).
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-partida-longa');
const FPS = 15;

const ffmpeg = (args: string[]) =>
  new Promise<void>((ok, erro) => {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg ${c}`))));
  });

async function main() {
  await mkdir(pasta, { recursive: true });
  const js = await build({ entryPoints: [join(aqui, 'previa-partida-longa/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
  const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
  await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
  await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
  const info = await pagina.evaluate(() => (globalThis as unknown as { INFO: unknown }).INFO);
  console.log(JSON.stringify(info));
  const gravar = async (nome: string, qual: 'T3' | 'T4', rotulo: string, segundos: number, acelera: number) => {
    const quadros = join(pasta, `quadros-${nome}`);
    await mkdir(quadros, { recursive: true });
    const total = Math.round((segundos / acelera) * FPS);
    for (let i = 0; i < total; i++) {
      const url = await pagina.evaluate(
        ([q, s, r]) => {
          const c = document.getElementById('c') as HTMLCanvasElement;
          (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, q: string, s: number, r: string) => void }).desenhar(c, q, s, r);
          return c.toDataURL('image/png');
        },
        [qual, (i / FPS) * acelera, rotulo] as const,
      );
      await writeFile(join(quadros, `${String(i).padStart(5, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
    }
    await ffmpeg(['-framerate', String(FPS), '-i', join(quadros, '%05d.png'), '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(pasta, `${nome}.mp4`)]);
  };
  await gravar('t3-90s', 'T3', 'T3 (5 min)', 90, 1);
  await gravar('t4-90s', 'T4', 'T4 (8 min)', 90, 1);
  await gravar('partida-t4-acelerada', 'T4', 'T4 em 4x', 480, 4);
  await navegador.close();
  await ffmpeg(['-i', join(pasta, 't3-90s.mp4'), '-i', join(pasta, 't4-90s.mp4'), '-filter_complex', '[0:v][1:v]hstack', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(pasta, 'lado-a-lado.mp4')]);
  console.log(`Prévia em ${pasta}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
