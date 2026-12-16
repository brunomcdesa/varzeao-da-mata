/**
 * Comemorações da T5 (segunda fase da Loja, Rodada 4): surfe, selfie, nana neném e pescaria. Cada
 * quadro é a grade do boneco mais o que aparece em volta, nas cores de COR_DO_EFEITO.
 */
import type { QuadroDoBicho } from './comemoracoesT4.js';

type Ponto = readonly [number, number, string];
/** Desenho em texto a partir de (x, y): '.' é vazio. */
const pontos = (x: number, y: number, linhas: string[]): Ponto[] => linhas.flatMap((l, j) => [...l].flatMap((c, i) => (c === '.' ? [] : [[x + i, y + j, c] as const])));

const CABECA = ['....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHSSSSHK..', '..KSKSSKSK..', '..KSSSSSSK..', '...KSSSSK...'];
const PERNAS = ['...KMKKMK...', '...KMKKMK...', '...KKKKKK...'];
const QUADRIL = ['..KKBBBBKK..', '...KBBBBK...'];

/** Braços abertos para equilibrar, joelhos afastados. */
const EQUILIBRIO = (esq: boolean) => [
  ...CABECA,
  ...(esq ? ['S.KCCCCCCK..', 'KCCCCccCCCKK', '.KKCCccCCCCS', '..KCCCCCCKK.'] : ['..KCCCCCCK.S', 'KKCCCccCCCCK', 'SCCCCccCCKK.', '.KKCCCCCCK..']),
  ...QUADRIL,
  '..KMK..KMK..',
  '..KMK..KMK..',
  '..KKK..KKK..',
];
const PRANCHA = ['.kkkkkkkkkkkkkk.', 'kOOOOwwwwOOOOOOk', '.kkkkkkkkkkkkkk.'];
const ONDA_A = ['....................aa..', '..ww..............aaww..', '.aaaaww..wwww..wwaaaaaa.', 'AAAAAAAAAAAAAAAAAAAAAAAA'];
const ONDA_B = ['..aa....................', '..wwaa..............ww..', '.aaaaaaww..wwww..wwaaaa.', 'AAAAAAAAAAAAAAAAAAAAAAAA'];
const surfe = (esq: boolean): QuadroDoBicho => ({ grade: EQUILIBRIO(esq), atras: [], frente: [...pontos(-2, 15, PRANCHA), ...pontos(-6, 16, esq ? ONDA_A : ONDA_B)] });

/** Braço da direita da tela esticado para cima, com o celular. */
const SELFIE = [
  '....KKKK....',
  '...KHHHHK.SS',
  '..KHHHHHHKS.',
  '..KHSSSSHCK.',
  '..KSKSSKSCK.',
  '..KSSKKSSKK.',
  '...KSSSSKCK.',
  '..KCCCCCCCK.',
  '.KCCCccCCK..',
  '.KSCCccCCK..',
  '.KSKCCCCKK..',
  ...QUADRIL,
  ...PERNAS,
];
const CELULAR = ['kkkk', 'kaak', 'kaak', 'kaak', 'kkkk'];
const CLARAO = ['...w...', '.w.w.w.', '..www..', 'wwwwwww', '..www..', '.w.w.w.', '...w...'];

/** Braços dobrados na frente do peito, segurando a trouxinha. */
const NANA = [...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KCCCCCCCCK.', '..SSCCCCSS..', ...QUADRIL, ...PERNAS];
const NENE = ['..kkkkkk..', '.kssswwwk.', '.kskswwwwk', '..kkkkkkk.'];

/** Vara nas duas mãos, à frente do corpo. */
const PESCANDO = [...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '..KCCccCCSS.', '..KCCCCCSS..', ...QUADRIL, ...PERNAS];
const PUXANDO = [...CABECA, '..KCCCCCCKS.', '.KCCCccCCCS.', '..KCCccCCS..', '..KCCCCCCK..', ...QUADRIL, ...PERNAS];
const LEVANTA = ['.S..KKKK..S.', '.SKKHHHHKKS.', '.CKHHHHHHKC.', '.CKHSSSSHKC.', '.CKSKSSKSKC.', '.CKSSKKSSKC.', '.KKKSSSSKKK.', '..KCCCCCCK..', '..KCCccCCK..', '..KCCccCCK..', '..KCCCCCCK..', ...QUADRIL, ...PERNAS];
const linhaReta = (x0: number, y0: number, x1: number, y1: number, cor: string): Ponto[] => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  return Array.from({ length: n + 1 }, (_, k) => [Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n), cor] as const);
};
const AGUA = ['..aa..aa..', 'aAAaaAAaaA', 'AAAAAAAAAA'];
const PEIXE = ['..kkkkk...k.', '.kOOOOOk.kOk', 'kOwOOOOOkOOk', 'kOkOOOOOOOOk', 'kOOOOOOOkOOk', '.kOOOOOk.kOk', '..kkkkk...k.'];

