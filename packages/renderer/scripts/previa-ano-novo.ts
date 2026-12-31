/**
 * Arte de Ano Novo para o perfil: post (1080 × 1350) e Story (1080 × 1920) em PNG, e o Reels de 15 s.
 *
 *   pnpm --filter @liga/renderer exec tsx scripts/previa-ano-novo.ts <pasta>
 */
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { exportarArteDeAnoNovo, gravarAnoNovo } from './anoNovo.js';

const pasta = resolve(process.env.INIT_CWD ?? process.cwd(), process.argv[2] ?? 'ano-novo');
await mkdir(pasta, { recursive: true });
await exportarArteDeAnoNovo('post', join(pasta, 'ano-novo-post.png'));
await exportarArteDeAnoNovo('story', join(pasta, 'ano-novo-story.png'));
await gravarAnoNovo({ saida: join(pasta, 'ano-novo.mp4') });
console.log(pasta);
