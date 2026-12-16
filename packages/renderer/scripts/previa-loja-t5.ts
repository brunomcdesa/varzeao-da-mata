/**
 * Prévia da Loja da T5, sem voz: três pranchas e um vídeo curto das comemorações.
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-loja-t5.ts <pasta>
 */
import { spawnSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-loja-t5');
await mkdir(join(pasta, 'q'), { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-loja-t5/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const fonte = await build({ stdin: { contents: "import f from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2'; globalThis.FONTE = f;", resolveDir: aqui }, bundle: true, write: false, loader: { '.woff2': 'dataurl' }, format: 'iife' });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage();
pagina.on('pageerror', (e) => console.error('[página]', e.message));
await pagina.setContent('<canvas id="c"></canvas>');
await pagina.addScriptTag({ content: fonte.outputFiles[0]!.text });
await pagina.evaluate(async () => { const f = new FontFace('Jersey 10', `url(${(globalThis as never as { FONTE: string }).FONTE})`); await f.load(); document.fonts.add(f); });
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const foto = async (fn: string, arquivo: string, t = 0, tipo: 'image/png' | 'image/jpeg' = 'image/png') => {
  const url = await pagina.evaluate(([f, s, m]) => { const c = document.getElementById('c') as HTMLCanvasElement; (globalThis as never as Record<string, (c: CanvasRenderingContext2D, t: number) => void>)[f]!(c.getContext('2d')!, s); return c.toDataURL(m, 0.95); }, [fn, t, tipo] as const);
  await writeFile(join(pasta, arquivo), Buffer.from(url.split(',')[1]!, 'base64'));
};
await foto('itens', 'itens.png');
await foto('tecnico', 'tecnico.png');
await foto('comemoracoes', 'comemoracoes.png');
await foto('escolha', 'escolha.png', 1.3);
for (let i = 0; i < 120; i++) await foto('escolha', `q/${String(i).padStart(3, '0')}.jpg`, i / 20, 'image/jpeg');
await navegador.close();
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '20', '-i', join(pasta, 'q/%03d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', join(pasta, 'comemoracoes.mp4')], { stdio: 'inherit' });
await rm(join(pasta, 'q'), { recursive: true });
