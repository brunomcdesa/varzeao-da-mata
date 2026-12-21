/**
 * Prévia do movimento de quem está fora do lance na T5: o mesmo lance, antes e depois.
 *
 *   CHROME=/opt/pw-browsers/chromium pnpm --filter @liga/renderer exec tsx scripts/previa-movimento.ts <pasta>
 *
 * Gera `<estilo>-antes.png` e `<estilo>-depois.png` (tabela, drible, chute de longe, lançamento).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-movimento');
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-movimento/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
await pagina.addScriptTag({ content: `globalThis.SEED=${process.env.SEED ?? 21};` });
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const escolhidos = (await pagina.evaluate(() => (globalThis as unknown as { INFO: { estilo: string; segundos: number }[] }).INFO)) as { estilo: string; segundos: number }[];
for (const { estilo, segundos } of escolhidos) {
  for (const novo of [false, true]) {
    const url = (await pagina.evaluate(([s, est, n]) => {
      const c = document.getElementById('c') as HTMLCanvasElement;
      (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, s: number, e: string, n: boolean) => void }).desenhar(c, s as number, est as string, n as boolean);
      return c.toDataURL('image/png');
    }, [segundos, estilo, novo] as const)) as string;
    await writeFile(join(pasta, `${estilo.toLowerCase()}-${novo ? 'depois' : 'antes'}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
  }
}
await navegador.close();
console.log(pasta, escolhidos.map((x) => x.estilo).join(', '));
