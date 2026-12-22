/**
 * Comemorações da T5 (ADR-0194, Rodada 4): surfe, selfie, "Que frio!" e meditação. Cada uma tem
 * 6 quadros no cerca de 1 s da comemoração: a grade do boneco mais o que aparece atrás e na
 * frente, nas cores de COR_DO_EFEITO, e quanto o boneco sobe ou anda de lado.
 */
import { CAIXA_DAS_REAIS, QUADROS_REAIS, type ComemoracaoReal } from './comemoracoesReais.js';
import type { QuadroDoBicho } from './comemoracoesT4.js';

type Ponto = readonly [number, number, string];
export interface QuadroDaT5 extends QuadroDoBicho {
  /** Pixels do boneco que o conjunto sobe. */
  pulo?: number;
  /** De que lado a cabeça está, para vestir cabelo, barba e chapéu; OUTRA: não veste (ADR-0212). */
  cabeca?: 'FRENTE' | 'COSTAS' | 'LADO' | 'OUTRA';
  /** Linhas que o boneco desce na grade depois de vestido (agachado, sentado, dentro da água). */
  desce?: number;
  /** Pixels que a cabeça vai para trás depois de vestida (levou o soco). */
  inclina?: number;
}
/** Desenho em texto a partir de (x, y): '.' é vazio. */
const pontos = (x: number, y: number, linhas: readonly string[]): Ponto[] => linhas.flatMap((l, j) => [...l].flatMap((c, i) => (c === '.' ? [] : [[x + i, y + j, c] as const])));

const CABECA = ['....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHSSSSHK..', '..KSKSSKSK..', '..KSSSSSSK..', '...KSSSSK...'];
const PERNAS = ['...KMKKMK...', '...KMKKMK...', '...KKKKKK...'];
const QUADRIL = ['..KKBBBBKK..', '...KBBBBK...'];

// ---------------------------------------------------------------- surfe

/** De lado, agachado na base, com os braços abertos: um sobe enquanto o outro desce. */
const CABECA_DE_LADO = ['....KKKKK...', '...KHHHHHK..', '..KHHHHHHHK.', '..KHHHSSSSK.', '..KHHSSSKSK.', '..KHHSSSSSSK', '...KKSSSKK..'];
const BASE_DO_SURFE = ['..KBBBBBBK..', '.KBBKKKKBBK.', '.KMK....KMK.', '.KMMK...KMMK', '.KKKK...KKKK'];
const NA_PRANCHA = [
  [...CABECA_DE_LADO, 'SK.KCCCCK...', 'KCCCCCCCCKK.', '.KKCCCCCCCCS', '...KCCCCKKK.', ...BASE_DO_SURFE],
  [...CABECA_DE_LADO, '.KKKCCCCKKK.', 'SCCCCCCCCCCS', '.KKCCCCCCKK.', '...KCCCCK...', ...BASE_DO_SURFE],
  [...CABECA_DE_LADO, '...KCCCCK.KS', '.KKCCCCCCCCK', 'SCCCCCCCCKK.', '.KKKCCCCK...', ...BASE_DO_SURFE],
];
const PRANCHA = ['.................kk.', '.kkkkkkkkkkkkkkkkYk.', 'kYYRRRYYYYYYRRRYYYk.', '.kYYYYYYYYYYYYYYkk..', '..kkkkkkkkkkkkkk....'];
/** A onda que quebra atrás do boneco: a crista de espuma anda um pouco a cada quadro. */
const ONDA = [
  '........wwwww...........',
  '......wwaaaaaww.........',
  '....wwaaAAAAaaaw........',
  '...waaAAAAAAAAaaw.......',
  '..waaAAAAAAAAAAaww......',
  '.waaAAAAAAAAa.waaw......',
  '.waAAAAAAAAa....ww......',
  'waaAAAAAAAa......w......',
  'waAAAAAAAa..............',
  'waAAAAAAAa..............',
  'aaAAAAAAAa..............',
  'aAAAAAAAAAa.............',
  'aAAAAAAAAAAa............',
  'aAAAAAAAAAAAaa..........',
  'aAAAAAAAAAAAAAaaa.......',
  'aAAAAAAAAAAAAAAAAaaaa...',
  'aAAAAAAAAAAAAAAAAAAAAaa.',
  'aAAAAAAAAAAAAAAAAAAAAAAa',
  '.AAAAAAAAAAAAAAAAAAAAAA.',
];
const ESPUMA = [
  ['.ww...aaa...www...aa...ww...', 'aaaawwaaaawwaaaawwaaaawwaaa.', '.AAAAAAAAAAAAAAAAAAAAAAAAA..'],
  ['...ww...aa...www...aaa...ww.', '.aaawwaaaawwaaaawwaaaawwaaaa', '..AAAAAAAAAAAAAAAAAAAAAAAAA.'],
];
const RESPINGO = [['.w..w', 'w..w.'], ['w..w.', '..w.w']];
const surfe = (k: number, braco: number, pulo: number): QuadroDaT5 => ({
  grade: NA_PRANCHA[braco]!,
  atras: pontos(-13 + (k % 2), -1, ONDA),
  frente: [...pontos(-4, 13, PRANCHA), ...pontos(-11, 17, ESPUMA[k % 2]!), ...pontos(16, 13, RESPINGO[k % 2]!)],
  pulo,
});

