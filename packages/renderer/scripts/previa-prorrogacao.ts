/**
 * Prévia do Intervalo e da Prorrogação (T6, ADR-0210), em quadros parados do Ao Vivo e do Reels:
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-prorrogacao.ts <pasta>
 *
 * Usa uma Partida de Copa simulada, com Prorrogação e sem voz.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-prorrogacao');
await mkdir(pasta, { recursive: true });
const js = await build({ entryPoints: [join(aqui, 'previa-prorrogacao/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
type Janela = { NOMES: string[]; desenhar: (c: HTMLCanvasElement, nome: string) => void };
for (const nome of await pagina.evaluate(() => (globalThis as unknown as Janela).NOMES)) {
  const url = await pagina.evaluate((n) => {
    const c = document.getElementById('c') as HTMLCanvasElement;
    (globalThis as unknown as Janela).desenhar(c, n);
    return c.toDataURL('image/png');
  }, nome);
  await writeFile(join(pasta, `${nome}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
}
await navegador.close();
console.log(pasta);
