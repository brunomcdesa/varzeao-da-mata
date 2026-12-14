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
const p = partidaDeTeste(11, 'ONC', 'CAP');
const tl = new Timeline(p.resultado, p.escalacoes);
// Mesmo ritmo do Reels: o Roteiro diz qual instante do jogo aparece em cada instante do vídeo.
const rot = new Roteiro(tl);
const seg = rot.segmentos.find((s) => s.tipo === 'LANCE' && tl.janelas[s.lance!]!.lance.tipo === 'GOL')!;
const quadros = Array.from({ length: Math.round((seg.fim - seg.inicio) * fps) }, (_, i) => tl.estado(rot.quadroEm(seg.inicio + i / fps).tJogo));
console.log(`lance de ${(seg.fim - seg.inicio).toFixed(1)} s; Reels inteiro ${rot.duracao.toFixed(0)} s`);
const lado = (l: 'mandante' | 'visitante') => ({ id: p.escalacoes[l].time, nomes: p.nomes![l], numeros: p.numeros![l] });
const dados = { quadros, fps, times: { mandante: lado('mandante'), visitante: lado('visitante') } };

const dir = await mkdtemp(join(tmpdir(), 'poc3d-'));
await build({ entryPoints: [new URL('./cena.ts', import.meta.url).pathname], outfile: join(dir, 'cena.js'), bundle: true, format: 'iife', loader: { '.woff2': 'dataurl', '.png': 'dataurl' }, logLevel: 'warning' });
await writeFile(join(dir, 'index.html'), '<meta charset="utf-8"><body style="margin:0"><script src="cena.js"></script>');
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pag = await nav.newPage();
pag.on('pageerror', (e) => console.error(e.message));
await pag.goto(`file://${dir}/index.html`);
await pag.evaluate((d) => { return (window as any).preparar(d).then((q: unknown) => { (window as any).quadro = q; }); }, dados as any);
const inicio = Date.now();
const lista = so ?? quadros.map((_, i) => i);
for (const i of lista) {
  const url: string = await pag.evaluate((n) => (window as any).quadro(n), i);
  await writeFile(join(dir, `q${String(so ? i : i).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1]!, 'base64'));
}
const s = (Date.now() - inicio) / 1000;
console.log(`${lista.length} quadros em ${s.toFixed(1)} s (${((s / lista.length) * 1000).toFixed(0)} ms/quadro). Pasta: ${dir}`);
await nav.close();
if (!so) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(dir, 'q%04d.jpg'), '-c:v', 'libx264', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida], { stdio: 'inherit' });
