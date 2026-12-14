// POC 3D: pnpm exec tsx poc3d/gravar.ts [saida.mp4] [--quadros=30,150]
import { spawnSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { partidaDeTeste } from '../scripts/gravacao.js';
import { Roteiro } from '../src/roteiro.js';
import { Timeline } from '../src/timeline.js';

const fps = 30, saida = process.argv[2] ?? 'poc3d.mp4';
const so = process.argv.find((a) => a.startsWith('--quadros='))?.slice(10).split(',').map(Number);

/** Lances escolhidos (semente, índice) só para a vitrine dos movimentos. */
const ESCOLHAS: [string, number, number[]][] = [
  ['BOLA ROLANDO', 1, [9]],
  ['ESCANTEIO', 1, [7]],
  ['FALTA', 21, [0]],
  ['COBRANCA DE FALTA', 21, [1]],
  ['PENALTI', 19, [19]],
];
const titulos: Record<string, string> = { 'COBRANCA DE FALTA': 'COBRANÇA DE FALTA', PENALTI: 'PÊNALTI' };
let base: ReturnType<typeof partidaDeTeste>;
const cenas = ESCOLHAS.map(([titulo, seed, [indice]]) => {
  const p = partidaDeTeste(seed, 'ONC', 'CAP', undefined, 'LIGA', true);
  base ??= p;
  const tl = new Timeline(p.resultado, p.escalacoes);
  const lance = p.resultado.lances[indice!]!;
  const seg = new Roteiro(tl).segmentos.find((s) => s.tipo === 'LANCE' && s.lance === indice);
  const janela = tl.janelas[indice!]!;
  const quadros = seg
    ? Array.from({ length: Math.round((seg.fim - seg.inicio) * fps) }, (_, i) => tl.estado(new Roteiro(tl).quadroEm(seg.inicio + i / fps).tJogo))
    : Array.from({ length: 7 * fps }, (_, i) => tl.estado(janela.inicio + ((janela.fim - janela.inicio) * i) / (7 * fps)));
  console.log(`${titulo}: ${lance.tipo} ${lance.bolaParada ?? ''} ${seg ? 'ritmo do Reels' : 'ritmo aproximado'}, ${(quadros.length / fps).toFixed(1)} s`);
  const autor = lance.finalizador ?? lance.criador;
  return { protagonista: `${autor.lado}${autor.indice}`, titulo: titulos[titulo] ?? titulo, ataque: lance.ataque, bolaParada: lance.tipo === 'FALTA' ? 'FALTA' : (lance.bolaParada ?? null), quadros };
});
const lado = (l: 'mandante' | 'visitante') => ({ id: base.escalacoes[l].time, nomes: base.nomes![l], numeros: base.numeros![l] });
const dados = { cenas, fps, redondo: process.argv.includes('--redondo'), refinado: process.argv.includes('--refinado'), times: { mandante: lado('mandante'), visitante: lado('visitante') } };

const dir = await mkdtemp(join(tmpdir(), 'poc3d-'));
await build({ entryPoints: [new URL('./cena.ts', import.meta.url).pathname], outfile: join(dir, 'cena.js'), bundle: true, format: 'iife', loader: { '.woff2': 'dataurl', '.png': 'dataurl' }, logLevel: 'warning' });
await writeFile(join(dir, 'index.html'), '<meta charset="utf-8"><body style="margin:0"><script src="cena.js"></script>');
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pag = await nav.newPage();
pag.on('pageerror', (e) => console.error(e.message));
await pag.goto(`file://${dir}/index.html`);
const total: number = await pag.evaluate((d) => { return (window as any).preparar(d).then((q: unknown) => { (window as any).quadro = q; return (q as { total: number }).total; }); }, dados as any);
const inicio = Date.now();
const lista = so ?? Array.from({ length: total }, (_, i) => i);
for (const i of lista) {
  const url: string = await pag.evaluate((n) => (window as any).quadro(n), i);
  await writeFile(join(dir, `q${String(so ? i : i).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1]!, 'base64'));
}
const s = (Date.now() - inicio) / 1000;
console.log(`${lista.length} quadros em ${s.toFixed(1)} s (${((s / lista.length) * 1000).toFixed(0)} ms/quadro). Pasta: ${dir}`);
console.log(JSON.stringify(await pag.evaluate(() => (window as any).quadro.info())));
await nav.close();
if (!so) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, 'q%04d.jpg'), '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida], { stdio: 'inherit' });
