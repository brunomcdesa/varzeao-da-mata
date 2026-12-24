/**
 * Arte de Natal da Liga: a árvore com os escudos dos 20 Times, em post (4:5) ou Story (9:16).
 * Sem tempo é a arte parada; com `t` (segundos) é o quadro do vídeo de 15 s.
 */
import { TIMES_DA_EXPANSAO, TIMES_FUNDADORES, TIMES_NOVOS, type TimeId } from '@liga/shared';
import displayUrl from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import textoUrl from '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2';
import escudoUrl from '../../../../docs/marca/perfil.png';
import { boneco, uniforme } from '../../src/apresentacao.js';
import { COR_DO_EFEITO } from '../../src/comemoracoesT4.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharBola, desenharEscudo } from '../../src/desenho.js';
import { ALTURA_ESCUDO, LARGURA_ESCUDO } from '../../src/escudos.js';
import { COLUNAS, COR, Pincel, ruido } from '../../src/pixel.js';
import { QUADROS_DO_PRESENTE } from '../../src/presente.js';
import type { Visual } from '../../src/sprites.js';
import { desenharEscudoDaLiga } from '../../src/video.js';

const LUZES = ['#FF4B3E', '#FFD23F', '#4BE36B', '#4FB8FF'];
const CEU = ['#0B1230', '#101A3E', '#17254B', '#1F3355', '#29455C'];
const CX = COLUNAS / 2;

/** Roteiro do vídeo, em cima da batida do tema (128 bpm: duas voltas de 7,5 s). */
const BATIDA = 60 / 128;
const ESCUDOS_DE = BATIDA * 2;
const POR_ESCUDO = BATIDA / 2;
const ESTRELA_EM = BATIDA * 13;
const CHACOALHA_EM = BATIDA * 16;
const TAMPA_EM = BATIDA * 19;
const TACA_EM = BATIDA * 20;
/** Tempo do vídeo; null na arte parada (tudo aceso, taça já no alto). */
type Tempo = number | null;
/** Pulo de 1 batida a cada 2, em pixels inteiros. */
const pulo = (t: number, fase: number, alto: number) => Math.round(alto * Math.max(0, Math.sin(((t / BATIDA + fase) % 2) * Math.PI)));

interface Medidas {
  /** Linhas da grade (altura do canvas / 4). */
  linhas: number;
  titulo: number;
  estrela: number;
  /** Topo da copa, altura de cada andar e escala dos escudos. */
  copa: number;
  andar: number;
  escudo: number;
  horizonte: number;
  /** Linha dos pés da turma. */
  pes: number;
  rodape: number;
}
const MEDIDAS: Record<'post' | 'story', Medidas> = {
  post: { linhas: 338, titulo: 33, estrela: 58, copa: 65, andar: 32, escudo: 1.25, horizonte: 218, pes: 293, rodape: 304 },
  story: { linhas: 480, titulo: 75, estrela: 103, copa: 111, andar: 37, escudo: 1.5, horizonte: 288, pes: 366, rodape: 376 },
};

function ceuEMata(pin: Pincel, m: Medidas): void {
  const faixa = m.horizonte / CEU.length;
  for (let y = 0; y < m.horizonte; y++) {
    const f = y / faixa;
    const i = Math.min(CEU.length - 1, Math.floor(f));
    pin.r(0, y, COLUNAS, 1, CEU[i]!);
    // Dithering só na passagem de uma faixa para a outra.
    if (i < CEU.length - 1 && f - i > 0.75) for (let x = y % 2; x < COLUNAS; x += 2) pin.r(x, y, 1, 1, CEU[i + 1]!);
  }
  for (let i = 0; i < 90; i++) {
    const [x, y] = [Math.floor(ruido(i, 1, 21) * COLUNAS), Math.floor(ruido(i, 2, 21) * (m.horizonte - 50))];
    pin.r(x, y, 1, 1, i % 3 ? '#7F93BD' : '#F4F1DC');
    if (i % 15 === 0) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) pin.r(x + dx, y + dy, 1, 1, '#7F93BD');
  }
  const copaDaMata = (cx: number, cy: number, raio: number, s: number, cores: readonly [string, string, string]) => {
    for (let y = -raio; y <= raio; y++) for (let x = -raio; x <= raio; x++) {
      if (Math.hypot(x, y * 1.15) / raio > 1 - ruido(cx + x, cy + y, s) * 0.18) continue;
      const luz = -x * 0.5 - y;
      pin.r(cx + x, cy + y, 1, 1, luz > raio * 0.6 ? cores[2] : luz > 0 ? cores[1] : cores[0]);
    }
  };
  for (let i = 0; i < 26; i++) copaDaMata(i * 11, m.horizonte - 18 - Math.floor(ruido(i, 3, 5) * 14), 13 + Math.floor(ruido(i, 4, 5) * 6), i, ['#0E2130', '#12293A', '#183444']);
  pin.r(0, m.horizonte - 16, COLUNAS, 18, '#0E2130');
  for (let i = 0; i < 24; i++) copaDaMata(i * 12, m.horizonte - 5 - Math.floor(ruido(i, 5, 6) * 7), 10 + Math.floor(ruido(i, 6, 6) * 5), i + 50, ['#0F2419', COR.mata, COR.mataMedia]);
}

