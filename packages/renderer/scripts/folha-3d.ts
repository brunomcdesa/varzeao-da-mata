/**
 * Grava a folha de quadros da Visão 3D que o Reels "Novo jeito de assistir" mostra (ADR-0230). Só
 * precisa rodar de novo se o 3D mudar de cara:
 *   pnpm --filter @liga/renderer exec tsx scripts/folha-3d.ts [semente]
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { QUATRO_QUATRO_DOIS_T5 } from '@liga/shared';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { FOLHA_3D, partidaDaT5 } from './exemplosDaT5.js';

const { arquivo, ...folha } = FOLHA_3D;
const js = await build({ entryPoints: [fileURLToPath(new URL('./folha-3d/pagina.ts', import.meta.url))], bundle: true, write: false, format: 'iife', platform: 'browser', loader: { '.woff2': 'dataurl' } });
const navegador = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pagina = await navegador.newPage();
pagina.on('pageerror', (e) => console.error('[página]', e.message));
await pagina.setContent('<canvas id="c"></canvas>');
await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
const partida = partidaDaT5(Number(process.argv[2] ?? 1), ['ONC', QUATRO_QUATRO_DOIS_T5], ['ARA', '4-3-3']);
const o = { ...folha, largura: 400, altura: 600, antes: 5 };
await pagina.evaluate(([p, x]) => (globalThis as unknown as { montar: (p: unknown, x: unknown) => Promise<void> }).montar(p, x), [partida, o] as const);
const AQUECE = 30;
for (let k = -AQUECE; k < folha.quadros; k++) await pagina.evaluate((n) => (globalThis as unknown as { quadro: (n: number) => void }).quadro(n), k);
const url = await pagina.evaluate(() => (document.getElementById('c') as HTMLCanvasElement).toDataURL('image/jpeg', 0.72));
await writeFile(arquivo, Buffer.from(url.split(',')[1]!, 'base64'));
await navegador.close();
console.log(`${arquivo}: ${(url.length * 0.75 / 1e6).toFixed(1)} MB`);
