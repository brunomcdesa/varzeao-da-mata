/**
 * Prévia, no tamanho de um celular, das Boas-vindas guiadas da T5 (boneco + dicas da Liga):
 *
 *   node scripts/previa-boas-vindas.mjs <pasta>
 *
 * Gera uma imagem por tela (passo-1 a passo-4, dicas). Usa o CSS e o desenho do boneco reais.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const { chromium } = createRequire(new URL('../../renderer/package.json', import.meta.url))('playwright');
const aqui = dirname(fileURLToPath(import.meta.url));
const pasta = resolve(process.cwd(), process.argv[2] ?? 'previa-boas-vindas');
const entrada = join(aqui, '..', '.previa-boas-vindas.ts');
await mkdir(pasta, { recursive: true });

await writeFile(
  entrada,
  `import '${join(aqui, '../src/estilo.css')}';
import { BONECOS, CABELOS, NOME_DO_BONECO, NOME_DO_PENTEADO, PELES, PENTEADOS } from '@liga/shared';
import { ALTURA_SPRITE, LARGURA_SPRITE, sprite, visualDoJogador, uniformeAgora } from '@liga/renderer';

const css = \`
.bv { max-width: 400px; margin: 12px auto; }
.bv .passos { display: flex; gap: 6px; margin: 0 0 8px; }
.bv .passos span { flex: 1; height: 6px; background: var(--placa-sombra); }
.bv .passos span.feito { background: var(--folha); }
.bv .passo-rotulo { margin: 0; color: var(--tinta-fraca); font-size: .9em; }
.bv .largo { width: 100%; justify-content: center; text-align: center; display: block; }
.bv .acoes { display: grid; gap: 8px; margin-top: 12px; }
.bv .centro { text-align: center; }
.bv canvas.previa-boneco { display: block; margin: 0 auto; width: 128px; height: auto; image-rendering: pixelated; }
.bv label { display: grid; gap: 4px; }
.bv input { font: inherit; padding: 10px; border: 2px solid var(--contorno); background: #fffaf0; color: var(--tinta); }
.bv .resumo { list-style: none; padding: 0; display: grid; gap: 6px; }
.bv .resumo li { display: flex; justify-content: space-between; border-bottom: 2px dashed var(--placa-sombra); padding: 4px 0; }
.bv .dicas { list-style: none; padding: 0; display: grid; gap: 8px; }
.bv .dicas li { border: 2px solid var(--placa-sombra); padding: 8px; }
.bv .dicas li.nova { border-color: var(--amarelo); }
.bv .dicas b { display: flex; justify-content: space-between; gap: 8px; }
.bv .selo-nova { background: var(--amarelo); color: var(--tinta); font-size: .75em; padding: 1px 6px; }
.bv .dicas p { margin: 4px 0 0; }
\`;
const s = document.createElement('style'); s.textContent = css; document.head.append(s);

const escolha = { boneco: 'MASCULINO', pele: PELES[3], cabelo: CABELOS[0], penteado: 'CURTO' };
const base = visualDoJogador('ONC', 'ATA', '@brunocdesa', uniformeAgora('ONC'));
const boneco = (pose) => '<canvas class="pixel previa-boneco" data-pose="' + pose + '" width="' + LARGURA_SPRITE * 8 + '" height="' + ALTURA_SPRITE * 8 + '"></canvas>';
const passos = (n) => '<div class="passos">' + [1, 2, 3, 4].map((i) => '<span class="' + (i <= n ? 'feito' : '') + '"></span>').join('') + '</div><p class="passo-rotulo">Passo ' + n + ' de 4</p>';
const acoes = (proximo, voltar) => '<div class="acoes"><button type="button" class="botao largo">' + proximo + '</button>' + (voltar ? '<button type="button" class="botao secundario largo">Voltar</button>' : '') + '<p class="centro"><button type="button" class="link">Fazer depois</button></p></div>';
const amostras = (lista, atual, rotulo) => '<fieldset><legend>' + rotulo + '</legend><div class="amostras">' + lista.map((c) => '<button type="button" class="amostra" style="--amostra:' + c + '" aria-pressed="' + (c === atual) + '"></button>').join('') + '</div></fieldset>';
const cortes = (lista, nomes, atual, rotulo) => '<fieldset><legend>' + rotulo + '</legend><div class="cortes">' + lista.map((p) => '<button type="button" class="corte" aria-pressed="' + (p === atual) + '">' + nomes[p] + '</button>').join('') + '</div></fieldset>';

const telas = {
  'passo-1': passos(1) + '<h1 class="secao">Bem-vindo à Liga, @brunocdesa!</h1><p>Você é <strong>atacante da Onça</strong>. Primeiro, deixe o boneco com a sua cara.</p>' + boneco('FRENTE_PARADO') +
    cortes(BONECOS, NOME_DO_BONECO, escolha.boneco, 'Boneco') + amostras(PELES, escolha.pele, 'Pele') + amostras(CABELOS, escolha.cabelo, 'Cabelo') + cortes(PENTEADOS.slice(0, 8), NOME_DO_PENTEADO, escolha.penteado, 'Corte') + acoes('Próximo', false),
  'passo-2': passos(2) + '<h1 class="secao">Número da camisa</h1>' + boneco('COSTAS_PARADO') + '<label><span>Número</span><input type="number" value="9" min="1" max="99" /></label><p class="legenda">De 1 a 99. Cada número é de um Jogador só no Time.</p>' + acoes('Próximo', true),
  'passo-3': passos(3) + '<h1 class="secao">Apelido</h1><p>O nome que aparece no jogo, nos Reels, na narração e no site. O @brunocdesa continua aparecendo pequeno no site.</p><label><span>Apelido</span><input type="text" value="Bruninho" maxlength="14" /></label><p class="legenda">Até 14 letras, sem palavrão e sem repetir o de outro Jogador. Pode deixar sem e usar o @.</p>' + acoes('Próximo', true),
  'passo-4': passos(4) + '<h1 class="secao">Confira</h1>' + boneco('FRENTE_COMEMORA') + '<ul class="resumo"><li><span>Time e Posição</span><strong>Onça · Atacante</strong></li><li><span>Camisa</span><strong>9</strong></li><li><span>Apelido</span><strong>Bruninho</strong></li><li><span>Boneco</span><strong>Masculino · Curto</strong></li></ul><p class="legenda">Dá para mudar tudo depois no Meu Personagem.</p><div class="acoes"><button type="button" class="botao largo">Tudo certo!</button><button type="button" class="botao secundario largo">Voltar</button></div>',
  dicas: '<h1 class="secao">Dicas da Liga <small>T5</small></h1><p>Releia quando quiser em <strong>Mais → Dicas da Liga</strong>. Toda Temporada chegam dicas novas.</p><ul class="dicas">' +
    [
      ['Liga em pontos corridos', 'Na T5 não tem Semifinal nem Final da Liga: são 18 Rodadas em turno e returno, e quem somar mais pontos é campeão.', true],
      ['Siga o seu Jogador no Replay', 'No Ao Vivo e no Replay, escolha a sua camisa para a câmera acompanhar você e leia a legenda de cada lance.', true],
      ['Como o OVR sobe', 'Suas ações na Partida mexem nas Habilidades. O Treino do dia também ajuda: até 1 ponto por Rodada.', false],
      ['Capitão e Técnico', 'O Técnico escolhe Formação e Postura. Sem Técnico, o Capitão cuida do Time.', false],
      ['Moedas e Loja', 'Você ganha Salário por Rodada e prêmios por gol, assistência e Seleção. Moedas só compram visual.', false],
      ['Apoie a Liga', 'Um Pix de qualquer valor ajuda a Liga e dá o Selo de Apoiador.', false],
    ].map(([t, d, nova]) => '<li class="' + (nova ? 'nova' : '') + '"><b>' + t + (nova ? '<span class="selo-nova">NOVA</span>' : '') + '</b><p>' + d + '</p></li>').join('') + '</ul><p><button type="button" class="botao largo">Começar</button></p>',
};
document.body.innerHTML = '<main style="padding:0 12px"><section class="placa bv meu-personagem">' + telas[location.hash.slice(1)] + '</section></main>';
for (const c of document.querySelectorAll('canvas[data-pose]')) {
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(sprite(c.dataset.pose, { ...base, ...escolha, numero: 9 }), 0, 0, c.width, c.height);
}
`,
);
const out = await build({ entryPoints: [entrada], bundle: true, write: false, outdir: pasta, format: 'iife', platform: 'browser', loader: { '.woff2': 'file', '.woff': 'file', '.png': 'dataurl' }, assetNames: '[name]' });
for (const f of out.outputFiles) await writeFile(join(pasta, f.path.split('/').pop()), f.contents);
await writeFile(join(pasta, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=390"><link rel="stylesheet" href=".previa-boas-vindas.css"><body><script src=".previa-boas-vindas.js"></script>`);
const navegador = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
for (const nome of ['passo-1', 'passo-2', 'passo-3', 'passo-4', 'dicas']) {
  const pagina = await navegador.newPage({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2 });
  pagina.on('pageerror', (e) => console.log('E:', String(e).slice(0, 300)));
  await pagina.goto('file://' + join(pasta, 'index.html') + '#' + nome);
  await pagina.waitForTimeout(800);
  await pagina.screenshot({ path: join(pasta, `${nome}.png`), fullPage: true });
  await pagina.close();
}
await navegador.close();
console.log(pasta);
