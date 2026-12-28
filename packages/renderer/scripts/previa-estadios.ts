/**
 * Prévia dos Estádios dos Times (ADR-0231): Reels, Visão 3D e a Marca de perto, um arquivo por Time.
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-estadios.ts <pasta> [CAP ONC ...]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-estadios');
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-estadios/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const fonte = await build({ stdin: { contents: "import f from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2'; import p from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2'; globalThis.FONTE = { 'Jersey 10': f, 'Pixelify Sans': p };", resolveDir: aqui }, bundle: true, write: false, loader: { '.woff2': 'dataurl' }, format: 'iife' });
const navegador = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pagina = await navegador.newPage();
pagina.on('pageerror', (e) => console.error('[página]', e.message));
await pagina.setContent('<canvas id="c" width="1620" height="1040"></canvas>');
await pagina.addScriptTag({ content: fonte.outputFiles[0]!.text });
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
await pagina.evaluate('preparar()');
pagina.on('console', (m) => console.log(m.text()));
const times = process.argv.length > 3 ? process.argv.slice(3) : ((await pagina.evaluate('TIMES')) as string[]);
for (const time of times) {
  const neutro = time === 'NEUTRO';
  const url = (await pagina.evaluate(`desenhar(${JSON.stringify(neutro ? 'ONC' : time)}, ${neutro}); document.getElementById('c').toDataURL('image/jpeg', 0.92)`)) as string;
  await writeFile(join(pasta, `${time}.jpg`), Buffer.from(url.split(',')[1]!, 'base64'));
  if (!neutro) await writeFile(join(pasta, `${time}-perto.jpg`), Buffer.from(((await pagina.evaluate('perto')) as string).split(',')[1]!, 'base64'));
}
await navegador.close();
