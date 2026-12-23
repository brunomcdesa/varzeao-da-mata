/**
 * Técnico à beira do campo (ADR-0111): a área técnica de cada Time, perto do meio de campo, na
 * lateral da Arquibancada (mandante à esquerda, visitante à direita), com o Banco de madeira e o
 * boneco do Técnico. Ele vibra no gol a favor, põe as mãos na cabeça no gol sofrido e reclama nos
 * cartões contra o Time. Sem Técnico, a área fica vazia. O boneco usa a aparência do dono (como
 * a de um Jogador) e os Itens da Loja do Técnico congelados na Escalação.
 */
import { IDENTIDADE, ITEM_POR_CODIGO, type BeiraDaLoja, type ItensEquipados, type TimeId } from '@liga/shared';
import type { Lado } from '@liga/sim';
import { CAMPO } from './cenario.js';
import { COLUNAS, COR, type Pincel } from './pixel.js';
import { aparencia, ALTURA_SPRITE, COR_DO_GORRO, comGorro, LARGURA_SPRITE } from './sprites.js';
import type { Visual } from './sprites.js';
import type { EstadoQuadro } from './timeline.js';

export type GestoDoTecnico = 'PARADO' | 'VIBRA' | 'MAOS_NA_CABECA' | 'RECLAMA';

/** O Técnico de um lado, como a Escalação guardou. */
export interface TecnicoNoJogo {
  /** O @ do dono (a aparência sai dele, como a de um Jogador). */
  nome: string;
  itens?: ItensEquipados | null;
}

const CABECA = [
  '....KKKK....',
  '...KHHHHK...',
  '..KHHHHHHK..',
  '..KHSSSSHK..',
  '..KSKSSKSK..',
  '..KSSSSSSK..',
  '...KSSSSK...',
];
const PERNAS = ['...KBKKBK...', '...KBKKBK...', '...KKKKKK...'];

