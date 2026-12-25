/**
 * Gravação do Reels de uma Partida em MP4 1080×1920, no formato que a API do Instagram aceita
 * (H.264, GOP fechado, yuv420p, AAC 48 kHz, moov no início). Usada pela linha de comando
 * (`pnpm gravar`, em gravar.ts) e pelo worker (job `partida`).
 *
 * Precisa de ffmpeg no PATH e do Chromium do Playwright (`pnpm exec playwright install chromium`).
 * A voz do Locutor vem de scripts/locutor.ts (Gemini, Azure, espeak ou mudo).
 */
import { spawn } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { IDENTIDADE, TIMES, habilidadesDoPerfil, type Escalacao, type PerfilDoJuiz, type Posicao, type TimeId } from '@liga/shared';
import { criarRng, simularPartida } from '@liga/sim';
import type { PartidaParaVideo } from '../src/video.js';
import { Roteiro, type OpcoesRoteiro } from '../src/roteiro.js';
import { tetoDoReels } from '../src/tetoDoReels.js';

import { Timeline } from '../src/timeline.js';
import { exigenciasDaNarracao, montarEventos, montarNarracao } from '../src/narracao.js';
import { DURACAO_DO_STORY, TAXA, agendarFalas, codificarWav, lerWavMono, mixar, mixarAoVivo, trilhaDoStory, type VozNaMixagem } from '../src/audio.js';
import { NARRADORES, narradorDa } from '../src/narradores.js';
import { agendarAoVivo, ancorasAoVivo, duracaoAoVivo, eventosAoVivo, roteiroAoVivo, type FalaAoVivo } from '../src/aoVivo.js';
import { criarLocutor } from './locutor.js';
import type { VarzeaApi } from '../video/api.js';
import { RoteiroResumo, narracaoDoResumo, type DadosDoResumo } from '../src/resumo.js';
import { RoteiroApresentacao, narracaoDaApresentacao, type DadosDaApresentacao } from '../src/apresentacao.js';
import { RoteiroAnuncio, narracaoDoAnuncio } from '../src/anuncio.js';
import { RoteiroAberturaDaTemporada, narracaoDaAbertura, type DadosDaAberturaDaTemporada } from '../src/aberturaTemporada.js';
import { RoteiroExplicacao, narracaoDaExplicacao, type DadosDaExplicacao } from '../src/explicacaoEscalacao.js';
import { RoteiroExplicacaoOvr, narracaoDaExplicacaoOvr, type DadosDaExplicacaoOvr } from '../src/explicacaoOvr.js';
import { NARRADOR_DO_AGRADECIMENTO, RoteiroAgradecimentoT1, narracaoDoAgradecimentoT1, type DadosDoAgradecimentoT1 } from '../src/agradecimentoT1.js';
import { RoteiroAgradecimentoT2, narracaoDoAgradecimentoT2, type DadosDoAgradecimentoT2 } from '../src/agradecimentoT2.js';
import { NARRADOR_DO_AGRADECIMENTO as NARRADOR_DO_AGRADECIMENTO_T3, RoteiroAgradecimentoT3, narracaoDoAgradecimentoT3, type DadosDoAgradecimentoT3 } from '../src/agradecimentoT3.js';
import { NARRADOR_DO_PERFIL_DO_TIME, RoteiroPerfilDoTime, narracaoDoPerfilDoTime, type DadosDoPerfilDoTime } from '../src/perfilDoTime.js';
import { NARRADOR_DA_MUDANCA_DE_ENDERECO, RoteiroMudancaDeEndereco, narracaoDaMudancaDeEndereco } from '../src/mudancaDeEndereco.js';
import { NARRADOR_DOS_AMISTOSOS, RoteiroAmistosos, narracaoDosAmistosos } from '../src/anuncioDosAmistosos.js';
import { NARRADOR_DA_EXPLICACAO_DO_MUNDIAL, RoteiroExplicacaoDoMundial, narracaoDaExplicacaoDoMundial, type DadosDaExplicacaoDoMundial } from '../src/explicacaoDoMundial.js';
import type { StoryDoDia } from '../src/storiesDoDia.js';
import { NARRADOR_DO_REBALANCEAMENTO, RoteiroRebalanceamentoT2, narracaoDoRebalanceamentoT2, type DadosDoRebalanceamentoT2 } from '../src/rebalanceamentoT2.js';
import type { Fala } from '../src/narracao.js';
import { DESTAQUES, pastaDoDestaque, type CampeaoNoDestaque } from '../src/destaquesDoPerfil.js';
import { RoteiroNovidades, narracaoDasNovidades, type DadosDasNovidades } from '../src/novidades.js';

/** Acima disso o Instagram para de recomendar o Reels para quem não segue (3 min), com folga. */
const LIMITE_DO_INSTAGRAM = 178;
export { dadosDasNovidades } from './partidasDasNovidades.js';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export interface OpcoesGravacao {
  /** Arquivo MP4 de saída. */
  saida: string;
  fps?: number;
  /** Qualidade do H.264 (menor = melhor). */
  crf?: number;
  /** Em vez do MP4, salva só os quadros-chave em JPEG nesta pasta (sem áudio). */
  previa?: string;
  /** Na prévia, também estes instantes (segundos de vídeo). */
  instantes?: number[];
}

