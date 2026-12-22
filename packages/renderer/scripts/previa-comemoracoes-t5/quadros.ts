/**
 * Rascunho das comemorações novas da T5 com base em gestos reais: Pulo do trovão, Robô, Boxe na
 * bandeirinha e Peixinho. Só para a prévia: o jogo e a Loja não usam nada daqui até a aprovação.
 * Mesmo formato de comemoracoesT5.ts (6 quadros, grade 12 × 16 e o efeito atrás e na frente).
 */
import type { QuadroDaT5 } from '../../src/comemoracoesT5.js';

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

const AGACHA = [...vazias(2), ...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KSCCccCCSK.', '.KSKBBBBKSK.', '..KBBKKBBK..', '..KMMKKMMK..', '..KKKKKKKK..'];
const bracosNoAlto = (cabeca: readonly string[]) => {
  const g = [...cabeca];
  ['SS........SS', 'KSKKHHHHKKSK', 'KCKHHHHHHKCK'].forEach((l, i) => { g[i + 1] = i === 0 ? 'SS.KHHHHK.SS' : i === 1 ? 'KSKHHHHHHKSK' : `KCK${cabeca[3]!.slice(3, 9)}KCK`; });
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
  { grade: AGACHA, atras: [], frente: [] },
  { grade: bracosNoAlto(CABECA), atras: pontos(-1, 19, VENTO), frente: [], pulo: 6 },
  { grade: bracosNoAlto(NUCA), atras: [...pontos(-1, 18, VENTO), ...pontos(-1, 21, VENTO)], frente: [], pulo: 9 },
  { grade: ATERRISSA, atras: pontos(-5, 14, RACHA[0]!), frente: pontos(-2, 11, TERRA[0]!) },
  { grade: ATERRISSA, atras: [...pontos(-5, 14, RACHA[1]!), ...pontos(-10, -3, RAIO)], frente: [...pontos(-2, 9, TERRA[1]!)] },
  { grade: ATERRISSA, atras: [...pontos(-5, 14, RACHA[2]!), ...pontos(-10, -3, RAIO), ...espelharPontos(pontos(-10, -3, RAIO))], frente: [] },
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
  { grade: DURO, atras: [], frente: [] },
  { grade: espelhar(DURO), atras: [], frente: [...pontos(-4, 1, BRILHO), ...pontos(12, 9, BRILHO)] },
  { grade: CAMISA_DE_LATA, atras: [], frente: [...lata(false), ...pontos(12, -3, BRILHO)] },
  { grade: CAMISA_DE_LATA, atras: [], frente: lata(true) },
  { grade: CAMISA_DE_LATA, atras: [], frente: [...lata(false, '.mkzRzzRmkm.'), ...pontos(13, 3, FAISCA[0]!), ...pontos(-5, 10, FAISCA[1]!)] },
  // O curto: a cabeça salta numa mola, os olhos apagam e sai fumaça.
  {
    grade: CAMISA_DE_LATA,
    atras: [...pontos(-4, -10, FUMACA[1]!), ...pontos(11, -12, FUMACA[0]!)],
    frente: [...pontos(0, 11, PERNAS_DE_LATA), ...pontos(-3, 7, espelhar(GARRA_EMBAIXO)), ...pontos(10, 7, GARRA_EMBAIXO), ...pontos(3, 2, MOLA), ...pontos(1, -7, cabecaDeLata('.mkkzkkzkkm.', '..kzRRRzmk..')), ...pontos(13, 2, FAISCA[1]!), ...pontos(-5, 3, FAISCA[0]!)],
  },
];

// ---------------------------------------------------------------- boxe na bandeirinha

const BASE_DE_BOXE = ['..KBBBBBBK..', '..KBBKKBBK..', '.KMMK..KMMK.', '.KMK...KMK..', '.KKKK..KKKK.'];
const GUARDA = [...CABECA_DE_LADO, '..KCCCCCCSS.', '..KCCCSSSSK.', '..KCCCSSKK..', '...KCCCCK...', ...BASE_DE_BOXE];
const SOCO = [...CABECA_DE_LADO, '..KCCCCCKKKK', '..KCCCCSSSSS', '..KCCSSSKKKK', '...KCCCCK...', ...BASE_DE_BOXE];
const LEVOU = [...vazias(1), '..KKKK......', '.KHHHHKK....', 'KHHHSSSSK...', 'KHHSSKSKK...', 'KHHSSSSSK...', '.KKSSKKK....', '..KCCCCK.SS.', '..KCCCCCSSK.', '...KCCCCKK..', '...KCCCCK...', ...BASE_DE_BOXE];
const SENTADO = [...vazias(5), ...CABECA.slice(0, 4), '..KSKSSKSK..', '..KSSKKSSK..', CABECA[6]!, '..KCCCCCCK..', '.KSCCccCCSK.', 'KSKBBBBBBKSK', 'KMMMKKKKMMMK'];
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
  { grade: GUARDA, atras: bandeirinha(0), frente: [...pontos(9, 5, LUVA), ...pontos(8, 8, LUVA)] },
  { grade: SOCO, atras: bandeirinha(4), frente: [...pontos(8, 9, LUVA), ...pontos(12, 6, LUVA)] },
  { grade: GUARDA, atras: bandeirinha(0), frente: [...pontos(9, 5, LUVA), ...pontos(8, 8, LUVA)] },
  { grade: SOCO, atras: [...bandeirinha(8), ...pontos(17, 4, PANCADA)], frente: [...pontos(8, 9, LUVA), ...pontos(13, 6, LUVA)] },
  { grade: LEVOU, atras: [], frente: [...bandeirinha(-7, true), ...pontos(4, -7, PANCADA)] },
  { grade: SENTADO, atras: [], frente: [...bandeirinha(0), ...pontos(3, -2, ESTRELA), ...pontos(-4, 2, ESTRELA), ...pontos(10, 2, ESTRELA)] },
];