// ---------------------------------------------------------------- selfie

/** Tira o celular, levanta, faz o V com a outra mão, o clarão e as curtidas subindo. */
const PEGA_CELULAR = [...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KSCCccCCCS.', '.KSKCCCCKKS.', ...QUADRIL, ...PERNAS];
const FAZ_POSE = [
  '....KKKK...S',
  '...KHHHHK.SS',
  '..KHHHHHHKCK',
  '..KHSSSSHKCK',
  'S.KSKSSKSKCK',
  'S.KSwwwwSKCK',
  'SSKKSSSSKCCK',
  'KCKCCCCCCCK.',
  'KCCCCccCCK..',
  '.KKCCccCCK..',
  '..KCCCCCCK..',
  ...QUADRIL,
  ...PERNAS,
];
const CELULAR = ['kkkkk', 'kaAAk', 'kAaAk', 'kAAak', 'kAAAk', 'kkmkk'];
const CELULAR_BAIXO = ['kkkk', 'kmkk', 'kAAk', 'kkkk'];
const CLARAO = ['......w......', '......w......', '..w...w...w..', '...w.www.w...', '....wwwww....', '...wwwwwww...', 'wwwwwwwwwwwww', '...wwwwwww...', '....wwwww....', '...w.www.w...', '..w...w...w..', '......w......', '......w......'];
const CURTIDA = ['.RR.RR.', 'RwRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'];
const CURTIDINHA = ['R.R', 'RRR', '.R.'];

// ---------------------------------------------------------------- que frio!

/** Mãos nos ombros trocados e os dentes batendo; o corpo treme de um lado para o outro. */
const ABRACADO = (boca: string) => [...CABECA.slice(0, 5), `..KSS${boca}SSK..`, CABECA[6]!, '..KCCCCCCK..', '.KSSKCCKSSK.', '.KSSSKKSSSK.', '.KCCSSSSCCK.', '..KKCSSCKK..', '...KBBBBK...', '...KKMMKK...', '...KMKKMK...', '...KKKKKK...'];
const FLOCO = ['.w.', 'www', '.w.'];
/** Neve caindo em volta: cada floco desce um pouco a cada quadro e volta para cima. */
const NEVE = (k: number): Ponto[] => ([[-6, 0], [-4, 8], [-8, 13], [15, 9], [17, -2], [14, 14]] as const).flatMap(([x, y], i) => pontos(x + ((k + i) % 2), -4 + ((y + 4 + k * 2) % 19), i % 3 ? ['w'] : FLOCO));
const BAFO = [['.z', 'zz'], ['.zz.', 'zzzz', '.zz.'], ['..zzz.', '.zzwzz', 'zzwwz.', '..zz..']];
const GELO = ['zzzzzzzzzzzzzzzzzz', '.zwwzzzwwwzzzwwzz.'];
const frio = (k: number): QuadroDaT5 => ({ grade: ABRACADO(k % 2 ? 'KK' : 'ww'), atras: pontos(-3, 15, GELO), frente: [...NEVE(k), ...pontos(11, 4 - (k % 3), BAFO[k % 3]!)] });

// ---------------------------------------------------------------- meditação

/** Sentado de pernas cruzadas (a cabeça e o tronco vestidos vêm de sprites.ts, três linhas mais baixos). */
export const PERNAS_DA_MEDITACAO = ['KSKBBBBBBKSK', 'KMMMBKKBMMMK', '.KKKMMMMKKK.'];
const VAZIA: readonly string[] = Array.from({ length: 16 }, () => '............');
/** Anel de luz atrás do boneco. */
const anel = (raio: number): Ponto[] => {
  const p: Ponto[] = [];
  for (let y = -raio; y <= raio; y++) for (let x = -raio; x <= raio; x++) if (Math.abs(Math.sqrt(x * x + y * y) - raio) < 0.5) p.push([5 + x, 8 + y, 'l']);
  return p;
};
/** Doze raios em volta do anel: os longos e os curtos trocam de lugar a cada quadro. */
const raios = (de: number, k: number): Ponto[] =>
  Array.from({ length: 12 }, (_, i) => i).flatMap((i) => Array.from({ length: (i + k) % 2 ? 3 : 1 }, (_, n) => [5 + Math.round(Math.cos((i * Math.PI) / 6) * (de + n)), 8 + Math.round(Math.sin((i * Math.PI) / 6) * (de + n)), 'Y'] as const));
const SOMBRA = ['.nnnnnnnn.'];
const medita = (k: number, sobe: number): QuadroDaT5 => ({
  grade: VAZIA,
  atras: [...(k > 0 ? anel(8 + Math.min(2, k - 1)) : []), ...(k > 1 ? raios(12, k) : []), ...pontos(1, 16 + sobe, SOMBRA)],
  frente: [],
  pulo: sobe,
});

export type ComemoracaoDaT5 = 'SURFE' | 'SELFIE' | 'FRIO' | 'MEDITACAO' | ComemoracaoReal;
export const QUADROS_DA_T5: Readonly<Record<ComemoracaoDaT5, readonly QuadroDaT5[]>> = {
  SURFE: [surfe(0, 1, 0), surfe(1, 0, 1), surfe(2, 1, 2), surfe(3, 2, 2), surfe(4, 1, 1), surfe(5, 0, 0)],
  SELFIE: [
    { grade: PEGA_CELULAR, atras: [], frente: pontos(9, 8, CELULAR_BAIXO) },
    { grade: FAZ_POSE, atras: [], frente: pontos(9, -5, CELULAR) },
    { grade: FAZ_POSE, atras: [], frente: [...pontos(9, -5, CELULAR), ...pontos(5, -8, CLARAO)] },
    { grade: FAZ_POSE, atras: [], frente: [...pontos(9, -5, CELULAR), ...pontos(-5, 2, CURTIDINHA)] },
    { grade: FAZ_POSE, atras: [], frente: [...pontos(9, -5, CELULAR), ...pontos(-7, -3, CURTIDA), ...pontos(16, 5, CURTIDINHA)] },
    { grade: FAZ_POSE, atras: [], frente: [...pontos(9, -5, CELULAR), ...pontos(-7, -6, CURTIDA), ...pontos(17, 1, CURTIDINHA), ...pontos(-6, 5, CURTIDINHA)] },
  ],
  FRIO: [0, 1, 2, 3, 4, 5].map(frio),
  MEDITACAO: [medita(0, 0), medita(1, 0), medita(2, 1), medita(3, 2), medita(4, 3), medita(5, 3)],
  ...QUADROS_REAIS,
};
/** Área de cada comemoração (pixels do boneco), para caber inteira na Loja. */
export const CAIXA_DA_T5: Readonly<Record<ComemoracaoDaT5, { x: number; y: number; w: number; h: number }>> = {
  SURFE: { x: -13, y: -3, w: 34, h: 24 },
  SELFIE: { x: -8, y: -8, w: 29, h: 24 },
  FRIO: { x: -8, y: -5, w: 27, h: 22 },
  MEDITACAO: { x: -10, y: -10, w: 31, h: 33 },
  ...CAIXA_DAS_REAIS,
};
