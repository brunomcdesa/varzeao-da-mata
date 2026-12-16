/** Comemoração "Abrir presente" (Natal, ADR-0177): 4 quadros, com a caixa e o que sai dela por cima do boneco. */
import { COR_DO_EFEITO, type QuadroDoBicho } from './comemoracoesT4.js';

type Ponto = readonly [number, number, string];
/** Desenho em texto a partir de (x, y): '.' é vazio, as letras são de COR_DO_EFEITO. */
const pontos = (x: number, y: number, linhas: string[]): Ponto[] => linhas.flatMap((l, j) => [...l].flatMap((c, i) => (c === '.' ? [] : [[x + i, y + j, c] as const])));

const CABECA = ['....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHSSSSHK..', '..KSKSSKSK..', '..KSSSSSSK..', '...KSSSSK...'];
const PERNAS = ['...KMKKMK...', '...KMKKMK...', '...KKKKKK...'];
const PARADO = [...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KSCCccCCSK.', '.KSKCCCCKSK.', '..KKBBBBKK..', '...KBBBBK...', ...PERNAS];
/** Mãos à frente, na tampa. */
const MAOS_NA_CAIXA = [...CABECA, '..KCCCCCCK..', '..CCCccCCC..', '..KSCccCSK..', '..KSCCCCSK..', '..KKBBBBKK..', '...KBBBBK...', ...PERNAS];
const COMEMORA = ['.S..KKKK..S.', '.SKKHHHHKKS.', '.CKHHHHHHKC.', '.CKHSSSSHKC.', '.CKSKSSKSKC.', '.CKSSKKSSKC.', '.KKKSSSSKKK.', '..KCCCCCCK..', '..KCCccCCK..', '..KCCccCCK..', '..KCCCCCCK..', '..KKBBBBKK..', '...KBBBBK...', ...PERNAS];

const LACO = ['..ww.ww...', '...www....'];
const TAMPA = ['kkkkkkkkkk', 'kRRRwwRRRk', 'kkkkkkkkkk'];
const CAIXA = ['kRRRwwRRRk', 'kRRRwwRRRk', 'kRRRwwRRRk', 'kkkkkkkkkk'];
const TACA = ['kYYYYYYk', 'YkYYlYkY', '.kYYlYk.', '..kYYk..', '...YY...', '..kYYk..'];

export const QUADROS_DO_PRESENTE: readonly QuadroDoBicho[] = [
  { grade: PARADO, atras: [], frente: [...pontos(1, 9, LACO), ...pontos(1, 11, TAMPA), ...pontos(1, 13, CAIXA)] },
  { grade: MAOS_NA_CAIXA, atras: [], frente: [...pontos(2, 8, LACO), ...pontos(2, 10, TAMPA), ...pontos(1, 13, CAIXA), ...pontos(-2, 10, ['w', '.', 'w']), ...pontos(13, 10, ['w', '.', 'w'])] },
  { grade: COMEMORA, atras: [], frente: [...pontos(11, 1, LACO), ...pontos(11, 3, TAMPA), ...pontos(2, 10, ['l.l..l.l', '.llllll.', 'llYYYYll']), ...pontos(1, 13, CAIXA)] },
  {
    grade: COMEMORA,
    atras: [],
    frente: [...pontos(2, -7, TACA), ...pontos(1, 13, CAIXA), ...pontos(-5, -6, ['Y....', '...R.', '.....', 'A...w', '.....', '..Y..', '.....', 'R...v']), ...pontos(13, -6, ['..R..', 'w....', '...Y.', '.....', '.v..A', '.....', '...w.', 'Y....'])],
  },
];

/** Área do quadro com a taça e o confete (pixels do boneco), para caber na Loja; a tampa voa para fora dela. */
export const CAIXA_DO_PRESENTE = { x: -6, y: -7, w: 24, h: 24 } as const;

/** Desenha a comemoração inteira (boneco, caixa e taça) numa área da Loja, centralizada. */
export function desenharPresente(c: CanvasRenderingContext2D, boneco: CanvasImageSource, efeito: QuadroDoBicho, w: number, h: number, b: { x: number; y: number; w: number; h: number } = CAIXA_DO_PRESENTE, pulo = 0): void {
  const s = Math.max(1, Math.floor(Math.min(w / b.w, h / b.h)));
  const x0 = Math.round((w - b.w * s) / 2) - b.x * s;
  const y0 = Math.round((h - b.h * s) / 2) - b.y * s;
  const pintar = (pontos: QuadroDoBicho['frente']) => {
    for (const [x, y, cor] of pontos) {
      c.fillStyle = COR_DO_EFEITO[cor] ?? '#ffffff';
      c.fillRect(x0 + x * s, y0 + y * s - pulo * s, s, s);
    }
  };
  pintar(efeito.atras);
  c.drawImage(boneco, x0, y0 - pulo * s, 12 * s, 16 * s);
  pintar(efeito.frente);
}