function gramado(pin: Pincel, m: Medidas): void {
  for (let y = m.horizonte; y < m.linhas; y++) pin.r(0, y, COLUNAS, 1, Math.floor((y - m.horizonte) / 16) % 2 ? '#2F6A33' : '#35743A');
  for (let i = 0; i < 420; i++) pin.r(ruido(i, 7, 8) * COLUNAS, m.horizonte + ruido(i, 8, 8) * (m.linhas - m.horizonte), 1, 2, i % 2 ? '#285C2E' : '#458848');
  // Linha de cal e o terrão gasto embaixo da turma.
  for (let x = 0; x < COLUNAS; x++) if (ruido(x, 1, 4) > 0.07) pin.r(x, m.horizonte + 6, 1, 2, COR.cal);
  for (let y = -13; y <= 13; y++) for (let x = -132; x <= 132; x++) {
    const d = Math.hypot(x / 132, y / 13) + (ruido(Math.floor(x / 3), Math.floor(y / 2), 9) - 0.5) * 0.28;
    if (d < 0.9) pin.r(CX + x, m.pes - 2 + y, 1, 1, ruido(x, y, 2) < 0.07 ? '#6E3B28' : '#85492F');
  }
}

function lampada(pin: Pincel, x: number, y: number, i: number, t: Tempo, ligaEm = 0): void {
  const cor = LUZES[i % LUZES.length]!;
  // Apagada: 1 em cada 3, trocando a cada 2 batidas (ou todas, antes de ligar).
  if (t !== null && (t < ligaEm || (Math.floor(t / (BATIDA * 2)) + i) % 3 === 0)) {
    pin.r(x, y, 2, 2, '#2B3140');
    pin.r(x, y, 1, 1, cor);
    return;
  }
  pin.ctx.save();
  pin.ctx.globalAlpha = 0.16;
  pin.r(x - 3, y - 2, 8, 6, cor);
  pin.r(x - 2, y - 3, 6, 8, cor);
  pin.ctx.globalAlpha = 0.3;
  pin.r(x - 1, y - 1, 4, 4, cor);
  pin.ctx.restore();
  pin.r(x, y, 2, 2, cor);
  pin.r(x, y, 1, 1, '#FFF6D8');
}

/** Varal de luzes de ponta a ponta, em barrigas. */
function varal(pin: Pincel, y0: number, vaos: number, barriga: number, semente: number, t: Tempo): void {
  const w = COLUNAS / vaos;
  const y = (x: number) => { const f = (x % w) / w; return Math.round(y0 + barriga * 4 * f * (1 - f)); };
  for (let x = 0; x < COLUNAS; x++) pin.r(x, y(x), 1, 1, '#0A1410');
  for (let x = 5, i = semente; x < COLUNAS - 3; x += 13, i++) lampada(pin, x, y(x) + 1, i, t);
}

const passoDe = (m: Medidas) => LARGURA_ESCUDO * m.escudo + 3.5;
/** Meia largura da copa no andar (0 a 4), com f de 0 (topo) a 1 (barra). */
function meiaCopa(m: Medidas, andar: number, f: number): number {
  const passo = passoDe(m);
  const fim = ((andar + 2) * passo) / 2 + 12;
  const ini = andar === 0 ? 3 : ((andar + 1) * passo) / 2 - 7;
  return Math.round(ini + (fim - ini) * Math.pow(f, andar === 0 ? 0.62 : 0.8));
}