/** "Que frio!": abraça o próprio corpo e treme. */
const FRIO = (dentes: boolean) => [...CABECA.slice(0, 5), dentes ? '..KSSwwSSK..' : '..KSSKKSSK..', CABECA[6]!, '..SCCCCCCS..', '.KSSCCCCSSK.', '.KCSSKKSSCK.', '.KCKSSSSKCK.', ...QUADRIL, ...PERNAS];
/** Flauta: as duas mãos para o lado da boca, tocando. */
const FLAUTA = [...CABECA.slice(0, 5), '..KSSKSSSSSS', '...KSSSSKCCK', '..KCCCCCCCK.', '.KCCCccCCK..', '..KCCccCCK..', '..KCCCCCCK..', ...QUADRIL, ...PERNAS];
const CANO = ['tttOttOttOt'];
const NOTA = ['..k.', '..kk', '..k.', 'kk..', 'kk..'];
/** Braços cruzados no peito, parado, encarando a torcida. */
const CRUZADOS = [...CABECA, '..KCCCCCCK..', '.KCKKKKKKCK.', '.KCSSSSSSSK.', '.KSSKKKKKKK.', '..KKBBBBKK..', '...KBBBBK...', ...PERNAS];
/** Sentado de pernas cruzadas (a cabeça e os ombros vestidos vêm de sprites.ts, quatro linhas mais baixos). */
export const PERNAS_DA_MEDITACAO = ['.KSCCccCCSK.', 'KSKBBBBBBKSK', 'KMMMMKKMMMMK'];
const VAZIA: readonly string[] = Array.from({ length: 16 }, () => '............');
const TREMOR = (x: number): Ponto[] => [...pontos(-3 + x, 3, ['a', '.', 'a', '.', 'a']), ...pontos(14 - x, 3, ['a', '.', 'a', '.', 'a'])];

export type ComemoracaoDaT5 = 'SURFE' | 'SELFIE' | 'NANA' | 'PESCARIA' | 'FRIO' | 'FLAUTA' | 'CRUZADOS' | 'MEDITACAO';
export const QUADROS_DA_T5: Readonly<Record<ComemoracaoDaT5, readonly QuadroDoBicho[]>> = {
  SURFE: [surfe(true), surfe(false)],
  SELFIE: [
    { grade: SELFIE, atras: [], frente: pontos(11, -4, CELULAR) },
    { grade: SELFIE, atras: [], frente: [...pontos(11, -4, CELULAR), ...pontos(10, -5, CLARAO)] },
  ],
  NANA: [
    { grade: NANA, atras: [], frente: pontos(0, 8, NENE) },
    { grade: NANA, atras: [], frente: [...pontos(2, 8, NENE), ...pontos(12, 1, ['..k.', '..kk', '..k.', 'kk..', 'kk..'])] },
  ],
  FRIO: [
    { grade: FRIO(true), atras: [], frente: TREMOR(0) },
    { grade: FRIO(false), atras: [], frente: TREMOR(1) },
  ],
  FLAUTA: [
    { grade: FLAUTA, atras: [], frente: [...pontos(6, 5, CANO), ...pontos(13, -2, NOTA)] },
    { grade: FLAUTA, atras: [], frente: [...pontos(6, 5, CANO), ...pontos(17, -4, NOTA), ...pontos(-5, 0, NOTA)] },
  ],
  CRUZADOS: [{ grade: CRUZADOS, atras: [], frente: [] }],
  MEDITACAO: [
    { grade: VAZIA, atras: [], frente: [] },
    { grade: VAZIA, atras: [], frente: [...pontos(-3, 6, ['l', '.', '.', 'l']), ...pontos(14, 6, ['l', '.', '.', 'l']), ...pontos(3, 1, ['l....l'])] },
  ],
  PESCARIA: [
    { grade: PESCANDO, atras: [], frente: [...linhaReta(9, 10, 17, 2, 't'), ...linhaReta(17, 3, 17, 13, 'm'), ...pontos(13, 13, AGUA)] },
    { grade: PUXANDO, atras: [], frente: [...linhaReta(9, 9, 13, -1, 't'), ...linhaReta(14, -2, 18, 2, 't'), ...linhaReta(18, 3, 18, 12, 'm'), ...pontos(13, 13, AGUA), ...pontos(15, 10, ['a.....a', '..a.a..'])] },
    { grade: LEVANTA, atras: [], frente: [...pontos(0, -7, PEIXE), ...pontos(-3, -3, ['a', '.', 'a']), ...pontos(13, -4, ['a', '.', '.', 'a'])] },
  ],
};
/** Área de cada comemoração (pixels do boneco), para caber inteira na Loja. */
export const CAIXA_DA_T5: Readonly<Record<ComemoracaoDaT5, { x: number; y: number; w: number; h: number }>> = {
  SURFE: { x: -6, y: 0, w: 24, h: 20 },
  SELFIE: { x: -2, y: -6, w: 20, h: 22 },
  NANA: { x: -2, y: 0, w: 18, h: 16 },
  FRIO: { x: -4, y: 0, w: 20, h: 16 },
  FLAUTA: { x: -5, y: -4, w: 26, h: 20 },
  CRUZADOS: { x: -2, y: 0, w: 16, h: 16 },
  MEDITACAO: { x: -4, y: 0, w: 20, h: 16 },
  PESCARIA: { x: -4, y: -7, w: 28, h: 23 },
};