// ---------------------------------------------------------------- peixinho

const CORRE = [...CABECA_DE_LADO, '..KCCCCCKKSS', '..KCCCSSSSSK', '..KCCCCCKKK.', '...KCCCCK...', '..KBBBBBBK..', '.KBBKKKBBK..', 'KMMK...KMMK.', 'KMK.....KMMK', 'KK.......KKK'];
const VOA = ['KKK.........', 'KMKKK.......', 'KKMMKK......', '.KKMMBK.....', '..KKBBBKK...', '...KBBCCCK..', '...KBCCCCCK.', '....KCCCHHHK', '....KCCHHHHK', '.....KCHHSSK', '.....KSHSKSK', '......KSKSSK', '......KSSKK.', '.......KSSK.', ...vazias(2)];
const SO_AS_PERNAS = [...vazias(3), '..KKK..KKK..', '..KMK..KMK..', '..KMMKKMMK..', '...KMKKMK...', '...KBBBBK...', '...KBBBBK...', '...KCCCCK...', ...vazias(6)];
const SAI = [...vazias(4), ...CABECA, '..KCCCCCCK..', '.KCCCccCCCK.', '.KCCCccCCCK.', ...vazias(2)];
const COM_O_PEIXE = [...vazias(3), CABECA[0]!, CABECA[1]!, 'SS.HHHHHH.SS', 'KSKHSSSSHKSK', 'KSKSKSSKSKSK', 'KCKSwwwwSKCK', 'KCCKSSSSKCCK', '.KCCCCCCCCK.', '..KCCccCCK..', '..KCCccCCK..', ...vazias(3)].map((l) => l.replace('SS.HHHHHH.SS', 'SSKHHHHHHKSS'));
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
  { grade: CORRE, atras: [], frente: [] },
  { grade: VOA, atras: agua(0).map(([x, y, c]) => [x, y + 4, c] as const), frente: [], pulo: 4 },
  { grade: SO_AS_PERNAS, atras: [], frente: [...agua(1), ...pontos(-3, 8, JORRO[0]!)] },
  { grade: vazias(16), atras: [], frente: [...agua(0), ...pontos(-3, 8, JORRO[1]!), ...pontos(4, 5, ['.w..', 'waaw', '.ww.'])] },
  { grade: SAI, atras: pontos(-3, 7, JORRO[1]!), frente: [...agua(1), ...pontos(1, -1, PEIXE[0]!)] },
  { grade: COM_O_PEIXE, atras: [], frente: [...agua(0), ...pontos(1, -2, PEIXE[1]!), ...pontos(-5, 3, ['a..', '.w.', 'a..']), ...pontos(14, 2, ['.a', 'w.', '.a'])] },
];

export const NOVAS = [
  { nome: 'Pulo do trovão', preco: 'Épica · 200 Moedas', quadros: trovao, caixa: { x: -10, y: -9, w: 32, h: 28 } },
  { nome: 'Robô', preco: 'Épica · 200 Moedas', quadros: robo, caixa: { x: -5, y: -12, w: 23, h: 28 } },
  { nome: 'Boxe na bandeirinha', preco: 'Rara · 100 Moedas', quadros: boxe, caixa: { x: -4, y: -7, w: 39, h: 24 } },
  { nome: 'Peixinho', preco: 'Rara · 100 Moedas', quadros: peixinho, caixa: { x: -7, y: -4, w: 26, h: 23 } },
] as const;
for (const n of NOVAS) n.quadros.forEach((q, i) => { if (q.grade.length !== 16 || q.grade.some((l) => l.length !== 12)) throw new Error(`${n.nome} ${i}: grade fora de 12 × 16: ${q.grade.length} ${q.grade.filter((l) => l.length !== 12).join('|')}`); });
