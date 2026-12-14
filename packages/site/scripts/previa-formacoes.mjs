/**
 * Prévia das Formações da T4 no campinho do site e no mini-campo do Capitão (ADR-0163):
 *
 *   CHROME=/usr/bin/google-chrome node scripts/previa-formacoes.mjs <pasta> [pasta-do-src]
 *
 * Gera `formacoes.png` com as 6 Formações. `pasta-do-src` (opcional) troca o `src` do site por
 * outro, para desenhar o "antes" (ex.: um `git archive master packages/site/src`).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createRequire } from 'node:module';

// O Playwright é dependência do renderer (a mesma usada nos Reels).
const { chromium } = createRequire(new URL('../../renderer/package.json', import.meta.url))('playwright');

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-formacoes');
const src = resolve(process.cwd(), process.argv[3] ?? join(aqui, '../src'));
const entrada = join(aqui, '..', '.previa-entrada.ts');
await mkdir(pasta, { recursive: true });
await writeFile(
  entrada,
  `import { FORMACOES_T4, posicoesDaFormacaoT4 } from '@liga/shared';
import { campinho } from '${src}/ui.js';
import { desenhoDaFormacao } from '${src}/formacao.js';
import '${src}/estilo.css';
const NOMES = ['Muuuu', 'Bart', 'Eduardo', 'Felipe', 'Maiar', 'Provesi', 'Brunão', 'Erick', 'Gelado', 'Lucas', 'Isaque'];
const ovrs = [84, 70, 72, 66, 67, 68, 77, 72, 76, 70, 62];
document.body.innerHTML = '<div class="grade">' + FORMACOES_T4.map((f) => {
  const ps = posicoesDaFormacaoT4(f);
  const lista = ps.map((posicao, i) => ({ posicao, time: 'ONC', username: 'j' + i, apelido: NOMES[i], ovr: ovrs[i] }));
  return '<section class="cartao"><h2>' + f + desenhoDaFormacao(f) + '</h2>' + campinho(lista) + '</section>';
}).join('') + '</div>';
`,
);
const css = `.grade{display:grid;grid-template-columns:repeat(3,330px);gap:14px;padding:14px;background:#12301f}.cartao h2{color:#f3e9c9;font:700 22px/1 monospace;margin:0 0 6px}.cartao h2{display:flex;align-items:center;gap:10px}.cartao h2 .mini-campo{order:2}`;
const out = await build({ entryPoints: [entrada], bundle: true, write: false, outdir: pasta, format: 'iife', platform: 'browser', loader: { '.woff2': 'file', '.woff': 'file' }, assetNames: '[name]' });
for (const f of out.outputFiles) await writeFile(join(pasta, f.path.split('/').pop()), f.contents);
await writeFile(join(pasta, 'index.html'), `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href=".previa-entrada.css"><style>body{margin:0;background:#12301f}${css}</style><body><script src=".previa-entrada.js"></script>`);
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 1060, height: 1200 }, deviceScaleFactor: 1 });
await pagina.goto('file://' + join(pasta, 'index.html'));
await pagina.waitForTimeout(800);
await pagina.screenshot({ path: join(pasta, 'formacoes.png'), fullPage: true });
await navegador.close();
console.log(join(pasta, 'formacoes.png'));
