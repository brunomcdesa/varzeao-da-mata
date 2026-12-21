/**
 * Prévia, no tamanho de um celular, do apagar a Conta (ADR-0190):
 *
 *   CHROME=/usr/bin/google-chrome node scripts/previa-apagar-conta.mjs <pasta>
 *
 * Gera uma imagem por tela (minha-conta, confirmar, apagada).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { chromium } = createRequire(new URL('../../renderer/package.json', import.meta.url))('playwright');
const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-apagar-conta');
const entrada = join(aqui, '..', '.previa-apagar-conta.ts');
await mkdir(pasta, { recursive: true });

const G = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" style="vertical-align:-3px;margin-right:8px"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

const base = (extra) => `<section class="placa conta meu-personagem">
    <h1 class="secao">Minha conta <small>bru•••@gmail.com</small></h1>
    <h2 class="secao">Meus Jogadores</h2>
    <ul class="lista-jogadores-conta">
      <li class="ativo"><strong>@brunocdesa</strong><small>Atacante · Onça · OVR 68</small><span class="selo-ativo">Em uso</span></li>
    </ul>
    <p><button type="button" class="botao largo">Vincular outro @ pela DM</button></p>
    <p><button type="button" class="link">Sair da conta</button></p>
    ${extra}
  </section>`;

const telas = {
  'minha-conta': base(`<hr class="divisor-conta" />
    <p><button type="button" class="link perigo">Apagar minha conta</button></p>`),
  'confirmar': base(`<hr class="divisor-conta" />
    <div class="caixa-apagar" role="alertdialog">
      <h2 class="secao">Apagar a conta?</h2>
      <p>Isso apaga o seu e-mail e a ligação desta conta com os seus @. Dá para entrar de novo depois, com uma conta nova.</p>
      <p><strong>Seu Jogador, o Time e o histórico ficam na Liga.</strong> Só deixam de abrir sozinhos neste e em outros aparelhos, até você vincular o @ de novo pela DM.</p>
      <p><button type="button" class="botao perigo largo">Sim, apagar minha conta</button></p>
      <p><button type="button" class="botao secundario largo">Cancelar</button></p>
    </div>`),
  'apagada': `<section class="placa conta meu-personagem">
    <h1 class="secao">Conta apagada</h1>
    <p class="sucesso">Pronto! Apagamos o seu e-mail e as ligações da conta.</p>
    <p>Seu Jogador continua na Liga. Quando quiser, é só entrar de novo.</p>
    <p><a class="botao largo" href="#/entrar">Entrar na Liga</a></p>
  </section>`,
};

const css = `
.divisor-conta { border: 0; border-top: 2px dashed var(--placa-sombra); margin: 20px 0 8px; }
.perigo.link { color: #b3261e; }
.botao.perigo { background: #b3261e; color: #fff; }
.caixa-apagar { border: 2px solid #b3261e; padding: 10px; background: #fff3f1; color: var(--tinta); }

.conta { max-width: 360px; margin: 12px auto; }
.conta .largo { width: 100%; justify-content: center; }
.conta .centro { text-align: center; }
.conta form label { display: grid; gap: 4px; }
.conta input[type=email] { font: inherit; padding: 10px; border: 2px solid var(--contorno); background: #fffaf0; color: var(--tinta); }
.aviso-instagram { background: #ffe9a8; border-left: 4px solid var(--amarelo); padding: 8px; color: var(--tinta); }
.lista-jogadores-conta { list-style: none; padding: 0; display: grid; gap: 8px; }
.lista-jogadores-conta li { display: grid; grid-template-columns: 1fr auto; padding: 8px; border: 2px solid var(--placa-sombra); }
.lista-jogadores-conta li.ativo { border-color: var(--folha); }
.lista-jogadores-conta small { grid-column: 1; color: var(--tinta-fraca); }
.lista-jogadores-conta li > :last-child { grid-row: 1 / 3; grid-column: 2; align-self: center; }
.selo-ativo { background: var(--folha); color: #fff; padding: 2px 6px; font-size: 0.85em; }
`;

await writeFile(entrada, `import '${join(aqui, '../src/estilo.css')}';\nconst s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.append(s);\nconst t = ${JSON.stringify(telas)};\ndocument.body.innerHTML = '<main style="padding:0 12px">' + t[location.hash.slice(1)] + '</main>';\n`);
const out = await build({ entryPoints: [entrada], bundle: true, write: false, outdir: pasta, format: 'iife', platform: 'browser', loader: { '.woff2': 'file', '.woff': 'file' }, assetNames: '[name]' });
for (const f of out.outputFiles) await writeFile(join(pasta, f.path.split('/').pop()), f.contents);
await writeFile(join(pasta, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=384"><link rel="stylesheet" href=".previa-apagar-conta.css"><body><script src=".previa-apagar-conta.js"></script>`);
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const nome of Object.keys(telas)) {
  const pagina = await navegador.newPage({ viewport: { width: 384, height: 640 }, deviceScaleFactor: 2 });
  pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
  await pagina.goto('file://' + join(pasta, 'index.html') + '#' + nome);
  await pagina.waitForTimeout(600);
  await pagina.screenshot({ path: join(pasta, `${nome}.png`), fullPage: true });
  await pagina.close();
}
await navegador.close();
console.log(pasta);