/** Grades 12 × 16, como as dos Jogadores: C jaqueta, c zíper, B calça. */
export const GRADES_DO_TECNICO: Record<GestoDoTecnico, readonly string[]> = {
  PARADO: [...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KCKCccCKCK.', '.KSKCccCKSK.', '..KBBBBBBK..', '...KBBBBK...', ...PERNAS],
  VIBRA: [
    '.S..KKKK..S.',
    '.CKKHHHHKKC.',
    '.CKHHHHHHKC.',
    '.CKHSSSSHKC.',
    '.CKSKSSKSKC.',
    '.CKSSKKSSKC.',
    '.KKKSSSSKKK.',
    '..KCCCCCCK..',
    '..KCCccCCK..',
    '..KCCccCCK..',
    '..KCCccCCK..',
    '..KBBBBBBK..',
    '...KBBBBK...',
    ...PERNAS,
  ],
  // Mãos em cima da cabeça e cotovelos para fora (o losango dos braços).
  MAOS_NA_CABECA: [
    '....KKKK....',
    '..SSHHHHSS..',
    '.CKHHHHHHKC.',
    'C.KHSSSSHK.C',
    '.CKSKSSKSKC.',
    '.CKSSKKSSKC.',
    '.CKKSSSSKKC.',
    '..KCCCCCCK..',
    '..KCCccCCK..',
    '..KCCccCCK..',
    '..KCCccCCK..',
    '..KBBBBBBK..',
    '...KBBBBK...',
    ...PERNAS,
  ],
  RECLAMA: [
    '....KKKK..S.',
    '...KHHHHK.C.',
    '..KHHHHHHKC.',
    '..KHSSSSHKC.',
    '..KSKSSKSKC.',
    '..KSSKKSSKC.',
    '...KSSSSKKK.',
    '..KCCCCCCK..',
    '.KCCCccCCK..',
    '.KCKCccCCK..',
    '.KSKCccCKK..',
    '..KBBBBBBK..',
    '...KBBBBK...',
    ...PERNAS,
  ],
};

/** Linha da cabeça com os olhos (o "KSSK" do rosto) e a de cima do rosto, em cada gesto. */
const OLHOS: Record<GestoDoTecnico, number> = { PARADO: 4, VIBRA: 4, MAOS_NA_CABECA: 4, RECLAMA: 4 };

/** O que cada Item muda na grade (ADR-0111). */
export function vestirTecnico(grade: readonly string[], gesto: GestoDoTecnico, itens: ItensEquipados | null | undefined): string[] {
  const g = grade.map((l) => [...l]);
  const tem = (e: keyof ItensEquipados) => {
    const item = ITEM_POR_CODIGO.get(itens?.[e] ?? '');
    return !!item && item.encaixe === e;
  };
  const olhos = OLHOS[gesto];
  const estilo = (e: keyof ItensEquipados) => (tem(e) ? ITEM_POR_CODIGO.get(itens?.[e] ?? '')?.estilo : undefined);
  const linha = (y: number, l: string) => [...l].forEach((c, x) => c !== '?' && g[y] && (g[y]![x] = c));
  if (estilo('BONE') === 'PALHA') {
    // Chapéu de palha (ADR-0154): copa com fita (x) e aba larga até as pontas.
    linha(0, '???KXXXXK???');
    linha(1, '??KXXXXXXK??');
    linha(2, 'KKXXxxxXXXKK');
    linha(3, '?KKKKKKKKKK?');
  } else if (estilo('BONE') === 'VISEIRA') {
    // Viseira: faixa branca na testa e a aba para a frente.
    linha(2, '??KrrrrrrKK?');
    linha(3, '??K?????rrK?');
  } else if (estilo('BONE') === 'GORRO_NATAL') {
    // Gorro de Natal (ADR-0150): no lugar do Boné, igual ao do Jogador de frente.
    comGorro(g.map((l) => l.join(''))).slice(0, 3).forEach((l, y) => (g[y] = [...l]));
  } else if (tem('BONE')) {
    // Copa do boné por cima do cabelo e aba na testa (a linha de cima do rosto).
    for (let y = 0; y < olhos - 1; y++) for (let x = 0; x < 12; x++) if (g[y]![x] === 'H') g[y]![x] = 'N';
    for (let x = 3; x <= 8; x++) if (g[olhos - 1]![x] === 'H' || g[olhos - 1]![x] === 'S') g[olhos - 1]![x] = 'n';
  }
  if (tem('OCULOS')) {
    const l = g[olhos]!;
    for (const x of [3, 4, 7, 8]) if (l[x] === 'S' || l[x] === 'K') l[x] = 'O';
    for (const x of [5, 6]) if (l[x] === 'S') l[x] = 'K';
  }
  if (estilo('ROUPA') === 'RETRO') {
    // Agasalho retrô (ADR-0154): mangas brancas.
    for (const y of [8, 9]) for (const x of [1, 2, 9, 10]) if (g[y]![x] === 'C') g[y]![x] = 'r';
  } else if (tem('ROUPA')) {
    // Terno: a gola da camisa branca e a gravata no lugar do zíper.
    for (let x = 5; x <= 6; x++) if (g[7]![x] === 'C') g[7]![x] = 't';
    for (let y = 8; y <= 10; y++) for (let x = 0; x < 12; x++) if (g[y]![x] === 'c') g[y]![x] = 'g';
  }
  if (tem('APITO')) {
    // Cordão no peito e o apito pendurado.
    if (g[7]![4] === 'C') g[7]![4] = 'a';
    if (g[7]![7] === 'C') g[7]![7] = 'a';
    if (g[8]![4] === 'C') g[8]![4] = 'a';
    if (g[9]![4] !== undefined && g[9]![4] !== '.') g[9]![4] = 'A';
  }
  if (tem('PRANCHETA') && (gesto === 'PARADO' || gesto === 'RECLAMA')) {
    // Na mão esquerda (a da direita da tela), encostada no corpo.
    const placa = ['KKKK', 'KqqK', 'KqqK', 'KQQK', 'KKKK'];
    placa.forEach((l, k) => [...l].forEach((c, i) => (g[8 + k]![gesto === 'RECLAMA' ? i : 8 + i] = c)));
  }
  const mao = estilo('MAO');
  if (mao && (gesto === 'PARADO' || gesto === 'RECLAMA')) {
    // Na mão (ADR-0154): do lado direito da tela; com prancheta, do outro lado.
    const x = tem('PRANCHETA') || gesto === 'RECLAMA' ? 0 : 11;
    if (mao === 'CAFE') { g[9]![x] = 'R'; g[10]![x] = 'w'; }
    if (mao === 'MEGAFONE') { g[8]![x] = 'r'; g[9]![x] = 'r'; g[10]![x] = 'r'; g[9]![x === 0 ? 1 : 10] = 'r'; }
  }
  return g.map((l) => l.join(''));
}

/** O gesto do Técnico agora, pelo destaque da Partida. */
export function gestoDoTecnico(e: Pick<EstadoQuadro, 'destaque'>, lado: Lado): GestoDoTecnico {
  const d = e.destaque;
  if (!d || d.progresso > 0.9) return 'PARADO';
  if (d.tipo === 'GOL') return d.lado === lado ? 'VIBRA' : 'MAOS_NA_CABECA';
  // Cartão contra o Time: quem leva o cartão é o protagonista da falta.
  if (d.tipo === 'FALTA' && d.cartao && d.protagonista.lado === lado) return 'RECLAMA';
  return 'PARADO';
}

const escurecer = (hex: string, f: number) => {
  const v = parseInt(hex.slice(1), 16);
  const c = (s: number) => Math.round(((v >> s) & 255) * f);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};

/** As cores do boneco: o agasalho do Time, ou o Terno; a pele e o cabelo do dono. */
export function coresDoTecnico(time: TimeId, nome: string, itens: ItensEquipados | null | undefined): Record<string, string> {
  const id = IDENTIDADE[time];
  const a = aparencia(nome);
  const terno = ITEM_POR_CODIGO.get(itens?.ROUPA ?? '')?.estilo === 'TERNO';
  return {
    K: '#15110E',
    H: a.cabelo,
    S: a.pele,
    C: terno ? '#2B2F3A' : id.primaria,
    c: id.secundaria,
    B: terno ? '#22252E' : escurecer(id.primaria, 0.55),
    N: id.primaria,
    n: escurecer(id.primaria, 0.6),
    O: '#101010',
    t: '#F2F2EE',
    g: id.secundaria,
    a: '#E9E2CF',
    A: '#C8CCD2',
    Q: '#A0703C',
    q: '#F2F2EE',
    ...COR_DO_GORRO,
    X: '#E2C46A',
    x: '#8B2A1F',
    w: '#C8CCD2',
  };
}

/** O boneco do Técnico como `Visual` (a Visão 3D veste o mesmo corpo dos Jogadores): agasalho de manga e calça compridas. */
export function visualDoTecnico(time: TimeId, t: TecnicoNoJogo): Visual {
  const [cor, retro, gorro] = [coresDoTecnico(time, t.nome, t.itens), ITEM_POR_CODIGO.get(t.itens?.ROUPA ?? '')?.estilo === 'RETRO', ITEM_POR_CODIGO.get(t.itens?.BONE ?? '')?.estilo === 'GORRO_NATAL'];
  const { pele, cabelo, penteado, boneco } = aparencia(t.nome);
  const oculos = ITEM_POR_CODIGO.get(t.itens?.OCULOS ?? '')?.encaixe === 'OCULOS';
  return {
    camisa: cor.C!, detalhe: cor.C!, calcao: cor.B!, meiao: cor.B!, pele, cabelo, modelo: 'LISA', calca: true,
    ...(penteado ? { penteado } : {}),
    ...(boneco ? { boneco } : {}),
    ...(gorro ? { chapeu: 'GORRO_NATAL' as const } : {}),
    ...(oculos ? { rosto: 'OCULOS' as const } : {}),
    itens: { ROUPA: cor.C!, CALCA: cor.B!, MANGA: retro ? '#F2F2EE' : cor.C!, CHUTEIRA: '#15110E' },
  };
}

/** O que o Técnico põe na beira do campo (T5): R e w as listras, t o cabo, b e f o cooler, k contorno. */
const COR_DA_BEIRA: Record<string, string> = { k: '#15110E', R: '#D8322A', w: '#F2F2EE', t: '#C9B48A', b: '#2F6FE0', f: '#1F4FA8', g: '#9FB4C4' };
export const DESENHO_DA_BEIRA: Record<BeiraDaLoja, readonly string[]> = {
  GUARDA_SOL: [
    '........kk........',
    '.....kkRwwRkk.....',
    '...kRRwwwwwwRRk...',
    '..kRRRwwRRwwRRRk..',
    '.kRRRwwRRRRwwRRRk.',
    'kRRRwwwRRRRwwwRRRk',
    'kwkkwwkkRRkkwwkkwk',
    '.k..kk..tt..kk..k.',
    '........tt........',
    '........tt........',
    '........tt........',
    '........tt........',
    '........tt........',
    '........tt........',
    '........tt........',
    '........tt........',
    '.......kttk.......',
  ],
  COOLER: [
    '...kkkkkk...',
    '..k......k..',
    '.kkkkkkkkkk.',
    'kwwwwwwwwwwk',
    'kkkkkkkkkkkk',
    '.kbbbbbbbbk.',
    '.kbbwwwwbbk.',
    '.kbbbbbbbfk.',
    '.kffffffffk.',
    '.kkkkkkkkkk.',
  ],
};
const estiloDaBeira = (itens: ItensEquipados | null | undefined): BeiraDaLoja | undefined => {
  const item = ITEM_POR_CODIGO.get(itens?.BEIRA ?? '');
  return item?.encaixe === 'BEIRA' ? (item.estilo as BeiraDaLoja) : undefined;
};
/** O desenho centralizado numa área (o ícone da Loja). */
export function desenharBeira(c: CanvasRenderingContext2D, qual: BeiraDaLoja, w: number, h: number): void {
  const d = DESENHO_DA_BEIRA[qual];
  const s = Math.max(1, Math.floor(Math.min(w / d[0]!.length, h / d.length)));
  const x0 = Math.floor((w - d[0]!.length * s) / 2);
  const y0 = Math.floor((h - d.length * s) / 2);
  d.forEach((l, y) => [...l].forEach((k, x) => {
    if (!COR_DA_BEIRA[k]) return;
    c.fillStyle = COR_DA_BEIRA[k]!;
    c.fillRect(x0 + x * s, y0 + y * s, s, s);
  }));
}

/** Largura da área técnica (a da Arquibancada) e o pedaço que ela ocupa da lateral. */
const LARGURA = CAMPO.x;
/** Logo abaixo da faixa do Time (que vai de meio - 22 a meio + 22), com folga. */
const TOPO = CAMPO.y + CAMPO.h / 2 + 28;
const ALTURA = 40;

/** Desenha a área técnica e, se o Time tiver, o Técnico. `tecnicos` ausente: Partida antes da T3. */
export function desenharTecnicos(
  pin: Pincel,
  e: EstadoQuadro,
  times: Record<Lado, TimeId>,
  tecnicos: Partial<Record<Lado, TecnicoNoJogo>> | undefined,
  escala: number,
): void {
  if (!tecnicos || !e.t2) return;
  for (const lado of ['mandante', 'visitante'] as const) {
    const x0 = lado === 'mandante' ? 0 : COLUNAS - LARGURA;
    const fora = lado === 'mandante' ? x0 : x0 + LARGURA - 5;
    // Chão de terra batida, o Banco de madeira encostado na mata e a cal do limite.
    pin.r(x0, TOPO, LARGURA, ALTURA, COR.terrao);
    for (let k = 0; k < ALTURA; k += 3) pin.r(x0 + ((k * 7) % LARGURA), TOPO + k, 1, 1, COR.terraoEscuro);
    pin.r(fora, TOPO + 4, 5, ALTURA - 8, COR.madeiraEscura);
    pin.r(lado === 'mandante' ? fora : fora + 1, TOPO + 4, 4, ALTURA - 9, COR.madeira);
    pin.r(fora, TOPO + 4, 5, 1, COR.madeiraLuz);
    pin.r(x0, TOPO, LARGURA, 1, COR.contorno);
    pin.r(x0, TOPO + ALTURA - 1, LARGURA, 1, COR.contorno);
    const t = tecnicos[lado];
    if (!t) continue;
    const gesto = gestoDoTecnico(e, lado);
    // Vibra pulando; reclama trocando de braço.
    const pulo = gesto === 'VIBRA' ? Math.round(Math.abs(Math.sin(e.t * 1.6)) * 3) : 0;
    const espelhar = gesto === 'RECLAMA' ? Math.floor(e.t * 0.9) % 2 === 1 : lado === 'visitante';
    const grade = vestirTecnico(GRADES_DO_TECNICO[gesto], gesto, t.itens);
    const cores = coresDoTecnico(times[lado], t.nome, t.itens);
    const s = escala;
    const cx = lado === 'mandante' ? x0 + LARGURA - 8 : x0 + 8;
    const pe = TOPO + ALTURA - 8;
    const xi = cx - (LARGURA_SPRITE / 2) * s;
    const yi = pe - ALTURA_SPRITE * s - pulo;
    // Guarda-sol fincado atrás do Banco e cooler ao lado dos pés (T5). Maiores que a área, saem para a mata.
    const beira = estiloDaBeira(t.itens);
    const naBeira = (bx: number, by: number) => DESENHO_DA_BEIRA[beira!].forEach((l, y) => [...l].forEach((k, x) => COR_DA_BEIRA[k] && pin.r(bx + x, by + y, 1, 1, COR_DA_BEIRA[k]!)));
    if (beira === 'GUARDA_SOL') naBeira(lado === 'mandante' ? x0 - 2 : x0 + LARGURA - 16, TOPO - 3);
    if (beira === 'COOLER') naBeira(lado === 'mandante' ? x0 + 1 : x0 + LARGURA - 13, TOPO + ALTURA - 11);
    pin.r(cx - 5, pe - 1, 10, 2, 'rgba(0,0,0,0.28)');
    // Como os Jogadores: 1 pixel do boneco = `escala` pixels lógicos, alinhado em px reais.
    const real = pin.px * s;
    const ox = Math.round(xi * pin.px);
    const oy = Math.round(yi * pin.px);
    grade.forEach((linha, y) => {
      for (let x = 0; x < linha.length; x++) {
        const cor = cores[linha[x]!];
        if (!cor) continue;
        const xx = espelhar ? LARGURA_SPRITE - 1 - x : x;
        pin.ctx.fillStyle = cor;
        const a0 = ox + Math.round(xx * real);
        const b0 = oy + Math.round(y * real);
        pin.ctx.fillRect(a0, b0, ox + Math.round((xx + 1) * real) - a0, oy + Math.round((y + 1) * real) - b0);
      }
    });
  }
}

/** O boneco do Técnico num canvas 12 × 16 (a Loja do site usa de prévia). */
export function spriteDoTecnico(gesto: GestoDoTecnico, time: TimeId, nome: string, itens: ItensEquipados | null | undefined): HTMLCanvasElement | OffscreenCanvas {
  const c: HTMLCanvasElement | OffscreenCanvas =
    typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(LARGURA_SPRITE, ALTURA_SPRITE) : Object.assign(document.createElement('canvas'), { width: LARGURA_SPRITE, height: ALTURA_SPRITE });
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const cores = coresDoTecnico(time, nome, itens);
  vestirTecnico(GRADES_DO_TECNICO[gesto], gesto, itens).forEach((linha, y) => {
    for (let x = 0; x < linha.length; x++) {
      const cor = cores[linha[x]!];
      if (!cor) continue;
      g.fillStyle = cor;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}
