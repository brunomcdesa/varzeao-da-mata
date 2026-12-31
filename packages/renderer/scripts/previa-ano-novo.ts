/**
 * Arte de Ano Novo para o perfil: post (1080 × 1350) e Story (1080 × 1920) em PNG.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-ano-novo.ts <pasta>
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.env.INIT_CWD ?? process.cwd(), process.argv[2] ?? 'ano-novo');
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-ano-novo/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2022', loader: { '.woff2': 'dataurl', '.png': 'dataurl' } });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
try {
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (e) => console.error('[página]', e.message));
  await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
  for (const qual of ['post', 'story'] as const) {
    const url = await pagina.evaluate((q) => (globalThis as unknown as { arteDeAnoNovo: (q: string) => Promise<string> }).arteDeAnoNovo(q), qual);
    const arquivo = join(pasta, `ano-novo-${qual}.png`);
    await writeFile(arquivo, Buffer.from(url.split(',')[1]!, 'base64'));
    console.log(arquivo);
  }
} finally {
  await navegador.close();
}