function arvore(pin: Pincel, m: Medidas): void {
  const base = m.copa + m.andar * 5;
  // Vaso vermelho, com a borda e a luz da esquerda.
  pin.r(CX - 20, base + 2, 40, 20, '#4A1016');
  pin.r(CX - 19, base + 2, 38, 19, '#A3262A');
  pin.r(CX - 19, base + 2, 8, 19, '#C93A34');
  pin.r(CX + 11, base + 2, 8, 19, '#7C1B28');
  // De baixo para cima: cada andar cobre o topo do seguinte.
  for (let a = 4; a >= 0; a--) {
    const topo = m.copa + a * m.andar;
    for (let y = 0; y < m.andar + 4; y++) {
      const f = Math.min(1, y / (m.andar - 1));
      const w = y >= m.andar ? meiaCopa(m, a, 1) - (y - m.andar + 1) : meiaCopa(m, a, f);
      for (let x = -w; x <= w; x++) {
        // Barra recortada em pontas de folha.
        if (y >= m.andar && (Math.abs(x + a * 3) % 8) > 7 - (y - m.andar) * 2) continue;
        const borda = Math.abs(x) >= w;
        const luz = -x / w * 0.55 - (f - 0.5) * 0.7 + (ruido(Math.floor(x / 2), Math.floor((topo + y) / 2), 3) - 0.5) * 0.55;
        pin.r(CX + x, topo + y, 1, 1, borda || y === m.andar + 3 ? '#0D2417' : luz > 0.42 ? '#5FA653' : luz > 0 ? COR.folha : luz > -0.45 ? COR.mataClara : COR.mataMedia);
      }
    }
  }
}

/** Luzes nas pontas e entre os andares; depois os escudos por cima, da barra para o topo. */
function enfeites(pin: Pincel, m: Medidas, times: readonly TimeId[], tempo: Tempo): void {
  const passo = passoDe(m);
  let i = 0;
  for (let a = 0; a < 5; a++) {
    const w = meiaCopa(m, a, 1) - 3;
    const y = m.copa + (a + 1) * m.andar - 1;
    const n = a + 3;
    for (let k = 0; k < n; k++) {
      const f = k / (n - 1);
      lampada(pin, Math.round(CX - w + 2 * w * f) - 1, y + (k > 0 && k < n - 1 ? 1 : 0), i++, tempo, ESTRELA_EM);
    }
  }
  let t = 0;
  for (let a = 0; a < 5; a++) {
    const n = a + 2;
    const y = m.copa + a * m.andar + (m.andar - ALTURA_ESCUDO * m.escudo) / 2 + (a === 0 ? 1 : 0);
    for (let k = 0; k < n; k++, t++) {
      const x = CX + (k - (n - 1) / 2) * passo - (LARGURA_ESCUDO * m.escudo) / 2;
      // Entra de cima, em 4 passos de pixel inteiro, com um brilho nos cantos.
      const ordem = [18, 15, 11, 6, 0][a]! + k;
      const q = tempo === null ? 99 : Math.floor((tempo - ESCUDOS_DE - ordem * POR_ESCUDO) * 15);
      if (q < 0) continue;
      desenharEscudo(pin, times[t]!, x, y + ([-9, -4, 1][q] ?? 0), m.escudo, { estrelas: false });
      if (q >= 2 && q < 6) {
        const [w, h, d] = [LARGURA_ESCUDO * m.escudo, ALTURA_ESCUDO * m.escudo, q - 1];
        for (const [bx, by] of [[x - d, y - d], [x + w + d - 2, y - d], [x - d, y + h + d - 5], [x + w + d - 2, y + h + d - 5]] as const) pin.r(bx, by, 2, 2, '#FFF2B0');
      }
    }
  }
}

const ESTRELA = ['.......K.......', '......KYK......', '......KYK......', '.....KYYYK.....', '.KKKKKYYYKKKKK.', 'KYYYYYYYYYYYYYK', '.KYYYYYYYYYYYK.', '..KYYYYYYYYYK..', '...KYYYYYYYK...', '...KYYYYYYYK...', '..KYYYYYYYYYK..', '..KYYYKKKYYYK..', '.KYYKK...KKYYK.', '.KKK.......KKK.'];
function estrela(pin: Pincel, y0: number, t: Tempo): void {
  const acesa = t === null || t >= ESTRELA_EM;
  const pulsa = t === null ? 0 : t < ESTRELA_EM + 0.35 ? 8 : Math.floor(t / BATIDA) % 2 ? 2 : 0;
  pin.ctx.save();
  if (acesa) for (const [raio, a] of [[17, 0.07], [13, 0.1], [9, 0.14]] as const) {
    const r = raio + pulsa;
    pin.ctx.globalAlpha = a;
    for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); pin.r(CX - w, y0 + 7 + y, 2 * w, 1, '#FFD23F'); }
  }
  pin.ctx.restore();
  ESTRELA.forEach((l, y) => [...l].forEach((c, x) => { if (c !== '.') pin.r(CX - 7 + x, y0 + y, 1, 1, !acesa ? (c === 'K' ? '#2B2118' : '#6B5A34') : c === 'K' ? '#5A3A08' : x < 7 && y < 9 ? '#FFE27A' : y > 9 ? '#D99A06' : COR.amarelo); }));
}

