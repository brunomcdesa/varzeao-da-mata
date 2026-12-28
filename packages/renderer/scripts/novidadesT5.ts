/**
 * Prévia (ou gravação, com a voz) dos Reels de novidades da T5 (ADR-0230):
 *   pnpm --filter @liga/renderer exec tsx scripts/novidadesT5.ts <CONTA|LIGA|CAMPO|ASSISTIR|LOJA> <saida.mp4> [--com-voz]
 * ESTADIOS no lugar do nome: o Reels dos Estádios dos Times (ADR-0231).
 * Sem --com-voz sai um vídeo mudo, com a duração mínima de cada cena, e nenhum gasto do Gemini.
 */
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import type { TipoDeReels } from '../src/catalogoDosReels.js';
import { CATALOGO_DOS_REELS, type ReelsDeCartelas } from '../src/catalogoDosReels.js';
import { REELS_DA_T5, type ReelsDaT5 } from '../src/novidadesT5.js';
import type { MinimosDaNarracao } from '../src/roteiroDeCartelas.js';
import { dadosDasNovidadesT5, dadosDosEstadios } from './exemplosDaT5.js';
import { gravarEstadios, gravarNovidadesT5, montarPagina } from './gravacao.js';

const [reels, para] = process.argv.slice(2) as [ReelsDaT5 | 'ESTADIOS', string];
if ((reels !== 'ESTADIOS' && !REELS_DA_T5.includes(reels)) || !para) throw new Error('Uso: novidadesT5.ts <CONTA|LIGA|CAMPO|ASSISTIR|LOJA|ESTADIOS> <saida.mp4> [--com-voz]');
const saida = resolve(process.cwd(), para);
const ligaEm = '2027-01-11';
const tipo: TipoDeReels = reels === 'ESTADIOS' ? 'ESTADIOS' : 'NOVIDADES_T5';
const dados = reels === 'ESTADIOS' ? dadosDosEstadios(ligaEm) : dadosDasNovidadesT5(reels, { ligaEm, mundialAs: 15 });
if (process.argv.includes('--com-voz')) {
  await ('fotos' in dados ? gravarEstadios(dados, { saida }) : gravarNovidadesT5(dados, { saida }));
} else {
  const FPS = 15;
  /** Letras por segundo da locução: quanto a fala deve durar. */
  const RITMO = 15;
  const c = CATALOGO_DOS_REELS[tipo] as ReelsDeCartelas<unknown>;
  const minimos: MinimosDaNarracao = Object.fromEntries(c.narrar(c.roteiro(dados)).map((f) => [f.segmento, { antes: f.texto.length / RITMO + 0.6 }]));
  const dir = await mkdtemp(join(tmpdir(), 'novidades-t5-'));
  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
  pagina.on('pageerror', (e) => console.error('[página]', e.message));
  await pagina.goto(await montarPagina(dir));
  const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f, q]) => window.varzea.prepararReels(q as TipoDeReels, d as never, m as MinimosDaNarracao, f as number), [dados, minimos, FPS, tipo] as [unknown, unknown, number, string]);
  for (let n = 0; n < totalQuadros; n += 30) {
    const fotos = (await pagina.evaluate(([i, q]) => window.varzea.capturar(i!, q!, 0.85), [n, Math.min(30, totalQuadros - n)])) as string[];
    await Promise.all(fotos.map((b, k) => writeFile(join(dir, `${String(n + k).padStart(5, '0')}.jpg`), Buffer.from(b, 'base64'))));
  }
  await navegador.close();
  await mkdir(dirname(saida), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%05d.jpg'), '-vf', 'scale=720:-2', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida]);
  await rm(dir, { recursive: true });
  console.log(`${reels}: ${duracao.toFixed(1)} s (mudo) em ${saida}`);
}
