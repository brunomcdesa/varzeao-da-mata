/**
 * Quadros parados do onze em campo, para comparar o espaço entre os Jogadores:
 *
 *   CHROME=/usr/bin/google-chrome VARIANTES="1.2:0.40:0.83,1.5:0.46:0.86" TEMPOS="8,60,140" \
 *     pnpm --filter @liga/renderer exec tsx scripts/previa-onze-quadros.ts <pasta>
 *
 * Cada variante é `zoom:altura da frente:altura da defesa`. Gera um PNG por variante e tempo (s de Ao Vivo).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-quadros');
const variantes = (process.env.VARIANTES ?? '1.2:0.40:0.83').split(',').map((v) => v.split(':').map(Number) as [number, number, number]);
const tempos = (process.env.TEMPOS ?? '8,60,140').split(',').map(Number);
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-onze/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const [zoom, frente, defesa] of variantes) {
  const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
  await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
  await pagina.addScriptTag({ content: `globalThis.LINHAS=[${frente},${defesa}];` });
  await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
  for (const s of tempos) {
    const url = (await pagina.evaluate(([s2, z]) => {
      const c = document.getElementById('c') as HTMLCanvasElement;
      (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, s: number, t: string, z: number) => void }).desenhar(c, s2!, `zoom ${z} · `, z!);
      return c.toDataURL('image/png');
    }, [s, zoom] as const)) as string;
    await writeFile(join(pasta, `z${zoom}-f${frente}-d${defesa}-t${s}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
  }
  await pagina.close();
}
await navegador.close();
console.log(pasta);
