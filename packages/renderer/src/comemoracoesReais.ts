/**
 * Comemorações da T5 com base em gestos reais do futebol e um final viajado (ADR-0212): Pulo do
 * trovão, Robô, Boxe na bandeirinha e Peixinho. Mesmo formato de comemoracoesT5.ts: 6 quadros, a
 * grade do boneco e o efeito atrás e na frente. A cabeça fica no alto da grade para vestir cabelo,
 * barba e chapéu; `desce` e `inclina` a põem no lugar depois.
 */
import type { QuadroDaT5 } from './comemoracoesT5.js';

type Ponto = readonly [number, number, string];
const pontos = (x: number, y: number, linhas: readonly string[]): Ponto[] => linhas.flatMap((l, j) => [...l].flatMap((c, i) => (c === '.' ? [] : [[x + i, y + j, c] as const])));
const espelhar = (l: readonly string[]) => l.map((s) => [...s].reverse().join(''));
const espelharPontos = (p: readonly Ponto[]): Ponto[] => p.map(([x, y, c]) => [11 - x, y, c] as const);
const vazias = (n: number): string[] => Array.from({ length: n }, () => '............');

const CABECA = ['....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHSSSSHK..', '..KSKSSKSK..', '..KSSSSSSK..', '...KSSSSK...'];
const GRITO = [...CABECA.slice(0, 5), '..KSSKKSSK..', CABECA[6]!];
const NUCA = ['....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KHHHHHHK..', '..KHHHHHHK..', '..KSHHHHSK..', '...KSSSSK...'];
const CABECA_DE_LADO = ['....KKKKK...', '...KHHHHHK..', '..KHHHHHHHK.', '..KHHHSSSSK.', '..KHHSSSKSK.', '..KHHSSSSSSK', '...KKSSSKK..'];
const QUADRIL = ['..KKBBBBKK..', '...KBBBBK...'];
const PERNAS = ['...KMKKMK...', '...KMKKMK...', '...KKKKKK...'];

// ---------------------------------------------------------------- pulo do trovão