function sombra(pin: Pincel, cx: number, y: number, w: number): void {
  pin.ctx.save();
  pin.ctx.globalAlpha = 0.35;
  pin.r(cx - w / 2 + 3, y - 2, w - 6, 5, '#14090A');
  pin.r(cx - w / 2, y - 1, w, 3, '#14090A');
  pin.ctx.restore();
}

function turma(pin: Pincel, m: Medidas, t: Tempo): void {
  const e = 3;
  const festa = t !== null && t >= TACA_EM;
  const quem: { time: TimeId; dx: number; pose: Parameters<typeof boneco>[1]; v: Partial<Visual> }[] = [
    { time: 'ONC', dx: -108, pose: 'FRENTE_COMEMORA', v: { pele: '#8D5A3A', cabelo: '#1E1410' } },
    { time: 'ARA', dx: -66, pose: 'FRENTE_PARADO', v: { pele: '#E2A77C', cabelo: '#5A3218', boneco: 'FEMININO' } },
    { time: 'JAC', dx: 66, pose: 'FRENTE_PARADO', v: { pele: '#5E3A26', cabelo: '#15100D' } },
    { time: 'BOT', dx: 108, pose: 'FRENTE_COMEMORA', v: { pele: '#C98B5E', cabelo: '#2A1A12' } },
  ];
  quem.forEach((q, i) => {
    // Balanço de 1 px na batida; com a taça no alto, todo mundo pula de braços para cima.
    const alto = t === null ? 0 : pulo(t, i % 2, festa ? 7 : 1);
    const pose = t === null ? q.pose : festa || (t >= ESTRELA_EM && t < CHACOALHA_EM) ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO';
    sombra(pin, CX + q.dx, m.pes, 30 - alto);
    boneco(pin, pose, { ...uniforme(q.time, 'ATA', q.time), ...q.v, chapeu: 'GORRO_NATAL' }, CX + q.dx - 6 * e, m.pes - 16 * e - alto, e);
  });
  // Papai Noel abre o presente (caixa verde, para não sumir na roupa): sai a taça.
  const noel: Visual = { camisa: '#D8322A', detalhe: '#F2F2EE', calcao: '#D8322A', meiao: '#F2F2EE', pele: '#E8B48C', cabelo: '#F2F2EE', barba: 'CHEIA', chapeu: 'GORRO_NATAL' };
  const n = t === null || festa ? 3 : t >= TAMPA_EM ? 2 : t >= CHACOALHA_EM && Math.floor((t - CHACOALHA_EM) / (BATIDA / 2)) % 2 === 0 ? 1 : 0;
  const f = QUADROS_DO_PRESENTE[n]!;
  const [x0, y0] = [CX - 6 * e, m.pes - 16 * e];
  const pontos = (l: typeof f.frente, dy = 0) => l.forEach(([x, y, c]) => pin.r(x0 + x * e, y0 + y * e + dy, e, e, c === 'R' ? '#2F9E57' : COR_DO_EFEITO[c] ?? '#FFFFFF'));
  sombra(pin, CX, m.pes, 40);
  if (t !== null && n === 3) {
    // A taça sobe por trás dele e fica flutuando; o confete é o de `confete`.
    const sobe = Math.min(1, (t - TACA_EM) / 0.3);
    const noAlto = sobe < 1 ? Math.round((1 - sobe) * 24) : -pulo(t, 0, 2);
    pontos(f.frente.filter(([x, y]) => y < 0 && x >= 2 && x < 10), noAlto);
  }
  boneco(pin, `T4_PRESENTE_${n}` as Parameters<typeof boneco>[1], noel, x0, y0, e);
  if (t === null) f.frente.forEach(([x, y, c]) => pin.r(x0 + x * e, y0 + y * e, e, e, c === 'R' && y >= 13 ? '#2F9E57' : COR_DO_EFEITO[c] ?? '#FFFFFF'));
  else pontos(n === 3 ? f.frente.filter(([, y]) => y >= 13) : f.frente);
  sombra(pin, CX + 38, m.pes + 3, 9);
  desenharBola(pin, { x: CX + 38, y: m.pes + 4 }, 0);
}