/** Mesma montagem da página de Replay: Escalações sorteadas a partir do seed. */
export function partidaDeTeste(seed: number, mandante: TimeId, visitante: TimeId, subtitulo?: string, fase: 'LIGA' | 'MATA_MATA' = 'LIGA', t2 = false, juiz?: PerfilDoJuiz): PartidaParaVideo {
  for (const t of [mandante, visitante]) if (!TIMES.includes(t)) throw new Error(`Time desconhecido: ${t} (use ${TIMES.join(', ')})`);
  const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
  const APELIDOS = ['rafa', 'bia', 'duda', 'leo', 'malu', 'gui', 'nanda', 'pedrinho', 'lari', 'thiago', 'carol', 'vini', 'ju', 'digo'];
  const montar = (time: TimeId, s: number) => {
    const rng = criarRng(s);
    const usados = new Set<string>();
    const nomes: string[] = [];
    const esc: Escalacao = {
      time,
      jogadores: ORDEM.map((posicao, i) => {
        let a = rng.pick(APELIDOS);
        while (usados.has(a)) a = rng.pick(APELIDOS);
        usados.add(a);
        nomes.push(`@${a}_${IDENTIDADE[time].bicho}`);
        { const ovr = 64 + rng.int(13); return { jogadorId: `${time}-${i}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) }; }
      }),
    };
    // T2 (ADR-0061): um Banco com um zagueiro e um atacante; os nomes vêm depois dos titulares.
    if (t2) {
      const banco = (['ZAG', 'ATA'] as const).map((posicao, k) => {
        let a = rng.pick(APELIDOS);
        while (usados.has(a)) a = rng.pick(APELIDOS);
        usados.add(a);
        nomes.push(`@${a}_${IDENTIDADE[time].bicho}`);
        const ovr = 64 + rng.int(13);
        return { jogadorId: `${time}-r${k}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) };
      });
      return { esc: { ...esc, banco }, nomes };
    }
    return { esc, nomes };
  };
  const a = montar(mandante, seed * 7 + 1);
  const b = montar(visitante, seed * 7 + 2);
  const resultado = simularPartida({ mandante: a.esc, visitante: b.esc, seed, fase, ...(t2 || juiz ? { t2: { postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' } } } : {}), ...(juiz ? { t3: { juiz } } : {}) });
  // Números da camisa de exemplo (sorteio próprio, não mexe na Partida): um em cada quatro sem número.
  const numeros = (nomes: string[], s: number) => {
    const rng = criarRng(s);
    const usados = new Set<number>();
    return nomes.map(() => {
      if (rng.int(4) === 0) return null;
      let n = 1 + rng.int(99);
      while (usados.has(n)) n = 1 + rng.int(99);
      usados.add(n);
      return n;
    });
  };
  return {
    resultado,
    escalacoes: { mandante: a.esc, visitante: b.esc },
    nomes: { mandante: a.nomes, visitante: b.nomes },
    numeros: { mandante: numeros(a.nomes, seed * 7 + 3), visitante: numeros(b.nomes, seed * 7 + 4) },
    ...(subtitulo ? { subtitulo } : {}),
  };
}

async function montarPagina(dir: string): Promise<string> {
  await build({
    entryPoints: [join(raiz, 'video/main.ts')],
    outfile: join(dir, 'main.js'),
    bundle: true,
    format: 'iife',
    target: 'es2022',
    loader: { '.woff2': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl' },
    logLevel: 'warning',
  });
  await copyFile(join(raiz, 'video/index.html'), join(dir, 'index.html'));
  return pathToFileURL(join(dir, 'index.html')).href;
}

/**
 * Narração + trilha + efeitos. Primeiro sintetiza as falas e mede cada uma; depois estica
 * os trechos do Roteiro para todas caberem inteiras (exigenciasDaNarracao) e mixa.
 * Devolve o WAV e as opções do Roteiro esticado, que a página de gravação também usa.
 */
async function montarAudio(partida: PartidaParaVideo, dir: string): Promise<{ arquivo: string; roteiro: OpcoesRoteiro }> {
  const timeline = new Timeline(partida.resultado, partida.escalacoes, partida.torcida ? { torcida: partida.torcida } : {});
  const opcoesNarracao = { mataMata: partida.mataMata ?? null, briga: partida.briga ?? null, tecnicos: partida.tecnicos ?? null, marcacoes: partida.marcacoes ?? null, suspensao: partida.suspensao ?? null, femininas: partida.femininas ?? null, ...(partida.amistoso ? { amistoso: true } : {}) };
  const narrador = narradorDa(partida.resultado.seed);
  console.log(`  Narrador: ${narrador.nome}`);
  // Teto pelo vídeo final (ADR-0073): entram lances até o Reels, já com a narração, chegar a
  // DURACAO_MAXIMA_DO_REELS. Primeiro pela estimativa da voz; se a voz real passar do limite
  // do Instagram, tira mais um pouco (o cache evita sintetizar de novo o que já foi).
  let teto = partida.roteiro?.duracaoMaxima ?? tetoDoReels(timeline, partida.roteiro, partida.apelidos, opcoesNarracao);
  let base: Roteiro;
  let falasBase: Fala[];
  let vozes: Map<string, Float32Array>;
  let opcoes: OpcoesRoteiro;
  let roteiro: Roteiro;
  for (;;) {
    base = new Roteiro(timeline, { ...partida.roteiro, duracaoMaxima: teto });
    falasBase = montarNarracao(base, partida.apelidos, opcoesNarracao);
    vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
    const v = vozes;
    opcoes = { ...partida.roteiro, duracaoMaxima: teto, minimos: exigenciasDaNarracao(base, falasBase, (id) => v.get(id)!.length / TAXA) };
    roteiro = new Roteiro(timeline, opcoes);
    if (roteiro.duracao <= LIMITE_DO_INSTAGRAM || teto <= 30 || partida.roteiro?.duracaoMaxima !== undefined) break;
    console.log(`  Reels com ${roteiro.duracao.toFixed(1)} s passa de ${LIMITE_DO_INSTAGRAM} s: tirando lances.`);
    teto -= 5;
  }
  const v = vozes;
  const duracao = (id: string) => v.get(id)!.length / TAXA;
  const falas = montarNarracao(roteiro, partida.apelidos, opcoesNarracao);

  const naMixagem: VozNaMixagem[] = [];
  for (const a of agendarFalas(falas, duracao)) {
    naMixagem.push({ inicio: a.inicio, amostras: vozes.get(a.id)! });
    console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
  }
  if (roteiro.duracao > base.duracao + 0.05) console.log(`  Vídeo esticado de ${base.duracao.toFixed(1)} s para ${roteiro.duracao.toFixed(1)} s para as falas caberem.`);
  const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: montarEventos(roteiro), vozes: naMixagem });
  const arquivo = join(dir, 'audio.wav');
  await writeFile(arquivo, codificarWav(esq, direita));
  return { arquivo, roteiro: opcoes };
}

/** Imagem parada + trilha, em MP4 de Story (1080 × 1920, H.264 + AAC). */
function storyEmVideo(imagem: string, audio: string, saida: string): Promise<void> {
  const ff = spawn(
    'ffmpeg',
    [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-loop', '1', '-framerate', '30', '-i', imagem,
      '-i', audio,
      '-t', String(DURACAO_DO_STORY), '-shortest',
      '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
      '-movflags', '+faststart',
      saida,
    ],
    { stdio: ['ignore', 'inherit', 'inherit'] },
  );
  return new Promise<void>((ok, erro) => {
    ff.on('error', (e) => erro(new Error(`não consegui rodar o ffmpeg (${e.message}). Instale com: sudo apt install ffmpeg`)));
    ff.on('close', (codigo) => (codigo === 0 ? ok() : erro(new Error(`ffmpeg saiu com código ${codigo}`))));
  });
}

function abrirFfmpeg(audio: string, saida: string, fps: number, crf: number): { stdin: NodeJS.WritableStream; fim: Promise<void> } {
  const ff = spawn(
    'ffmpeg',
    [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-',
      '-i', audio,
      '-map', '0:v', '-map', '1:a', '-shortest',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf), '-pix_fmt', 'yuv420p',
      '-profile:v', 'high', '-r', String(fps), '-g', String(fps * 2), '-sc_threshold', '0',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '48000',
      '-movflags', '+faststart',
      saida,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const fim = new Promise<void>((ok, erro) => {
    ff.on('error', (e) => erro(new Error(`não consegui rodar o ffmpeg (${e.message}). Instale com: sudo apt install ffmpeg`)));
    ff.on('close', (codigo) => (codigo === 0 ? ok() : erro(new Error(`ffmpeg saiu com código ${codigo}`))));
  });
  return { stdin: ff.stdin, fim };
}

const escrever = (s: NodeJS.WritableStream, buf: Buffer) =>
  new Promise<void>((ok) => (s.write(buf) ? ok() : s.once('drain', () => ok())));

/** Captura os quadros da página e monta o MP4 com o áudio. */
async function codificar(pagina: import('playwright').Page, totalQuadros: number, audio: string, saida: string, fps: number, crf: number): Promise<void> {
  const ff = abrirFfmpeg(audio, saida, fps, crf);
  const LOTE = 15;
  for (let n = 0; n < totalQuadros; n += LOTE) {
    const quantos = Math.min(LOTE, totalQuadros - n);
    const jpegs = await pagina.evaluate(([i, q]) => window.varzea.capturar(i, q), [n, quantos] as const);
    for (const b64 of jpegs) await escrever(ff.stdin, Buffer.from(b64, 'base64'));
    if (process.stdout.isTTY) process.stdout.write(`\r  ${Math.min(n + quantos, totalQuadros)}/${totalQuadros} quadros`);
  }
  ff.stdin.end();
  await ff.fim;
  if (process.stdout.isTTY) process.stdout.write('\n');
}

/** Sintetiza as falas pelo Locutor e devolve as amostras de cada uma (48 kHz mono). */
async function sintetizar(falas: Fala[], voz?: string, jeito?: string, porPedido?: number, exigirVoz = false): Promise<Map<string, Float32Array>> {
  const locutor = criarLocutor(join(raiz, '.cache/locutor'), undefined, voz, jeito);
  if (locutor.modo === 'espeak') console.warn('  Sem chave de voz: usando a voz de teste do espeak-ng.');
  if (locutor.modo === 'mudo') console.warn('  Sem chave de voz nem espeak-ng: o vídeo sai sem a voz do Locutor.');
  const wavs = await locutor.falarTodas(falas, (feitas) => {
    if (process.stdout.isTTY) process.stdout.write(`\r  voz ${feitas}/${falas.length}   `);
  }, porPedido, { exigirVoz });
  if (process.stdout.isTTY) process.stdout.write('\r');
  const vozes = new Map<string, Float32Array>();
  const ritmos: number[] = [];
  let desaceleradas = 0;
  for (const [i, f] of falas.entries()) {
    const { amostras, taxa } = lerWavMono(wavs[i]!);
    if (taxa !== TAXA) throw new Error(`voz em ${taxa} Hz; esperado ${TAXA}`);
    const r = await ritmar(amostras, f.texto);
    ritmos.push(r.ritmo);
    if (r.fator < 1) desaceleradas++;
    vozes.set(f.id, r.amostras);
  }
  if (ritmos.length && locutor.modo !== 'mudo') {
    const media = ritmos.reduce((a, b) => a + b, 0) / ritmos.length;
    console.log(`  Ritmo da voz: ${media.toFixed(1)} letras/s em média; ${desaceleradas} fala(s) desacelerada(s) até ${RITMO_MAXIMO}.`);
  }
  return vozes;
}

/**
 * Teto de ritmo do Locutor (letras por segundo de voz, contando espaços). O Gemini às
 * vezes narra a mesma frase bem mais depressa; acima do teto a fala é desacelerada (sem
 * mudar o tom, com o atempo do ffmpeg), até no máximo 25%.
 */
const RITMO_MAXIMO = 15;

export async function ritmar(amostras: Float32Array, texto: string): Promise<{ amostras: Float32Array; ritmo: number; fator: number }> {
  // Duração com voz: do primeiro ao último trecho acima do limiar (sem os silêncios das pontas).
  const limiar = 0.02;
  let a = 0;
  let b = amostras.length - 1;
  while (a < b && Math.abs(amostras[a]!) < limiar) a++;
  while (b > a && Math.abs(amostras[b]!) < limiar) b--;
  const segundos = (b - a) / TAXA;
  const letras = texto.replace(/\s+/g, ' ').trim().length;
  const ritmo = segundos > 0.3 ? letras / segundos : 0;
  if (ritmo <= RITMO_MAXIMO) return { amostras, ritmo, fator: 1 };
  const fator = Math.max(0.8, RITMO_MAXIMO / ritmo);
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-ritmo-'));
  try {
    const entrada = join(pasta, 'a.wav');
    const saida = join(pasta, 'b.wav');
    await writeFile(entrada, codificarWav(amostras, amostras));
    await new Promise<void>((ok, erro) => {
      const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', entrada, '-filter:a', `atempo=${fator.toFixed(3)}`, '-ac', '1', '-ar', String(TAXA), saida]);
      ff.on('error', erro);
      ff.on('close', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg (atempo) saiu com código ${c}`))));
    });
    return { amostras: lerWavMono(await readFile(saida)).amostras, ritmo, fator };
  } catch {
    return { amostras, ritmo, fator: 1 }; // sem ffmpeg: segue com a fala como veio
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}

/**
 * Grava o Reels do Resumo da Rodada: cartelas de placares, tabela, Novos Contratados,
 * Candidatos a Craque e a chamada. Cada cartela estica até a fala do Locutor caber.
 */
export async function gravarResumo(dados: DadosDoResumo, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-resumo-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      console.log('Locução:');
      const base = new RoteiroResumo(dados);
      const falasBase = narracaoDoResumo(base);
      const vozes = await sintetizar(falasBase);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroResumo(dados, minimos);
      const falas = narracaoDoResumo(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararResumo(d, m, f), [dados, minimos, fps] as const);
    console.log(`Resumo da Rodada ${dados.rodada} · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Grava o Reels de apresentação da Liga (o primeiro post do perfil). */
export async function gravarApresentacao(dados: DadosDaApresentacao, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-apresentacao-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      console.log('Locução:');
      const base = new RoteiroApresentacao(dados);
      const falasBase = narracaoDaApresentacao(base);
      const vozes = await sintetizar(falasBase);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroApresentacao(dados, minimos);
      const falas = narracaoDaApresentacao(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararApresentacao(d, m, f), [dados, minimos, fps] as const);
    console.log(`Apresentação da Liga · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels de Abertura de uma Temporada nova (Séries, Acesso, novidades e Inscrição). */
export async function gravarAberturaDaTemporada(dados: DadosDaAberturaDaTemporada, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-abertura-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      console.log('Locução:');
      const base = new RoteiroAberturaDaTemporada(dados);
      const falasBase = narracaoDaAbertura(base);
      const vozes = await sintetizar(falasBase);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroAberturaDaTemporada(dados, minimos);
      const falas = narracaoDaAbertura(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararAberturaDaTemporada(d, m, f), [dados, minimos, fps] as const);
    console.log(`Abertura da Temporada ${dados.temporada} · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels de anúncio do vínculo pela DM (ADR-0013), com as telas reais do site. */
export async function gravarAnuncio(o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-anuncio-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      console.log('Locução:');
      const base = new RoteiroAnuncio();
      const falasBase = narracaoDoAnuncio(base);
      const vozes = await sintetizar(falasBase);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroAnuncio(minimos);
      const falas = narracaoDoAnuncio(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([m, f]) => window.varzea.prepararAnuncio(m, f), [minimos, fps] as const);
    console.log(`Anúncio: vínculo pela DM · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels que explica a Escalação (rodízio por Posição), com os Elencos do momento. */
export async function gravarExplicacao(dados: DadosDaExplicacao, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-explicacao-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      console.log('Locução:');
      const base = new RoteiroExplicacao(dados);
      const falasBase = narracaoDaExplicacao(base);
      const vozes = await sintetizar(falasBase);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroExplicacao(dados, minimos);
      const falas = narracaoDaExplicacao(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararExplicacao(d, m, f), [dados, minimos, fps] as const);
    console.log(`Explicação da Escalação · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels que explica o OVR: de onde vem, o que faz subir e o que o Jogador pode fazer. */
export async function gravarExplicacaoOvr(dados: DadosDaExplicacaoOvr, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-explicacao-ovr-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      console.log('Locução:');
      const base = new RoteiroExplicacaoOvr(dados);
      const falasBase = narracaoDaExplicacaoOvr(base);
      const vozes = await sintetizar(falasBase);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroExplicacaoOvr(dados, minimos);
      const falas = narracaoDaExplicacaoOvr(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararExplicacaoOvr(d, m, f), [dados, minimos, fps] as const);
    console.log(`Explicação do OVR · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels de agradecimento da Temporada 1 (ADR-0047), narrado pelo Seu Dito. */
export async function gravarAgradecimentoT1(dados: DadosDoAgradecimentoT1, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-agradecimento-t1-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DO_AGRADECIMENTO)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroAgradecimentoT1(dados);
      const falasBase = narracaoDoAgradecimentoT1(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroAgradecimentoT1(dados, minimos);
      const falas = narracaoDoAgradecimentoT1(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararAgradecimentoT1(d, m, f), [dados, minimos, fps] as const);
    console.log(`Agradecimento da Temporada 1 · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels de Fim da Temporada 2 (ADR-0126), narrado pelo Seu Dito. */
export async function gravarAgradecimentoT2(dados: DadosDoAgradecimentoT2, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-agradecimento-t2-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DO_AGRADECIMENTO)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroAgradecimentoT2(dados);
      const falasBase = narracaoDoAgradecimentoT2(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroAgradecimentoT2(dados, minimos);
      const falas = narracaoDoAgradecimentoT2(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararAgradecimentoT2(d, m, f), [dados, minimos, fps] as const);
    console.log(`Fim da Temporada 2 · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels de Fim da Temporada 3 (ADR-0163), narrado pelo Seu Dito. */
export async function gravarAgradecimentoT3(dados: DadosDoAgradecimentoT3, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-agradecimento-t3-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DO_AGRADECIMENTO_T3)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroAgradecimentoT3(dados);
      const falasBase = narracaoDoAgradecimentoT3(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroAgradecimentoT3(dados, minimos);
      const falas = narracaoDoAgradecimentoT3(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararAgradecimentoT3(d, m, f), [dados, minimos, fps] as const);
    console.log(`Fim da Temporada 3 · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels do Rebalanceamento da T2 (ADR-0067), narrado pelo Seu Dito. */
export async function gravarRebalanceamentoT2(dados: DadosDoRebalanceamentoT2, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-rebalanceamento-t2-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DO_REBALANCEAMENTO)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroRebalanceamentoT2(dados);
      const falasBase = narracaoDoRebalanceamentoT2(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroRebalanceamentoT2(dados, minimos);
      const falas = narracaoDoRebalanceamentoT2(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararRebalanceamentoT2(d, m, f), [dados, minimos, fps] as const);
    console.log(`Rebalanceamento da Temporada 2 · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels do Perfil do Time (ADR-0100), narrado pelo Seu Dito. */
export async function gravarPerfilDoTime(dados: DadosDoPerfilDoTime, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-perfil-do-time-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DO_PERFIL_DO_TIME)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroPerfilDoTime(dados);
      const falasBase = narracaoDoPerfilDoTime(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroPerfilDoTime(dados, minimos);
      const falas = narracaoDoPerfilDoTime(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararPerfilDoTime(d, m, f), [dados, minimos, fps] as const);
    console.log(`Perfil do Time · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels da Mudança de Endereço (ADR-0104), narrado pelo Seu Dito. */
export async function gravarMudancaDeEndereco(o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-mudanca-de-endereco-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DA_MUDANCA_DE_ENDERECO)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroMudancaDeEndereco();
      const falasBase = narracaoDaMudancaDeEndereco(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroMudancaDeEndereco(minimos);
      const falas = narracaoDaMudancaDeEndereco(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([m, f]) => window.varzea.prepararMudancaDeEndereco(m, f), [minimos, fps] as const);
    console.log(`Mudança de Endereço · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels dos Amistosos (ADR-0129), narrado pelo Seu Dito. */
export async function gravarAmistosos(o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-amistosos-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DOS_AMISTOSOS)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroAmistosos();
      const falasBase = narracaoDosAmistosos(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroAmistosos(minimos);
      const falas = narracaoDosAmistosos(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([m, f]) => window.varzea.prepararAmistosos(m, f), [minimos, fps] as const);
    console.log(`Amistosos · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/** Reels que explica o Mundial da Mata (ADR-0211), narrado pelo Seu Dito. */
export async function gravarExplicacaoDoMundial(dados: DadosDaExplicacaoDoMundial, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-explicacao-do-mundial-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const narrador = NARRADORES.find((n) => n.id === NARRADOR_DA_EXPLICACAO_DO_MUNDIAL)!;
      console.log(`Locução (${narrador.nome}):`);
      const base = new RoteiroExplicacaoDoMundial(dados);
      const falasBase = narracaoDaExplicacaoDoMundial(base);
      const vozes = await sintetizar(falasBase, narrador.voz, narrador.jeito);
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroExplicacaoDoMundial(dados, minimos);
      const falas = narracaoDaExplicacaoDoMundial(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: [{ tipo: 'APITO_FINAL', t: 0.1 }, { tipo: 'APITO_FINAL', t: roteiro.duracao - 1.2 }], vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararExplicacaoDoMundial(d, m, f), [dados, minimos, fps] as const);
    console.log(`Mundial da Mata · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Grava um Reels de Novidades da T2 (ADR-0063). Cada fala sai na voz do seu Narrador: a do
 * Reels e, na apresentação dos Narradores, a de cada um.
 */
export async function gravarNovidades(dados: DadosDasNovidades, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-novidades-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    let minimos: Record<number, { antes?: number }> = {};
    let audio: string | null = null;
    if (!o.previa) {
      const base = new RoteiroNovidades(dados);
      const falasBase = narracaoDasNovidades(base);
      const vozes = new Map<string, Float32Array>();
      for (const id of [...new Set(falasBase.map((f) => f.narrador))]) {
        const narrador = NARRADORES.find((n) => n.id === id)!;
        const minhas = falasBase.filter((f) => f.narrador === id);
        console.log(`Locução (${narrador.nome}, ${minhas.length} fala(s)):`);
        for (const [k, v] of await sintetizar(minhas, narrador.voz, narrador.jeito)) vozes.set(k, v);
      }
      const duracao = (id: string) => vozes.get(id)!.length / TAXA;
      minimos = exigenciasDaNarracao(base, falasBase, duracao);
      const roteiro = new RoteiroNovidades(dados, minimos);
      const falas = narracaoDasNovidades(roteiro);
      const naMixagem: VozNaMixagem[] = agendarFalas(falas, duracao).map((a) => {
        console.log(`  ${a.inicio.toFixed(1).padStart(5)} s  ${falas.find((x) => x.id === a.id)!.texto}`);
        return { inicio: a.inicio, amostras: vozes.get(a.id)! };
      });
      const { esq, dir: direita } = mixar({ duracao: roteiro.duracao, segmentos: roteiro.segmentos, eventos: roteiro.eventos(), vozes: naMixagem });
      audio = join(dir, 'audio.wav');
      await writeFile(audio, codificarWav(esq, direita));
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, m, f]) => window.varzea.prepararNovidades(d, m, f), [dados, minimos, fps] as const);
    console.log(`Novidades (${dados.reels}) · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`);
    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }
    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Grava o Reels da Partida. Devolve a duração do vídeo (s). Não altera `partida`.
 */
export async function gravarReels(partidaOriginal: PartidaParaVideo, o: OpcoesGravacao): Promise<{ duracao: number }> {
  const inicio = performance.now();
  const fps = o.fps ?? 30;
  const crf = o.crf ?? 20;
  const partida: PartidaParaVideo = { ...partidaOriginal };
  // Estatísticas da Partida (ADR-0158, T4): a cartela NUMEROS entra no Roteiro antes do FIM.
  if (partida.estatisticas) partida.roteiro = { ...partida.roteiro, numeros: true };
  await mkdir(dirname(o.saida), { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'varzea-video-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(dir));

    // O áudio vem primeiro: a duração das falas define quanto cada trecho do vídeo dura.
    let audio: string | null = null;
    if (!o.previa) {
      console.log('Locução:');
      const montado = await montarAudio(partida, dir);
      audio = montado.arquivo;
      partida.roteiro = montado.roteiro;
    }
    const { duracao, totalQuadros } = await pagina.evaluate(([d, f]) => window.varzea.preparar(d, f), [partida, fps] as const);
    // Capa do Reels ao lado do vídeo: reels.mp4 → reels-capa.jpg (o job sobe as duas).
    const capa = Buffer.from(await pagina.evaluate(() => window.varzea.capa()), 'base64');
    if (o.previa) await mkdir(o.previa, { recursive: true }).then(() => writeFile(join(o.previa!, 'capa.jpg'), capa));
    else await writeFile(o.saida.replace(/\.mp4$/, '-capa.jpg'), capa);

    const r = partida.resultado;
    console.log(
      `${IDENTIDADE[r.times.mandante].sigla} ${r.gols.mandante} × ${r.gols.visitante} ${IDENTIDADE[r.times.visitante].sigla}` +
        ` · ${duracao.toFixed(1)} s · ${totalQuadros} quadros a ${fps} fps`,
    );

    if (o.previa) {
      await gravarPrevia(pagina, o.previa, fps, o.instantes);
      return { duracao };
    }

    await codificar(pagina, totalQuadros, audio!, o.saida, fps, crf);
    console.log(`Pronto: ${o.saida} (${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
    return { duracao };
  } finally {
    await navegador.close();
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Narração do Ao Vivo do site: o jogo inteiro narrado, no tempo do Ao Vivo, com a torcida
 * por baixo. Mesma voz do Reels (e o mesmo cache de falas). Grava um .m4a em `saida`.
 */
export async function gravarNarracaoAoVivo(partida: PartidaParaVideo, saida: string): Promise<{ duracao: number; falas: number }> {
  const inicio = performance.now();
  const timeline = new Timeline(partida.resultado, partida.escalacoes, partida.torcida ? { torcida: partida.torcida } : {});
  const opcoes = { mataMata: partida.mataMata ?? null, briga: partida.briga ?? null, tecnicos: partida.tecnicos ?? null, marcacoes: partida.marcacoes ?? null, suspensao: partida.suspensao ?? null, femininas: partida.femininas ?? null, ...(partida.amistoso ? { amistoso: true } : {}) };
  const narrador = narradorDa(partida.resultado.seed);
  // Pedidos de até 20 falas novas: um pedido só com o jogo inteiro ficaria longo demais para
  // recortar. Só as que não estão no cache vão (ADR-0059). Sem cota, falha em vez de gravar
  // um áudio mudo: a narração fica para o job seguinte refazer (ADR-0132).
  const falar = (lista: FalaAoVivo[]) => sintetizar(lista.map((f) => ({ id: f.id, texto: f.texto, tom: f.tom }) as Fala), narrador.voz, narrador.jeito, 20, true);
  // Primeiro as âncoras: com a duração real delas, o enchimento é escrito para a hora em que
  // vai ser dito, olhando o que a tela mostra ali (ADR-0070). Depois, o enchimento.
  const vozes = await falar(ancorasAoVivo(timeline, partida.apelidos, opcoes));
  const falas = roteiroAoVivo(timeline, partida.apelidos, opcoes, (id) => vozes.get(id)!.length / TAXA);
  for (const [id, v] of await falar(falas.filter((f) => f.tipo === 'enchimento'))) vozes.set(id, v);
  const duracaoFala = (id: string) => vozes.get(id)!.length / TAXA;
  const agenda = agendarAoVivo(falas, duracaoFala);
  const fimFala = (a: { id: string; inicio: number; fim?: number }) => a.fim ?? a.inicio + duracaoFala(a.id);
  const ultima = agenda.reduce((m, a) => Math.max(m, fimFala(a)), 0);
  const duracao = Math.max(duracaoAoVivo(timeline), ultima) + 1.5;
  const falando = agenda.reduce((s, a) => s + fimFala(a) - a.inicio, 0);
  console.log(`  Ao Vivo: ${agenda.length} de ${falas.length} falas, ${Math.round((100 * falando) / duracaoAoVivo(timeline))}% do tempo com voz.`);
  const { esq, dir } = mixarAoVivo({ duracao, eventos: eventosAoVivo(timeline), vozes: agenda.map((a) => ({ inicio: a.inicio, amostras: vozes.get(a.id)!, ...(a.fim !== undefined ? { fim: a.fim } : {}) })) });
  const pasta = await mkdtemp(join(tmpdir(), 'varzea-aovivo-'));
  try {
    const wav = join(pasta, 'aovivo.wav');
    await writeFile(wav, codificarWav(esq, dir));
    await mkdir(dirname(saida), { recursive: true });
    await new Promise<void>((ok, erro) => {
      const ff = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', saida], { stdio: 'inherit' });
      ff.on('error', erro);
      ff.on('close', (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg saiu com código ${c}`))));
    });
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
  console.log(`Narração do Ao Vivo: ${saida} (${duracao.toFixed(0)} s de áudio, ${((performance.now() - inicio) / 1000).toFixed(1)} s)`);
  return { duracao, falas: agenda.length };
}

export async function exportarEscudos(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  const tmp = await mkdtemp(join(tmpdir(), 'varzea-escudos-'));
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage();
    await pagina.goto(await montarPagina(tmp));
    const times = await pagina.evaluate(() => window.varzea.times());
    for (const t of times) {
      const png = await pagina.evaluate(([time]) => window.varzea.escudoPng(time, 40), [t] as const);
      await writeFile(join(dir, `${t.toLowerCase()}.png`), Buffer.from(png, 'base64'));
    }
    console.log(`Escudos: ${times.length} PNGs (800×960) em ${dir}`);
  } finally {
    await navegador.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

/**
 * Destaques do perfil (ADR-0109): uma capa PNG por destaque e os Stories em JPEG, com nomes
 * na ordem de postagem (ex.: 1-como-entrar/1.jpg).
 */
export async function exportarDestaques(dir: string, campeao?: CampeaoNoDestaque, comVideo = false): Promise<string[]> {
  await mkdir(dir, { recursive: true });
  const tmp = await mkdtemp(join(tmpdir(), 'varzea-destaques-'));
  const navegador = await chromium.launch();
  const feitos: string[] = [];
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(tmp));
    for (const [i, d] of DESTAQUES.entries()) {
      const pasta = join(dir, `${i + 1}-${pastaDoDestaque(d.nome)}`);
      await mkdir(pasta, { recursive: true });
      const capa = await pagina.evaluate(([id]) => window.varzea.capaDoDestaque(id), [d.id] as const);
      await writeFile(join(pasta, 'capa.png'), Buffer.from(capa, 'base64'));
      feitos.push(join(pasta, 'capa.png'));
      for (const [k, s] of d.stories.entries()) {
        const jpg = await pagina.evaluate(([story, c]) => window.varzea.storyDoDestaque(story, c ?? undefined), [s, campeao ?? null] as const);
        const imagem = join(comVideo ? tmp : pasta, comVideo ? `${d.id}-${k + 1}.jpg` : `${k + 1}.jpg`);
        await writeFile(imagem, Buffer.from(jpg, 'base64'));
        if (comVideo) {
          // Story em vídeo (ADR-0110): a imagem parada com a trilha dos Reels.
          const trilha = join(tmp, 'trilha.wav');
          if (!existsSync(trilha)) {
            const { esq, dir: direita } = trilhaDoStory();
            await writeFile(trilha, codificarWav(esq, direita));
          }
          await storyEmVideo(imagem, trilha, join(pasta, `${k + 1}.mp4`));
          feitos.push(join(pasta, `${k + 1}.mp4`));
        } else feitos.push(imagem);
      }
    }
    console.log(`Destaques: ${feitos.length} arquivos em ${dir}`);
    return feitos;
  } finally {
    await navegador.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

/** Um quadro de cada momento: abertura, cada lance (logo depois da resolução) e fim. */
/** A página de gravação expõe `window.varzea` (contrato em video/api.ts). */
export type { VarzeaApi };

async function gravarPrevia(pagina: import('playwright').Page, dir: string, fps: number, instantes: number[] = []): Promise<void> {
  await mkdir(dir, { recursive: true });
  const segs = await pagina.evaluate(() => window.varzea.segmentos());
  if (process.env.SEGMENTOS) for (const s of segs) console.log(JSON.stringify(s));
  const momentos: [string, number][] = [];
  segs.forEach((s, i) => {
    const em = (f: number) => Math.floor((s.inicio + (s.fim - s.inicio) * f) * fps);
    if (s.tipo === 'ABERTURA') momentos.push(['00-abertura', em(0.6)]);
    else if (s.tipo === 'PENALTIS') for (const f of [0.05, 0.17, 0.24, 0.3, 0.52, 0.97]) momentos.push([`${String(i).padStart(2, '0')}-penaltis-${Math.round(f * 100)}`, em(f)]);
    else if (s.tipo === 'TROCA') for (const f of [0.15, 0.45, 0.75]) momentos.push([`${String(i).padStart(2, '0')}-troca-${Math.round(f * 100)}`, em(f)]);
    else if (s.tipo !== 'LANCE' && s.tipo !== 'FIM') momentos.push([`${String(i).padStart(2, '0')}-${s.tipo.toLowerCase()}`, em(0.85)]);
    else if (s.tipo === 'FIM') momentos.push([`${String(i).padStart(2, '0')}-fim`, em(0.75)]);
    else {
      const r = s.resolucao ?? s.inicio;
      momentos.push([`${String(i).padStart(2, '0')}-lance-a`, Math.floor((s.inicio + (r - s.inicio) * 0.6) * fps)]);
      momentos.push([`${String(i).padStart(2, '0')}-lance-b`, Math.floor((r + (s.fim - r) * 0.45) * fps)]);
    }
  });
  for (const t of instantes) momentos.push([`t-${t.toFixed(2).padStart(6, '0')}`, Math.floor(t * fps)]);
  for (const [nome, n] of momentos) {
    const [jpeg] = await pagina.evaluate(([q]) => window.varzea.capturar(q, 1, 0.95), [n] as const);
    await writeFile(join(dir, `${nome}.jpg`), Buffer.from(jpeg!, 'base64'));
  }
  console.log(`Prévia: ${momentos.length} quadros em ${dir}`);
}

/**
 * Stories do dia (ADR-0126): um JPEG 1080 × 1920 por Story, na ordem dada. Com `comVideo`, cada
 * um sai também em MP4 de 15 s com a música tema dos Reels (como os destaques, ADR-0110).
 */
export async function exportarStoriesDoDia(dir: string, stories: readonly (StoryDoDia & { arquivo: string })[], comVideo = false): Promise<string[]> {
  await mkdir(dir, { recursive: true });
  const tmp = await mkdtemp(join(tmpdir(), 'varzea-stories-'));
  const navegador = await chromium.launch();
  const feitos: string[] = [];
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1920 } });
    pagina.on('pageerror', (e) => console.error('[página]', e.message));
    await pagina.goto(await montarPagina(tmp));
    for (const { arquivo, ...s } of stories) {
      const jpg = await pagina.evaluate((story) => window.varzea.storyDoDia(story), s as StoryDoDia);
      const saida = join(dir, arquivo);
      await writeFile(saida, Buffer.from(jpg, 'base64'));
      feitos.push(saida);
      if (comVideo) {
        const trilha = join(tmp, 'trilha.wav');
        if (!existsSync(trilha)) {
          const { esq, dir: direita } = trilhaDoStory();
          await writeFile(trilha, codificarWav(esq, direita));
        }
        const mp4 = saida.replace(/\.jpg$/, '.mp4');
        await storyEmVideo(saida, trilha, mp4);
        feitos.push(mp4);
      }
    }
    console.log(`Stories do dia: ${feitos.length} arquivos em ${dir}`);
    return feitos;
  } finally {
    await navegador.close();
    await rm(tmp, { recursive: true, force: true });
  }
}
