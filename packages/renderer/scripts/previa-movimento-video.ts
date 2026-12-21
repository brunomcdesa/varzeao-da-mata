/**
 * Vídeo da prévia do movimento de quem está fora do lance na T5: antes e depois lado a lado, uma
 * jogada de cada tipo, no ritmo do Ao Vivo.
 *
 *   CHROME=/opt/pw-browsers/chromium pnpm --filter @liga/renderer exec tsx scripts/previa-movimento-video.ts <pasta>
 */
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-movimento-video');
const FPS = 20;
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-movimento/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
await pagina.addScriptTag({ content: `globalThis.SEED=${process.env.SEED ?? 3};` });
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const escolhidos = (await pagina.evaluate(() => (globalThis as unknown as { INFO: unknown }).INFO)) as { estilo: string; de: number; ate: number }[];
const clipes: string[] = [];
for (const { estilo, de, ate } of escolhidos) {
  for (const novo of [false, true]) {
    const dir = join(pasta, `${estilo}-${novo ? 'depois' : 'antes'}`);
    await mkdir(dir, { recursive: true });
    const n = Math.floor((ate - de) * FPS);
    for (let q = 0; q < n; q++) {
      const url = (await pagina.evaluate(([s, est, nv]) => {
        const c = document.getElementById('c') as HTMLCanvasElement;
        (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, s: number, e: string, n: boolean) => void }).desenhar(c, s as number, est as string, nv as boolean);
        return c.toDataURL('image/png');
      }, [de + q / FPS, estilo, novo] as const)) as string;
      await writeFile(join(dir, `${String(q).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
    }
  }
  const saida = join(pasta, `${estilo}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(pasta, `${estilo}-antes/%04d.png`), '-framerate', String(FPS), '-i', join(pasta, `${estilo}-depois/%04d.png`), '-filter_complex', 'hstack=inputs=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', saida]);
  clipes.push(saida);
}
await navegador.close();
await writeFile(join(pasta, 'lista.txt'), clipes.map((c) => `file '${c}'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(pasta, 'lista.txt'), '-c', 'copy', join(pasta, 'previa-movimento.mp4')]);
console.log(join(pasta, 'previa-movimento.mp4'));