/** Confete que estoura da caixa: sobe, perde força no ar e cai devagar (3 estouros, na batida). */
function confete(pin: Pincel, m: Medidas, t: number): void {
  for (let k = 0; k < 3; k++) {
    const dt = t - TACA_EM - k * BATIDA * 4;
    if (dt < 0) continue;
    for (let i = 0; i < 28; i++) {
      const s = i + k * 40;
      const [vx, vy] = [(ruido(s, 1, 31) - 0.5) * 230, 190 + ruido(s, 2, 31) * 230];
      const freio = 1 - Math.exp(-2.2 * dt);
      const x = CX + (vx / 2.2) * freio + Math.sin(dt * 4 + s) * 2;
      const y = m.pes - 50 - (vy / 2.2) * freio + 26 * dt * dt * (1 / (1 + dt * 0.5));
      if (y > m.pes + 6) continue;
      const deitado = Math.floor(dt * 6 + s) % 2 === 0;
      pin.r(x, y, deitado ? 3 : 2, deitado ? 2 : 3, ['#FF4B3E', '#FFD23F', '#4BE36B', '#4FB8FF', '#F2F2EE'][i % 5]!);
    }
  }
}

type Formato = 'post' | 'story';
let marca: HTMLImageElement;
const fundos = new Map<Formato, HTMLCanvasElement>();
const novaTela = (qual: Formato) => Object.assign(document.createElement('canvas'), { width: 1080, height: qual === 'post' ? 1350 : 1920 });

/** O que não se mexe (céu, mata, campo e a árvore sem enfeite), desenhado uma vez. */
function fundo(qual: Formato): HTMLCanvasElement {
  let c = fundos.get(qual);
  if (!c) {
    c = novaTela(qual);
    const pin = new Pincel(c.getContext('2d')!);
    ceuEMata(pin, MEDIDAS[qual]);
    gramado(pin, MEDIDAS[qual]);
    arvore(pin, MEDIDAS[qual]);
    fundos.set(qual, c);
  }
  return c;
}

function desenhar(c: HTMLCanvasElement, qual: Formato, t: Tempo): void {
  const m = MEDIDAS[qual];
  const pin = new Pincel(c.getContext('2d')!);
  pin.ctx.drawImage(fundo(qual), 0, 0);
  varal(pin, qual === 'post' ? -1 : 40, 3, 9, 0, t);
  enfeites(pin, m, [...TIMES_FUNDADORES, ...TIMES_NOVOS, ...TIMES_DA_EXPANSAO], t);
  estrela(pin, m.estrela - 8, t);
  turma(pin, m, t);
  if (t !== null) confete(pin, m, t);
  pin.texto('FELIZ NATAL', CX, m.titulo, pin.caber('FELIZ NATAL', 214, 60, FONTE_DISPLAY), FONTE_DISPLAY, COR.placa, { contorno: '#A81E1E', espessura: 2 });
  pin.tabua(CX - 100, m.rodape, 200, 28);
  desenharEscudoDaLiga(pin, marca, CX - 82, m.rodape + 14, 22);
  pin.texto('Varzeão da Mata', CX + 12, m.rodape + 10, 17, FONTE_DISPLAY, COR.amarelo);
  pin.texto('@varzeao_da_mata', CX + 12, m.rodape + 21, 8, FONTE_TEXTO, COR.placa, { peso: 600 });
}

async function preparar(): Promise<void> {
  if (marca) return;
  for (const f of [new FontFace('Jersey 10', `url(${displayUrl})`), new FontFace('Pixelify Sans', `url(${textoUrl})`, { weight: '600' })]) document.fonts.add(await f.load());
  marca = new Image();
  marca.src = escudoUrl;
  await marca.decode();
}

Object.assign(globalThis, {
  arteDeNatal: async (qual: Formato) => {
    await preparar();
    const c = novaTela(qual);
    desenhar(c, qual, null);
    return c.toDataURL('image/png');
  },
  quadrosDeNatal: async (tempos: number[]) => {
    await preparar();
    const c = novaTela('story');
    return tempos.map((t) => {
      desenhar(c, 'story', t);
      return c.toDataURL('image/png').split(',')[1]!;
    });
  },
});
