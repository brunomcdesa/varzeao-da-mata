/**
 * Prévia, no tamanho de um celular, do Plano do Time com a Pressão (ADR-0208, T5):
 *
 *   CHROME=/usr/bin/google-chrome node scripts/previa-pressao.mjs <pasta>
 *
 * Gera `plano-antes.png` (sem Pressão, como na T4) e `plano-depois.png` (T5, com a escolha aberta).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { chromium } = createRequire(new URL('../../renderer/package.json', import.meta.url))('playwright');
const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-pressao');
const entrada = join(aqui, '..', '.previa-pressao.ts');
await mkdir(pasta, { recursive: true });
await writeFile(
  entrada,
  `import { blocoDoPlanoT3 } from '${join(aqui, '../src/painelDoTime.js')}';
import { definirOnzeNoSite } from '${join(aqui, '../src/planoDoTime.js')}';
import '${join(aqui, '../src/estilo.css')}';
definirOnzeNoSite(true);
const elenco = ['Muuuu', 'Bart', 'Eduardo', 'Felipe'].map((n, i) => ({ id: String(i + 1), username: n.toLowerCase(), apelido: n, posicao: ['ATA', 'MEI', 'ZAG', 'GOL'][i], ovr: 70 }));
const base = (pressao) => ({
  papel: 'TECNICO', tecnicoObrigatorio: true, time: 'ONC', tecnico: { username: 'seu.tonho', apelido: null }, capitao: null,
  jogo: { apito: '2026-12-27T18:00:00Z', adversario: 'LOB' },
  plano: { postura: 'EQUILIBRADA', ...(pressao ? { pressao } : {}), formacao: '4-4-2', fixados: [], escanteio: [], marcacao: null, sugestao: null },
  elenco, vagas: {},
});
const quem = new URLSearchParams(location.search).get('t5');
const el = document.getElementById('raiz');
el.innerHTML = String(blocoDoPlanoT3(base(quem ? 'ALTA' : undefined), new Date('2026-12-26T12:00:00Z')));
const d = el.querySelector('details'); if (d) d.open = true;
`,
);
const out = await build({ entryPoints: [entrada], bundle: true, write: false, outdir: pasta, format: 'iife', platform: 'browser', loader: { '.woff2': 'file', '.woff': 'file', '.png': 'dataurl', '.svg': 'dataurl' }, logLevel: 'error' });
for (const f of out.outputFiles) await writeFile(join(pasta, f.path.split('/').pop()), f.contents);
await writeFile(join(pasta, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href=".previa-pressao.css"><body><main id="raiz" style="max-width:420px;margin:0 auto;padding:10px"></main><script src=".previa-pressao.js"></script>`);
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const [nome, q] of [['plano-antes', ''], ['plano-depois', '?t5=1']]) {
  const pagina = await navegador.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
  await pagina.goto('file://' + join(pasta, 'index.html') + q);
  await pagina.waitForTimeout(600);
  await pagina.screenshot({ path: join(pasta, nome + '.png'), fullPage: true });
}
await navegador.close();
console.log(pasta);
