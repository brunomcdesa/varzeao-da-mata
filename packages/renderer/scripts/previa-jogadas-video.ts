/**
 * Vídeo da prévia das Jogadas da T5 (ADR-0212): um lance de cada Formação fazendo a sua Jogada.
 *
 *   CHROME=/opt/pw-browsers/chromium pnpm --filter @liga/renderer exec tsx scripts/previa-jogadas-video.ts <pasta>
 */
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-jogadas-video');
const FPS = 20;
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-jogadas/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const clipes = (await pagina.evaluate(() => (globalThis as unknown as { INFO: unknown }).INFO)) as { formacao: string; de: number; ate: number }[];
const saidas: string[] = [];
for (const [i, { formacao, de, ate }] of clipes.entries()) {
  const dir = join(pasta, `clipe-${i}`);
  await mkdir(dir, { recursive: true });
  // Um pouco antes do lance, para ver a Jogada nascer.
  const ini = Math.max(0, de - 0.5);
  const n = Math.floor((ate - ini) * FPS);
  for (let q = 0; q < n; q++) {
    const url = (await pagina.evaluate(([k, s]) => {
      const c = document.getElementById('c') as HTMLCanvasElement;
      (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, k: number, s: number) => void }).desenhar(c, k as number, s as number);
      return c.toDataURL('image/png');
    }, [i, ini + q / FPS] as const)) as string;
    await writeFile(join(dir, `${String(q).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
  }
  const saida = join(pasta, `clipe-${i}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.png'), '-pix_fmt', 'yuv420p', '-c:v', 'libx264', saida]);
  saidas.push(saida);
  console.log(`${formacao}: ${(ate - ini).toFixed(1)} s`);
}
await navegador.close();
await writeFile(join(pasta, 'lista.txt'), saidas.map((c) => `file '${c}'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(pasta, 'lista.txt'), '-c', 'copy', join(pasta, 'previa-jogadas.mp4')]);
console.log(join(pasta, 'previa-jogadas.mp4'));
