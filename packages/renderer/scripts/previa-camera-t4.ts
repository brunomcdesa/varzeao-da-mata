/**
 * Prévia das duas câmeras da T4 (ADR-0148), 11 contra 11, sem voz:
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-camera-t4.ts <pasta>
 *
 * Gera camera-segue-a-bola.mp4, campo-inteiro.mp4, lado-a-lado.mp4 e um quadro de cada (PNG).
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-camera-t4');
const FPS = 30;

const ffmpeg = (args: string[]) =>
  new Promise<void>((ok, erro) => {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg ${c}`))));
  });

async function main() {
  await mkdir(pasta, { recursive: true });
  const js = await build({ entryPoints: [join(aqui, 'previa-camera-t4/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
  await pagina.setContent('<canvas id="c" width="1080" height="1920"></canvas>');
  await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
  const duracao = await pagina.evaluate(() => (globalThis as unknown as { DURACAO: number }).DURACAO);
  for (const [modo, nome] of [['CAMERA', 'camera-segue-a-bola'], ['CAMPO', 'campo-inteiro']] as const) {
    const quadros = join(pasta, `quadros-${nome}`);
    await mkdir(quadros, { recursive: true });
    const total = duracao * FPS;
    for (let i = 0; i < total; i++) {
      const url = await pagina.evaluate(
        ([m, t]) => {
          const c = document.getElementById('c') as HTMLCanvasElement;
          (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, m: string, t: number) => void }).desenhar(c, m, t);
          return c.toDataURL('image/png');
        },
        [modo, i / FPS] as const,
      );
      await writeFile(join(quadros, `${String(i).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
    }
    await ffmpeg(['-framerate', String(FPS), '-i', join(quadros, '%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(pasta, `${nome}.mp4`)]);
    await ffmpeg(['-i', join(quadros, '0170.png'), join(pasta, `${nome}.png`)]);
  }
  await navegador.close();
  await ffmpeg(['-i', join(pasta, 'camera-segue-a-bola.mp4'), '-i', join(pasta, 'campo-inteiro.mp4'), '-filter_complex', '[0:v]scale=540:960[a];[1:v]scale=540:960[b];[a][b]hstack', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(pasta, 'lado-a-lado.mp4')]);
  console.log(`Prévia em ${pasta}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
