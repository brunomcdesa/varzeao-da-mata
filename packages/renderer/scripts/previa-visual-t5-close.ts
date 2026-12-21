/**
 * Vídeos em close de cada mudança do visual da T5 (ADR-0203), antes e depois lado a lado: cada
 * momento em velocidade normal e depois em câmera lenta (1/4).
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-visual-t5-close.ts <pasta>
 *   FILTRO="Física" SAIDA=fisica.mp4 ...   (só os momentos com esse texto no nome)
 */
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { VELOCIDADE_AO_VIVO } from '../src/timeline.js';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-visual-t5-close');
const FPS = 30;
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-visual-t5-close/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
if (process.env.FILTRO) await pagina.addScriptTag({ content: `globalThis.FILTRO=${JSON.stringify(process.env.FILTRO)};` });
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const momentos = (await pagina.evaluate(() => (globalThis as unknown as { INFO: unknown }).INFO)) as { nome: string; de: number; ate: number }[];
console.log(momentos.map((m) => m.nome).join(' | '));
const clipes: string[] = [];
for (const [i, m] of momentos.entries()) {
  for (const lento of [1, 4]) {
    const lados: string[] = [];
    for (const novo of [false, true]) {
      const dir = join(pasta, `${i}-${lento}-${novo ? 'depois' : 'antes'}`);
      await mkdir(dir, { recursive: true });
      const n = Math.floor(((m.ate - m.de) / VELOCIDADE_AO_VIVO) * FPS * lento);
      for (let q = 0; q < n; q++) {
        const t = m.de + (q / (FPS * lento)) * VELOCIDADE_AO_VIVO;
        const url = (await pagina.evaluate(([ii, tt, nv, rot]) => {
          const c = document.getElementById('c') as HTMLCanvasElement;
          (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, i: number, t: number, n: boolean, r: string) => void }).desenhar(c, ii as number, tt as number, nv as boolean, rot as string);
          return c.toDataURL('image/png');
        }, [i, t, novo, lento === 1 ? 'velocidade normal' : 'câmera lenta (1/4)'] as const)) as string;
        await writeFile(join(dir, `${String(q).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
      }
      lados.push(dir);
    }
    const saida = join(pasta, `${i}-${lento}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(lados[0]!, '%04d.png'), '-framerate', String(FPS), '-i', join(lados[1]!, '%04d.png'), '-filter_complex', 'hstack=inputs=2', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', saida]);
    clipes.push(saida);
  }
}
await navegador.close();
await writeFile(join(pasta, 'lista.txt'), clipes.map((c) => `file '${c}'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(pasta, 'lista.txt'), '-c', 'copy', join(pasta, process.env.SAIDA ?? 'previa-visual-t5-close.mp4')]);
console.log(join(pasta, process.env.SAIDA ?? 'previa-visual-t5-close.mp4'));
