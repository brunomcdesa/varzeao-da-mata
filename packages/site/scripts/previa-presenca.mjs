/**
 * Prévia, no tamanho de um celular, da Presença no Plano do Time (ADR-0216):
 *
 *   node scripts/previa-presenca.mjs <pasta>
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { chromium } = createRequire(new URL('../../renderer/package.json', import.meta.url))('playwright');
const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-presenca');
const entrada = join(aqui, '..', '.previa-presenca.ts');
await mkdir(pasta, { recursive: true });
await writeFile(
  entrada,
  `import { blocoDoPlanoT3 } from '${join(aqui, '../src/painelDoTime.js')}';
import { definirOnzeNoSite } from '${join(aqui, '../src/planoDoTime.js')}';
import { campinho } from '${join(aqui, '../src/ui.js')}';
import '${join(aqui, '../src/estilo.css')}';
definirOnzeNoSite(true);
const pos = ['GOL', 'LAT', 'ZAG', 'ZAG', 'LAT', 'MEI', 'MEI', 'PON', 'PON', 'ATA', 'ATA', 'ATA', 'ZAG', 'MEI'];
const nomes = ['Felipe', 'Tião', 'Eduardo', 'Zeca', 'Nando', 'Bart', 'Rui', 'Lia', 'Caio', 'Muuuu', 'Ana', 'Beto', 'Dudu', 'Nina'];
const elenco = nomes.map((nome, i) => ({ id: String(i + 1), nome, posicao: pos[i], ovr: 62 + (i * 5) % 14 }));
const confirmados = ['1', '3', '6', '8', '10', '11', '12'];
const titulares = elenco.slice(0, 11).map((x) => ({ posicao: x.posicao, jogadorId: x.id, ovr: x.ovr }));
const vagas = Object.fromEntries(['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'].map((x) => [x, { ocupadas: 2, limite: 4, fila: 0 }]));
const p = {
  papel: 'TECNICO', tecnicoObrigatorio: true, time: 'ONC', tecnico: { username: 'seu.tonho', apelido: null }, capitao: null,
  jogo: { apito: '2026-12-27T18:00:00Z', adversario: 'LOB' },
  plano: { postura: 'EQUILIBRADA', formacao: '4-4-2', fixados: [], escanteio: [], marcacao: null, sugestao: null, confirmados, provavel: { titulares, banco: ['12', '13', '14'] } },
  elenco, vagas,
};
const el = document.getElementById('raiz');
el.innerHTML = String(blocoDoPlanoT3(p, new Date('2026-12-26T12:00:00Z'))) + '<h2 class="secao">Escalação provável <small>se o Corte fosse agora · 4-4-2</small></h2>' +
  String(campinho(elenco.slice(0, 11).map((x) => ({ posicao: x.posicao, time: 'ONC', username: x.nome.toLowerCase(), apelido: x.nome, ovr: x.ovr, confirmou: confirmados.includes(x.id) })))) + '<p class="legenda"><span class="nc-visto">✓</span> confirmou Presença. Muda a cada confirmação, até o Corte.</p>';
if (location.search) el.querySelector('details.escolhas-no-time').open = true;
`,
);
const out = await build({ entryPoints: [entrada], bundle: true, write: false, outdir: pasta, format: 'iife', platform: 'browser', loader: { '.woff2': 'file', '.woff': 'file', '.png': 'dataurl', '.svg': 'dataurl' }, logLevel: 'error' });
await rm(entrada);
for (const f of out.outputFiles) await writeFile(join(pasta, f.path.split('/').pop()), f.contents);
await writeFile(join(pasta, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href=".previa-presenca.css"><body><main id="raiz" style="max-width:420px;margin:0 auto;padding:10px"></main><script src=".previa-presenca.js"></script>`);
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
await pagina.goto('file://' + join(pasta, 'index.html'));
await pagina.waitForTimeout(600);
await pagina.screenshot({ path: join(pasta, 'presenca.png'), fullPage: true });
await pagina.goto('file://' + join(pasta, 'index.html') + '?fixar=1');
await pagina.waitForTimeout(600);
await pagina.locator('form[data-tipo="FIXADOS"]').screenshot({ path: join(pasta, 'fixar.png') });
await navegador.close();
console.log(pasta);
