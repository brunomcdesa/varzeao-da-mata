/**
 * Fotos das telas da Conta da Liga que o Reels "Conta da Liga" mostra (ADR-0230), feitas com o código
 * de verdade do site e respostas de mentira da borda. Só precisa rodar de novo se as telas mudarem:
 *
 *   node scripts/telas-da-conta.mjs
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { chromium } = createRequire(new URL('../../renderer/package.json', import.meta.url))('playwright');
const caminho = (r) => fileURLToPath(new URL(r, import.meta.url));
const saida = caminho('../../renderer/video/telas-da-conta/');
const entrada = caminho('../.telas-da-conta.ts');
await mkdir(saida, { recursive: true });
await writeFile(entrada, `import './src/estilo.css';
import { definirContaNoSite, paginaConta, paginaEntrar } from './src/conta.js';
import { conviteParaVincular } from './src/contaRegras.js';
definirContaNoSite(true);
Object.assign(window, { paginaConta, paginaEntrar, conviteParaVincular });`);
const out = await build({ entryPoints: [entrada], bundle: true, write: false, outdir: '/', format: 'iife', platform: 'browser', loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.png': 'dataurl' } });
await rm(entrada);
const arquivo = (fim) => out.outputFiles.find((f) => f.path.endsWith(fim)).text;

const JOGADORES = [
  { jogadorId: '1', username: 'seu_jogador', posicao: 'ATA', time: 'ONC', ovr: 68 },
  { jogadorId: '2', username: 'seu_segundo_jogador', posicao: 'GOL', time: 'CAP', ovr: 61 },
];
const EMAIL = 'voc•••@email.com';
const VINCULO = JSON.stringify({ sessao: 's', ...JOGADORES[0] });
const CONTA = JSON.stringify({ contaSessao: 'c', email: EMAIL, jogadores: JOGADORES });
/** O mesmo texto do Meu Personagem (`meuPersonagem.ts`), que não abre sem a Liga inteira. */
const caixa = (dentro) => `document.querySelector('main').innerHTML = ${JSON.stringify(`<section class="placa conta meu-personagem">${dentro}</section>`)}`;
const TELAS = {
  entrar: 'paginaEntrar(document.querySelector("main"), [])',
  email: `paginaEntrar(document.querySelector("main"), []).then(() => { document.querySelector('[name=email]').value = 'voce@email.com'; document.querySelector('.form-entrar').requestSubmit(); })`,
  vincular: caixa('<h2 class="secao">Este personagem é seu?</h2><p class="convite"></p><p><button type="button" class="botao">Vincular pela DM</button></p>') + `; document.querySelector('.convite').textContent = conviteParaVincular('seu_jogador', true)`,
  codigo: caixa('<h2 class="secao">Mande este código na DM</h2><p class="codigo-vinculo">VZ-4821</p><ol class="passos-vinculo"><li>Abra a <a href="#">DM do @varzeao_da_mata</a> pela conta <strong>@seu_jogador</strong>.</li><li>Mande só o código acima. Ele vale por 15 min.</li><li>Volte aqui e toque em <strong>Já mandei</strong>.</li></ol><p><button type="button" class="botao">Já mandei</button> <button type="button" class="botao secundario">Cancelar</button></p>'),
  migrar: `localStorage.setItem('varzeao:vinculo', ${JSON.stringify(VINCULO)}); paginaEntrar(document.querySelector("main"), [])`,
  jogadores: `localStorage.setItem('varzeao:vinculo', ${JSON.stringify(VINCULO)}); localStorage.setItem('varzeao:conta', ${JSON.stringify(CONTA)}); paginaConta(document.querySelector("main"), [])`,
};

const navegador = await chromium.launch();
await Promise.all(Object.entries(TELAS).map(async ([nome, abrir]) => {
  const contexto = await navegador.newContext({ viewport: { width: 290, height: 500 }, deviceScaleFactor: 3 });
  const p = await contexto.newPage();
  p.on('pageerror', (e) => console.error(nome, e.message));
  const json = (r, corpo) => r.fulfill({ json: corpo });
  await p.route('**/*', (r) => {
    const { pathname } = new URL(r.request().url());
    if (pathname === '/') return r.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="liga-api" content="http://liga.teste/api/"><meta name="liga-dados" content="http://liga.teste/dados/"><meta name="viewport" content="width=290"><style>${arquivo('.css')}</style><body><main style="padding:0 2px"></main></body></html>` });
    if (pathname.endsWith('conta/opcoes')) return json(r, { ligada: true, google: true, email: true });
    if (pathname.endsWith('conta/email')) return json(r, { ok: true, email: EMAIL });
    if (pathname.endsWith('conta/eu')) return json(r, { conta: { email: EMAIL, jogadores: JOGADORES } });
    if (pathname.endsWith('jogadores.json')) return json(r, JOGADORES.map((j) => ({ id: j.jogadorId, ...j })));
    return json(r, []);
  });
  await p.goto('http://liga.teste/');
  await p.addScriptTag({ content: arquivo('.js') });
  await p.evaluate(abrir);
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${saida}${nome}.png` });
  // Onde fica cada botão, para o dedo do Reels acertar (`toque`, em `novidadesT5.ts`).
  console.log(nome, await p.evaluate(() => [...document.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return `${b.textContent.trim()}: ${Math.round(r.x + r.width / 2)},${Math.round(r.y + r.height / 2)}`; }).join(' | ')));
}));
await navegador.close();
console.log(saida);
