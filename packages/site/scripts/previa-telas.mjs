/**
 * Prévia, no tamanho de um celular, do campinho de 11 e das estrelas de Título (ADR-0165):
 *
 *   CHROME=/usr/bin/google-chrome node scripts/previa-telas.mjs <pasta> [pasta-do-src] [--depois]
 *
 * `pasta-do-src` troca o `src` do site (para o "antes"); `--depois` usa as chamadas novas do escudo.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { chromium } = createRequire(new URL('../../renderer/package.json', import.meta.url))('playwright');
const aqui = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const depois = process.argv.includes('--depois');
const pasta = resolve(process.cwd(), args[0] ?? 'previa-telas');
const src = resolve(process.cwd(), args[1] ?? join(aqui, '../src'));
const entrada = join(aqui, '..', '.previa-telas.ts');
await mkdir(pasta, { recursive: true });
await writeFile(
  entrada,
  `import { posicoesDaFormacaoT4, IDENTIDADE } from '@liga/shared';
import { definirEstrelas } from '@liga/renderer';
import { campinho, escudoImg, taca } from '${src}/ui.js';
import '${src}/estilo.css';
definirEstrelas({ ARA: { ouro: 1, prata: 0 }, BOT: { ouro: 1, prata: 0 } });
const NOMES = ['Muuuu', 'Bart', 'Eduardo', 'Felipe', 'Maiar', 'Provesi', 'Brunão', 'Erick', 'Gelado', 'Lucas', 'Isaque'];
const lista = posicoesDaFormacaoT4('4-3-3').map((posicao, i) => ({ posicao, time: 'ONC', username: 'j' + i, apelido: NOMES[i], ovr: 60 + i }));
const cor = (t) => 'style="--cor:' + IDENTIDADE[t].primaria + ';--cor2:' + IDENTIDADE[t].secundaria + ';--sobre:#fff"';
const cartaz = (t) => '<li><a class="cartaz-time" href="#" ' + cor(t) + '>' + escudoImg(t, 3) + '<span class="nome">' + IDENTIDADE[t].nome + '</span><span class="bordao">“bordão do time”</span><span class="numeros"><span>1º</span><span>13 jogadores</span></span></a></li>';
const opcao = ${depois ? "{ reservar: true }" : '{}'};
document.body.innerHTML = '<main style="padding:0 12px">'
  + '<h2 class="secao">Escalação provável <small>próximo jogo · 4-3-3</small></h2>' + campinho(lista)
  + '<ul class="grade-times">' + cartaz('ARA') + cartaz('BOT') + '</ul>'
  + '<div class="destaque"><p class="destaque-rotulo">Próximo jogo em 3 horas</p><div class="destaque-confronto"><a class="destaque-time" href="#">' + escudoImg('ARA', 4, '', opcao) + '<span>Arara</span></a><span class="destaque-hora">12h</span><a class="destaque-time" href="#">' + escudoImg('BOT', 4, '', opcao) + '<span>Boto</span></a></div></div>'
  + '<section class="galeria"><h2 class="secao">Títulos por Time</h2><ul class="galeria-lista">' + ['BOT', 'ARA'].map((t) => '<li><a href="#">' + escudoImg(t, 2, '', opcao) + '<span class="galeria-nome">' + IDENTIDADE[t].nome.split(' ')[0] + '</span><span class="galeria-tacas">' + taca(18, 'trofeu') + '</span><small>Série A</small></a></li>').join('') + '</ul></section>'
  + '<ol class="temporadas" style="list-style:none;padding:0"><li class="temporada"><div class="temporada-campeao" style="--cor:' + IDENTIDADE.BOT.primaria + '"><p class="temporada-numero">Temporada 3</p>' + taca(34, 'trofeu') + '<a class="campeao-time" href="#">' + escudoImg('BOT', 3, '', opcao) + '<span>Boto</span></a><p class="temporada-data">começou em 30 de novembro de 2026</p></div></li></ol></main>';
`,
);
const out = await build({ entryPoints: [entrada], bundle: true, write: false, outdir: pasta, format: 'iife', platform: 'browser', loader: { '.woff2': 'file', '.woff': 'file' }, assetNames: '[name]' });
for (const f of out.outputFiles) await writeFile(join(pasta, f.path.split('/').pop()), f.contents);
await writeFile(join(pasta, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=384"><link rel="stylesheet" href=".previa-telas.css"><body><script src=".previa-telas.js"></script>`);
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const pagina = await navegador.newPage({ viewport: { width: 384, height: 900 }, deviceScaleFactor: 2.8125 });
pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
await pagina.goto('file://' + join(pasta, 'index.html'));
await pagina.waitForTimeout(800);
await pagina.screenshot({ path: join(pasta, 'telas.png'), fullPage: true });
await navegador.close();
console.log(join(pasta, 'telas.png'));