const AGACHA = [...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KSCCccCCSK.', '.KSKBBBBKSK.', '..KBBKKBBK..', '..KMMKKMMK..', '..KKKKKKKK..', ...vazias(2)];
const bracosNoAlto = (cabeca: readonly string[]) => {
  const g = [...cabeca];
  g[1] = 'SS.KHHHHK.SS';
  g[2] = 'KSKHHHHHHKSK';
  g[3] = `KCK${cabeca[3]!.slice(3, 9)}KCK`;
  g[4] = `KCK${cabeca[4]!.slice(3, 9)}KCK`;
  g[5] = `KCK${cabeca[5]!.slice(3, 9)}KCK`;
  g[6] = 'KCCKSSSSKCCK';
  return [...g, '.KCCCCCCCCK.', '..KCCccCCK..', '..KCCccCCK..', '..KCCCCCCK..', '..KBBBBBBK..', '..KBBKKBBK..', '..KMMKKMMK..', '..KMMKKMMK..', '..KKKKKKKK..'];
};
const ATERRISSA = [...GRITO, '..KCCCCCCK..', '.KCCCccCCCK.', 'KCCKCccCKCCK', 'SSK.KCCK.KSS', 'S..KBBBBK..S', '..KBBKKBBK..', '.KMMK..KMMK.', '.KMK....KMK.', 'KKKK....KKKK'];
const RAIO = ['......wY', '.....wYY', '....wYY.', '...wYY..', '..wYYYY.', '.wYYYY..', '...wYY..', '..wYY...', '.wYYYYY.', 'wYYYYY..', '...wYY..', '..wYY...', '..wY....', '.wY.....', '.wY.....', 'wY......', 'wY......', 'Y.......'];
const VENTO = ['z...........z', '.zz.......zz.', '...zzzzzzz...'];
/** A rachadura abre do pé para os lados. */
const RACHA = [
  ['.........kk.kk.........', '.......kk.kkk.kk.......', '.........k...k.........'],
  ['....k...kkk.kkk...k....', '.kkk.kkkknkkknkkkk.kkk.', '...kk..knnnnnnnk..kk...', '.kk......kkkkk......kk.'],
  ['kk..kk..kkkkkkk..kk..kk', '.kkkknkkknnnnnkkknkkkk.', '..kknnnnnnOYOnnnnnnkk..', 'kk..kkknnnnOnnnnkkk..kk', '......kkkkkkkkkkk......'],
];
const TERRA = [
  ['..t.........t..', 't...n.....n...t', '..zz.......zz..', '.zzzz.....zzzz.'],
  ['t......t......t', '...n.......n...', 'n....t...t....n', 'zz...........zz'],
];
const trovao: QuadroDaT5[] = [
  { grade: AGACHA, cabeca: 'FRENTE', desce: 2, atras: [], frente: [] },
  { grade: bracosNoAlto(CABECA), cabeca: 'FRENTE', atras: pontos(-1, 19, VENTO), frente: [], pulo: 6 },
  { grade: bracosNoAlto(NUCA), cabeca: 'COSTAS', atras: [...pontos(-1, 18, VENTO), ...pontos(-1, 21, VENTO)], frente: [], pulo: 9 },
  { grade: ATERRISSA, cabeca: 'FRENTE', atras: pontos(-5, 14, RACHA[0]!), frente: pontos(-2, 11, TERRA[0]!) },
  { grade: ATERRISSA, cabeca: 'FRENTE', atras: [...pontos(-5, 14, RACHA[1]!), ...pontos(-10, -3, RAIO)], frente: [...pontos(-2, 9, TERRA[1]!)] },
  { grade: ATERRISSA, cabeca: 'FRENTE', atras: [...pontos(-5, 14, RACHA[2]!), ...pontos(-10, -3, RAIO), ...espelharPontos(pontos(-10, -3, RAIO))], frente: [] },
];

// ---------------------------------------------------------------- robô

/** Um braço dobrado para cima e o outro para baixo, em ângulo reto; depois troca. */
const DURO = [...CABECA.slice(0, 2), CABECA[2]!, 'S.KHSSSSHK..', 'SKKSKSSKSK..', 'SKKSSSSSSK..', 'SK.KSSSSK.K.', 'KCCCCCCCCCCK', '.KKCCccCCKCK', '..KCCccCCKSK', '..KCCCCCCKSK', ...QUADRIL, ...PERNAS];
/** Debaixo da lata só fica a camisa do Time. */
const CAMISA_DE_LATA = [...vazias(7), '..KCCCCCCK..', '..KCCccCCK..', '..KCCccCCK..', '..KCCCCCCK..', ...vazias(5)];
const cabecaDeLata = (olhos: string, boca: string) => ['.....RR.....', '.....mm.....', '..kkkkkkkk..', '..kwzzzzmk..', '.kkzzzzzmkk.', olhos, '.kkzzzzzmkk.', boca, '..kkkkkkkk..'];
const PERNAS_DE_LATA = ['..kmmmmmmk..', '...kmkkmk...', '...kzkkzk...', '...kmkkmk...', '..kkkkkkkk..'];
const GARRA_NO_ALTO = ['k..k.', 'kkkk.', '.kzk.', '.kmk.', '.kzkk', '.kmmm', '.kkkk'];
const GARRA_EMBAIXO = ['kkkk.', 'mmmk.', 'kkzk.', '.kmk.', '.kzk.', 'kkkkk', 'k...k'];
const lata = (vira: boolean, olhos = '.mkzAzzAmkm.', boca = '..kzkzkzmk..'): Ponto[] => {
  const bracos = [...pontos(-3, 2, GARRA_NO_ALTO), ...pontos(10, 7, GARRA_EMBAIXO)];
  return [...pontos(0, -2, cabecaDeLata(olhos, boca)), ...pontos(0, 11, PERNAS_DE_LATA), ...(vira ? espelharPontos(bracos) : bracos)];
};
const BRILHO = ['..w..', '..w..', 'wwYww', '..w..', '..w..'];
const FAISCA = [['.Y.Y', 'Y.w.', '.wwY', 'Y.Y.'], ['Y..Y', '.wY.', 'Yw..', '..Y.']];
const FUMACA = [['..mm..', '.mzzm.', 'mzzzzm', '.mzzm.'], ['.mm...', 'mzzmm.', 'mzzzzm', '.mzzzm', '..mmm.']];
const MOLA = ['.kkk.', 'kz...', '.kkk.', '...zk', '.kkk.'];
const robo: QuadroDaT5[] = [
  { grade: DURO, cabeca: 'FRENTE', atras: [], frente: [] },
  { grade: espelhar(DURO), cabeca: 'FRENTE', atras: [], frente: [...pontos(-4, 1, BRILHO), ...pontos(12, 9, BRILHO)] },
  { grade: CAMISA_DE_LATA, cabeca: 'OUTRA', atras: [], frente: [...lata(false), ...pontos(12, -3, BRILHO)] },
  { grade: CAMISA_DE_LATA, cabeca: 'OUTRA', atras: [], frente: lata(true) },
  { grade: CAMISA_DE_LATA, cabeca: 'OUTRA', atras: [], frente: [...lata(false, '.mkzRzzRmkm.'), ...pontos(13, 3, FAISCA[0]!), ...pontos(-5, 10, FAISCA[1]!)] },
  // O curto: a cabeça salta numa mola, os olhos apagam e sai fumaça.
  {
    grade: CAMISA_DE_LATA, cabeca: 'OUTRA',
    atras: [...pontos(-4, -10, FUMACA[1]!), ...pontos(11, -12, FUMACA[0]!)],
    frente: [...pontos(0, 11, PERNAS_DE_LATA), ...pontos(-3, 7, espelhar(GARRA_EMBAIXO)), ...pontos(10, 7, GARRA_EMBAIXO), ...pontos(3, 2, MOLA), ...pontos(1, -7, cabecaDeLata('.mkkzkkzkkm.', '..kzRRRzmk..')), ...pontos(13, 2, FAISCA[1]!), ...pontos(-5, 3, FAISCA[0]!)],
  },
];

// ---------------------------------------------------------------- boxe na bandeirinha

const BASE_DE_BOXE = ['..KBBBBBBK..', '..KBBKKBBK..', '.KMMK..KMMK.', '.KMK...KMK..', '.KKKK..KKKK.'];
const GUARDA = [...CABECA_DE_LADO, '..KCCCCCCSS.', '..KCCCSSSSK.', '..KCCCSSKK..', '...KCCCCK...', ...BASE_DE_BOXE];
const SOCO = [...CABECA_DE_LADO, '..KCCCCCKKKK', '..KCCCCSSSSS', '..KCCSSSKKKK', '...KCCCCK...', ...BASE_DE_BOXE];
const LEVOU = [...CABECA_DE_LADO, '..KCCCCK.SS.', '..KCCCCCSSK.', '...KCCCCKK..', '...KCCCCK...', '...KBBBBBK..', ...BASE_DE_BOXE.slice(1)];
const SENTADO = [...CABECA.slice(0, 4), '..KSKSSKSK..', '..KSSKKSSK..', CABECA[6]!, '..KCCCCCCK..', '.KSCCccCCSK.', 'KSKBBBBBBKSK', 'KMMMKKKKMMMK', ...vazias(5)];
const LUVA = ['.kkk.', 'kRRRk', 'kRRRk', 'kwRRk', '.kkk.'];
/** O mastro entorta em curva a partir do chão; na ponta, o pano (e a luva, quando revida). */
const bandeirinha = (dobra: number, luva = false): Ponto[] => {
  const p: Ponto[] = pontos(17, 16, ['nnnnn']);
  let ponta = 19;
  let antes = 19;
  for (let y = 15; y >= -2; y--) {
    ponta = 19 + Math.round(dobra * ((16 - y) / 18) ** 2);
    for (let x = Math.min(antes, ponta); x <= Math.max(antes, ponta); x++) p.push([x, y, 'w'], [x + 1, y, 'm']);
    antes = ponta;
  }
  if (luva) return [...p, ...pontos(ponta - 4, -1, LUVA), ...pontos(ponta + 2, -3, ['YYYYY.', 'RRRRRR', 'YYYYY.', 'RRR...'])];
  return [...p, ...pontos(ponta + 2, -2, dobra > 4 ? ['YYYY..', 'RRRRR.', '.YYYYY', '..RRRR'] : ['YYYYYY', 'RRRRR.', 'YYYYYY', 'RRRRR.'])];
};
const PANCADA = ['..Y...Y..', '...Y.Y...', 'YY.www.YY', '..wwwww..', 'YY.www.YY', '...Y.Y...', '..Y...Y..'];
const ESTRELA = ['..Y..', '.YYY.', 'YYwYY', '.YYY.', '..Y..'];
const boxe: QuadroDaT5[] = [
  { grade: GUARDA, cabeca: 'LADO', atras: bandeirinha(0), frente: [...pontos(9, 5, LUVA), ...pontos(8, 8, LUVA)] },
  { grade: SOCO, cabeca: 'LADO', atras: bandeirinha(4), frente: [...pontos(8, 9, LUVA), ...pontos(12, 6, LUVA)] },
  { grade: GUARDA, cabeca: 'LADO', atras: bandeirinha(0), frente: [...pontos(9, 5, LUVA), ...pontos(8, 8, LUVA)] },
  { grade: SOCO, cabeca: 'LADO', atras: [...bandeirinha(8), ...pontos(17, 4, PANCADA)], frente: [...pontos(8, 9, LUVA), ...pontos(13, 6, LUVA)] },
  { grade: LEVOU, cabeca: 'LADO', inclina: 2, atras: [], frente: [...bandeirinha(-7, true), ...pontos(4, -7, PANCADA)] },
  { grade: SENTADO, cabeca: 'FRENTE', desce: 5, atras: [], frente: [...bandeirinha(0), ...pontos(3, -2, ESTRELA), ...pontos(-4, 2, ESTRELA), ...pontos(10, 2, ESTRELA)] },
];

// ---------------------------------------------------------------- peixinho

const CORRE = [...CABECA_DE_LADO, '..KCCCCCKKSS', '..KCCCSSSSSK', '..KCCCCCKKK.', '...KCCCCK...', '..KBBBBBBK..', '.KBBKKKBBK..', 'KMMK...KMMK.', 'KMK.....KMMK', 'KK.......KKK'];
const VOA = ['KKK.........', 'KMKKK.......', 'KKMMKK......', '.KKMMBK.....', '..KKBBBKK...', '...KBBCCCK..', '...KBCCCCCK.', '....KCCCHHHK', '....KCCHHHHK', '.....KCHHSSK', '.....KSHSKSK', '......KSKSSK', '......KSSKK.', '.......KSSK.', ...vazias(2)];
const SO_AS_PERNAS = [...vazias(3), '..KKK..KKK..', '..KMK..KMK..', '..KMMKKMMK..', '...KMKKMK...', '...KBBBBK...', '...KBBBBK...', '...KCCCCK...', ...vazias(6)];
const SAI = [...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KCCCccCCCK.', ...vazias(6)];
const COM_O_PEIXE = [CABECA[0]!, CABECA[1]!, 'SSKHHHHHHKSS', 'KSKHSSSSHKSK', 'KSKSKSSKSKSK', 'KCKSwwwwSKCK', 'KCCKSSSSKCCK', '.KCCCCCCCCK.', '..KCCccCCK..', '..KCCccCCK..', ...vazias(6)];
/** A poça no gramado: a borda de cima anda um pouco a cada quadro. */
const agua = (k: number, larga = true): Ponto[] => {
  const borda = k % 2 ? 'aawwaaaawwaaaawwaaaawwaaaa' : 'waaaawwaaaawwaaaawwaaaawwa';
  const corpo = 'A'.repeat(26);
  const luz = k % 2 ? 'AAAaaaAAAAAAAAAAAaaaAAAAAA' : 'AAAAAAaaaAAAAAAAAAAAaaaAAA';
  const l = [`..${borda.slice(2, 24)}..`, `a${corpo.slice(1, 25)}a`, luz, `.${corpo.slice(1, 25)}.`, `...${corpo.slice(3, 23)}...`];
  return pontos(-7, larga ? 13 : 14, l);
};
const JORRO = [
  ['w....a......a....w', '..a...w....w...a..', '.w.aa..a..a..aa.w.', '...waa......aaw...', '....waa....aaw....'],
  ['...w....w....w....', 'a....a....a.....a.', '..w...waaaaw...w..', '.a..aaaaaaaaaa..a.', '...waaaaaaaaaaw...'],
];
const PEIXE = [['k...kkkk..', 'Ok.kOOOOk.', 'OOkOOOOwkk', 'OOkOOOOOOk', 'Ok.kYYYYk.', 'k...kkkk..'], ['....kkkk..', 'kk.kOOOOk.', 'OOkOOOOwkk', '.OkOOOOOOk', 'OOkkYYYYk.', 'kk..kkkk..']];
const peixinho: QuadroDaT5[] = [
  { grade: CORRE, cabeca: 'LADO', atras: [], frente: [] },
  { grade: VOA, cabeca: 'OUTRA', atras: agua(0).map(([x, y, c]) => [x, y + 4, c] as const), frente: [], pulo: 4 },
  { grade: SO_AS_PERNAS, cabeca: 'OUTRA', atras: [], frente: [...agua(1), ...pontos(-3, 8, JORRO[0]!)] },
  { grade: vazias(16), cabeca: 'OUTRA', atras: [], frente: [...agua(0), ...pontos(-3, 8, JORRO[1]!), ...pontos(4, 5, ['.w..', 'waaw', '.ww.'])] },
  { grade: SAI, cabeca: 'FRENTE', desce: 4, atras: pontos(-3, 7, JORRO[1]!), frente: [...agua(1), ...pontos(1, -1, PEIXE[0]!)] },
  { grade: COM_O_PEIXE, cabeca: 'FRENTE', desce: 3, atras: [], frente: [...agua(0), ...pontos(1, -2, PEIXE[1]!), ...pontos(-5, 3, ['a..', '.w.', 'a..']), ...pontos(14, 2, ['.a', 'w.', '.a'])] },
];

export type ComemoracaoReal = 'TROVAO' | 'ROBO' | 'BOXE' | 'PEIXINHO';
export const QUADROS_REAIS: Readonly<Record<ComemoracaoReal, readonly QuadroDaT5[]>> = { TROVAO: trovao, ROBO: robo, BOXE: boxe, PEIXINHO: peixinho };
/** Área de cada comemoração (pixels do boneco), para caber inteira na Loja. */
export const CAIXA_DAS_REAIS: Readonly<Record<ComemoracaoReal, { x: number; y: number; w: number; h: number }>> = {
  TROVAO: { x: -10, y: -9, w: 32, h: 28 },
  ROBO: { x: -5, y: -12, w: 22, h: 28 },
  BOXE: { x: -4, y: -7, w: 39, h: 24 },
  PEIXINHO: { x: -7, y: -4, w: 26, h: 22 },
};
