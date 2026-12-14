/**
 * Prévia do onze em campo (ADR-0148/0160), sem voz:
 *
 *   CHROME=/usr/bin/google-chrome pnpm --filter @liga/renderer exec tsx scripts/previa-onze.ts <pasta>
 *
 * Gera compilado.mp4 (uma jogada de cada rota, em velocidade de Ao Vivo) e ao-vivo-90s.mp4
 * (os primeiros 90 s do Ao Vivo, com a câmera seguindo a bola).
 */
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-onze');
const FPS = 20;
const ffmpeg = (args: string[]) =>
  new Promise<void>((ok, erro) => {
    const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg ${c}`))));
  });

async function main() {
  await mkdir(pasta, { recursive: true });
  const js = await build({ entryPoints: [join(aqui, 'previa-onze/pagina.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
  const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const pagina = await navegador.newPage({ viewport: { width: 540, height: 960 } });
  await pagina.setContent('<canvas id="c" width="540" height="960"></canvas>');
  await pagina.addScriptTag({ content: js.outputFiles[0]!.text });
  const info = (await pagina.evaluate(() => (globalThis as unknown as { INFO: unknown }).INFO)) as { escolhidos: { nome: string; de: number; ate: number }[] };
  console.log(JSON.stringify(info));
  const CAMPOS = (process.env.CAMPOS ?? '1.5,2').split(',').map(Number);
  const quadro = async (s: number, texto: string, campo: number) =>
    Buffer.from(
      (
        await pagina.evaluate(
          ([s2, t2, c2]) => {
            const c = document.getElementById('c') as HTMLCanvasElement;
            (globalThis as unknown as { desenhar: (c: HTMLCanvasElement, s: number, t: string, z: number) => void }).desenhar(c, s2, t2, c2);
            return c.toDataURL('image/png');
          },
          [s, texto, campo] as const,
        )
      ).split(',')[1]!,
      'base64',
    );
  const gravar = async (nome: string, trechos: { de: number; ate: number; texto: string }[], campo: number) => {
    const q = join(pasta, `quadros-${nome}`);
    await mkdir(q, { recursive: true });
    let n = 0;
    for (const t of trechos) for (let s = t.de; s < t.ate; s += 1 / FPS) await writeFile(join(q, `${String(n++).padStart(5, '0')}.png`), await quadro(s, t.texto, campo));
    await ffmpeg(['-framerate', String(FPS), '-i', join(q, '%05d.png'), '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(pasta, `${nome}.mp4`)]);
  };
  const nomes: string[] = [];
  for (const campo of CAMPOS) {
    const nome = `campo-${String(campo).replace('.', '_')}x`;
    await gravar(nome, info.escolhidos.map((x) => ({ de: Math.max(0, x.de - 1), ate: x.ate + 1.5, texto: `Campo ${String(campo).replace('.', ',')}× · ` })), campo);
    nomes.push(join(pasta, `${nome}.mp4`));
  }
  // Lado a lado, para comparar.
  await ffmpeg([...nomes.flatMap((n) => ['-i', n]), '-filter_complex', `${nomes.map((_, i) => `[${i}:v]`).join('')}hstack=inputs=${nomes.length}`, '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', join(pasta, 'comparacao.mp4')]);
  await navegador.close();
  console.log(`Prévia em ${pasta}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
