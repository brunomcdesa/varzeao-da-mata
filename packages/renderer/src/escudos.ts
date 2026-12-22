/**
 * Escudos dos Times em pixel art: um brasão nas cores do Time com o bicho dentro.
 * O brasão tem 20×24 pixels; o bicho, 14×14, desenhado a partir de grades de texto.
 *
 * Legenda dos bichos: . vazio · K contorno · W branco · e mais as cores de cada um (PALETAS).
 */
import { IDENTIDADE, MAXIMO_DE_ESTRELAS, type Estrelas, type TimeId } from '@liga/shared';

const BICHOS: Record<TimeId, string[]> = {
  // Capivara de frente: cabeçona quadrada, orelhinhas, focinho largo.
  CAP: [
    '..KK......KK..',
    '.KbbK....KbbK.',
    '.KbbKKKKKKbbK.',
    '..KbbbbbbbbK..',
    '.KbbbbbbbbbbK.',
    '.KbKKbbbbKKbK.',
    '.KbbbbbbbbbbK.',
    '.KbbbbbbbbbbK.',
    '.KbbccccccbbK.',
    '.KbcccccccccK.',
    '.KbccKccKcccK.',
    '.KbcccccccccK.',
    '..KccccccccK..',
    '...KKKKKKKK...',
  ],
  // Onça de frente: amarela com pintas, focinho branco.
  ONC: [
    '.KKK......KKK.',
    'KyyyK....KyyyK',
    'KyKyKKKKKKyKyK',
    '.KyyyyKyyyyyK.',
    'KyyKyyyyyyKyyK',
    'KyyyyyyyyyyyyK',
    'KyKWKyyyyKWKyK',
    'KyyyyyyyyyyKyK',
    'KyyyWWWWWWyyyK',
    '.KyWWKKKKWWyK.',
    '.KyWWWKKWWWyK.',
    '..KWWKWWKWWK..',
    '...KWWWWWWK...',
    '....KKKKKK....',
  ],
  // Tatu de frente: orelhas compridas, carapaça com faixas, focinho fino.
  TAT: [
    '..KK......KK..',
    '.KgK......KgK.',
    '.KgK......KgK.',
    '.KgKKKKKKKKgK.',
    'KcgcgcgcgcgcgK',
    'KcgcgcgcgcgcgK',
    '.KgggggggggggK',
    '.KgKKggggKKgK.',
    '.KgggggggggggK',
    '..KgggggggggK.',
    '...KgggggggK..',
    '....KgggggK...',
    '.....KgggK....',
    '......KKK.....',
  ],
  // Tamanduá: cabeça de lado com o focinho comprido descendo, faixa clara no pescoço.
  TAM: [
    '..............',
    '.......KK.....',
    '......KmmK....',
    '.....KmmmmKK..',
    '....KmmmKmmmK.',
    '...KmmmmmmmmmK',
    '..KmmmmmmmWWWK',
    '.KmmmmKKKWKKK.',
    'KmmmmK..KWK...',
    'KmmmK...KdK...',
    'KmmK....KdK...',
    'KdK.....KKK...',
    '.K............',
    '..............',
  ],
  // Preguiça de frente: cara clara, máscara escura nos olhos, sorriso.
  PRE: [
    '....KKKKKK....',
    '..KKppppppKK..',
    '.KppppppppppK.',
    'KppWWWWWWWWppK',
    'KpWWWWWWWWWWpK',
    'KpWddWWWWddWpK',
    'KdddKdWWdKdddK',
    'KpdddWWWWdddpK',
    'KpWWWWKKWWWWpK',
    'KppWWWWWWWWppK',
    '.KppWKWWKWppK.',
    '.KpppWKKWpppK.',
    '..KKppppppKK..',
    '....KKKKKK....',
  ],
  // Sagui de frente: tufos brancos nas orelhas, cara pequena.
  SAG: [
    'WW..........WW',
    'WWW........WWW',
    'WWWWKKKKKKWWWW',
    '.WWKssssssKWW.',
    '..KssWWWWssK..',
    '.KssWWWWWWssK.',
    '.KsWKWWWWKWsK.',
    '.KsWWWWWWWWsK.',
    '.KssWWKKWWssK.',
    '..KssWWWWssK..',
    '...KssKKssK...',
    '...KssssssK...',
    '....KKKKKK....',
    '..............',
  ],
  // Tucano de lado: corpo preto, papo branco, bicão laranja.
  TUC: [
    '..............',
    '..KKKK........',
    '.KkkkkK.......',
    'KkkkkkkKKKKKK.',
    'KkWKkkkoooooaK',
    'KkkkkWoooooooK',
    'KkkWWWKoooooK.',
    'KkWWWWWKKKKK..',
    'KkWWWWWK......',
    'KkkWWWkK......',
    'KkkkkkkK......',
    '.KkkkkkK......',
    '..KkkkK.......',
    '...KKK........',
  ],
  // Arara-azul de lado: anel amarelo no olho e bicão escuro curvado para baixo.
  ARA: [
    '..............',
    '....KKKKK.....',
    '..KKzzzzzK....',
    '.KzzzzzzzzK...',
    'KzzzzzzyyyK...',
    'KzzzzzyKKyKK..',
    'KzzzzzyKKyKjK.',
    'KzzzzzzyyKjjjK',
    'KzzzzzzzyKjjjK',
    'KzzzzzzzzKKjjK',
    '.KzzzzzzzzyKjK',
    '.KzzzzzzzzKKK.',
    '..KzzzzzzK....',
    '...KKKKKK.....',
  ],
  // Jacaré de lado: olho no alto da cabeça, focinho comprido e dentes à mostra.
  JAC: [
    '..............',
    '..............',
    '..KKK.........',
    '.KvWKK........',
    'KvvvvvKKKKKKK.',
    'KvvvvvvvvvvvvK',
    'KvvvvvvvvvvvKK',
    'KhWhWhWhWhWhK.',
    'KhhhhhhhhhhhK.',
    '.KhhhhhhhhhK..',
    '..KKKKKKKKK...',
    '..............',
    '..............',
    '..............',
  ],
  // Sucuri enrolada: cabeça de cima, com manchas, e o corpo dando a volta.
  SUC: [
    '....KKKKKK....',
    '...KnnnnnnK...',
    '..KnKnnnnKnK..',
    '..KnnqnnqnnK..',
    '...KnnnnnnK...',
    '....KnnnnK....',
    '.....KiiK.....',
    '..KKKKnnKKKK..',
    '.KnqnnnnnqnnK.',
    'KnnnnKKKKnnnnK',
    'KnqnK....KnqnK',
    'KnnnnKKKKnnnnK',
    '.KnnqnnnnqnnK.',
    '..KKKKKKKKKK..',
  ],
  // Lobo-guará de frente: orelhonas, focinho branco e a crina preta embaixo.
  LOB: [
    'KK..........KK',
    'KlK........KlK',
    'KllK......KllK',
    'KlWlKKKKKKlWlK',
    '.KllllllllllK.',
    '.KlKKllllKKlK.',
    '.KllllllllllK.',
    '..KllWWWWllK..',
    '..KlWWWWWWlK..',
    '...KWWKKWWK...',
    '...KWWKKWWK...',
    '....KWWWWK....',
    '.....KkkK.....',
    '......KK......',
  ],
  // Leão de frente: juba em volta da cara, focinho e boca (ADR-0065).
  LEA: [
    '...KKKKKKKK...',
    '..KLLLLLLLLK..',
    '.KLLLKKKKLLLK.',
    'KLLLKQQQQKLLLK',
    'KLLKQQQQQQKLLK',
    'KLLKQKQQKQKLLK',
    'KLLKQQQQQQKLLK',
    'KLLKQQKKQQKLLK',
    'KLLKQQWWQQKLLK',
    '.KLLKQKKQKLLK.',
    '.KLLLKQQKLLLK.',
    '..KLLLKKLLLK..',
    '...KKLLLLKK...',
    '.....KKKK.....',
  ],
  // Boto-cor-de-rosa de lado: testa redonda e bico comprido para a esquerda.
  BOT: [
    '..............',
    '..............',
    '.....KKKK.....',
    '...KKrrrrK....',
    '..KrrrrrrrK...',
    '.KrrKrrrrrrK..',
    'KrrrrrrrrrrrK.',
    'KKKKKrrrrrrrrK',
    '....KWWrrrrrrK',
    '.....KWWWrrrK.',
    '......KKWWrK..',
    '........KKrK..',
    '.........KK...',
    '..............',
  ],
  // Tartaruga vista de cima: casco com placas, cabeça e quatro patas (ADR-0065).
  TAR: [
    '.....KKKK.....',
    '.....KhhK.....',
    '..KK.KhhK.KK..',
    '..KhKKKKKKhK..',
    '...KKTVVTKK...',
    '...KTVTTVTK...',
    '..KTVTTTTVTK..',
    '..KTTVTTVTTK..',
    '..KTVTTTTVTK..',
    '...KTVTTVTK...',
    '...KKTVVTKK...',
    '..KhKKKKKKhK..',
    '..KK..KK..KK..',
    '......KK......',
  ],
  // Coruja de frente: tufos nas orelhas, olhões amarelos e bico pequeno.
  COR: [
    'KK..........KK',
    'KxK........KxK',
    'KxxKKKKKKKKxxK',
    'KxxxxxxxxxxxxK',
    'KxWWWxxxxWWWxK',
    'KWfffWxxWfffWK',
    'KWfKfWxxWfKfWK',
    'KWfffWaaWfffWK',
    'KxWWWxaaxWWWxK',
    'KxxxxxxxxxxxxK',
    '.KxWxWxWxWxxK.',
    '..KxxxxxxxxK..',
    '...KKKKKKKK...',
    '..............',
  ],
  // Besouro visto de cima: antenas, carapaça brilhante dividida ao meio e patas (ADR-0065).
  BES: [
    '..K........K..',
    '...K......K...',
    '....KKKKKK....',
    '...KwwwwwwK...',
    '..KKKKKKKKKK..',
    'K.KwzwKKwzwK.K',
    '.KKwzwKKwzwKK.',
    '..KwwwKKwwwK..',
    'K.KwwwKKwwwK.K',
    '.KKwwwKKwwwKK.',
    '..KwwwKKwwwK..',
    '...KwwKKwwK...',
    '..K.KKKKKK.K..',
    '..............',
  ],
  // Quati de frente: máscara clara nos olhos, focinho comprido para baixo.
  QUA: [
    '..KK......KK..',
    '.KAAK....KAAK.',
    '.KAAAKKKKAAAK.',
    '.KAAAAAAAAAAK.',
    '.KACCAAAACCAK.',
    '.KCKBCAACBKCK.',
    '.KACCAAAACCAK.',
    '..KAAAAAAAAK..',
    '...KACCCCAK...',
    '....KCCCCK....',
    '....KCCCCK....',
    '.....KCCK.....',
    '.....KKKK.....',
    '..............',
  ],
  // Gambá de frente: cara branca, orelhas escuras e focinho rosado.
  GAM: [
    '.KK........KK.',
    'KDDK......KDDK',
    'KDDDKKKKKKDDDK',
    '.KDWWWDDWWWDK.',
    '.KWWWWDDWWWWK.',
    '.KWKWWDDWWKWK.',
    '.KWWWWWWWWWWK.',
    '..KWWWWWWWWK..',
    '...KWWWWWWK...',
    '....KWWWWK....',
    '.....KWWK.....',
    '.....KEEK.....',
    '......KK......',
    '..............',
  ],
  // Jabuti de lado: casco de placas e cabeça laranja à direita.
  JAB: [
    '..............',
    '..............',
    '....KKKKK.....',
    '..KKGGFGGKK...',
    '.KGGFGGGFGGK..',
    '.KFFGGFGGFFKKK',
    'KGGFGGFGGFGHWK',
    'KFFFFFFFFFFHHK',
    '.KHHKKKKKKHHK.',
    '.KHK......KHK.',
    '.KK.......KK..',
    '..............',
    '..............',
    '..............',
  ],
  // Teiú visto de cima: listras claras, patas abertas e o rabo enrolando.
  TEI: [
    '.....KKKK.....',
    '....KJJJJK....',
    '....KWJJWK....',
    '....KJJJJK....',
    '.K...KIIK...K.',
    '.KJKKJJJJKKJK.',
    '..KJJIIIIJJK..',
    '....KJJJJK....',
    '..KJKIIIIKJK..',
    '.KJK.KJJK.KJK.',
    '.KK..KIIK..KK.',
    '......KJK.....',
    '.......KIK....',
    '........KK....',
  ],
  // Ariranha de frente: cara marrom e o papo claro.
  ARI: [
    '..............',
    '..KK......KK..',
    '.KMMKKKKKKMMK.',
    '.KMMMMMMMMMMK.',
    'KMMMMMMMMMMMMK',
    'KMMKMMMMMMKMMK',
    'KMMMMMMMMMMMMK',
    'KMMMMKKKKMMMMK',
    '.KMMMMKKMMMMK.',
    '.KNNMMMMMMNNK.',
    '..KNNNNNNNNK..',
    '...KNNNNNNK...',
    '....KKKKKK....',
    '..............',
  ],
  // Anta de lado: orelha de ponta branca e a tromba curta.
  ANT: [
    '..............',
    '........KK....',
    '.......KWOK...',
    '...KKKKOOOKKK.',
    '..KOOOOOOOOOOK',
    '.KOOKOOOOOOOOK',
    'KOOOOOOOOOOOOK',
    'KOOKKOOOOOOOK.',
    '.KK..KOOOOOK..',
    '......KKKKK...',
    '..............',
    '..............',
    '..............',
    '..............',
  ],
  // Seriema de lado: topete, bico e pernas vermelhas.
  SER: [
    '...K.K........',
    '..KXKXK.......',
    '...KXK........',
    '..KRRRRK......',
    '.KRKRRRRKUUK..',
    '.KRRRRRRKKKK..',
    '..KRRRRK......',
    '...KRRRK......',
    '...KRRRRKKKK..',
    '..KRRXRXRRRRK.',
    '..KRRRRRRRRK..',
    '...KKUKKKUK...',
    '....KUK.KUK...',
    '....KK..KK....',
  ],
  // Gato preto de frente: orelhas pontudas, olhos verdes e bigodes (Expansão, ADR-0093).
  GAT: ['.KK........KK.','.K1K......K1K.','.K11K....K11K.','.K111KKKK111K.','.K1111111111K.','K111111111111K','K112K2112K211K','K111111111111K','KK1111EE1111KK','K11111KK11111K','.K1111111111K.','..K11111111K..','...KKKKKKKK...','..............'],
  // Rato de frente: orelhonas redondas rosadas e focinho pontudo.
  RAT: ['.KKK......KKK.','K3EEK....KEE3K','K3EE3KKKK3EE3K','.K3333333333K.','..K33333333K..','..K3K3333K3K..','..K33333333K..','KK.K333333K.KK','...K333333K...','..K.K3333K.K..','.....K33K.....','.....KEEK.....','......KK......','..............'],
  // Escorpião visto de cima: pinças abertas, gomos na cor do Time e o ferrão vermelho no rabo.
  ESC: [
    '.K..........K.',
    'K..K......K..K',
    'KK.K......K.KK',
    'KKKK..KK..KKKK',
    '.KK..KKKK..KK.',
    '..KK.K44K.KK..',
    '...KKKKKKKK...',
    '.KK.KKKKKK.KK.',
    'K..KK4444KK..K',
    '..K.KKKKKK.K..',
    '.K...4444...K.',
    '......KK..7...',
    '......KKK.77K.',
    '.......KKKKK..',
  ],
  // Aranha vista de cima: oito pernas e a marca vermelha nas costas.
  ARN: ['..............','K...K....K...K','.K...K..K...K.','..K..K66K..K..','KK.KK6666KK.KK','..KK667766KK..','...K677776K...','KKKK667766KKKK','...K666666K...','..KK666666KK..','KK.K666666K.KK','..K.K6666K.K..','.K...KKKK...K.','K............K'],
  // Bugio de frente: cara escura no meio da juba ruiva.
  BUG: [
    '...KKKKKKKK...',
    '..KYYYYYYYYK..',
    '.KYYYYYYYYYYK.',
    'KYYKZZZZZZKYYK',
    'KYKZZZZZZZZKYK',
    'KYKZWZZZZWZKYK',
    'KYKZZZZZZZZKYK',
    'KYKZZZKKZZZKYK',
    'KYYKZZZZZZKYYK',
    '.KYYKZZZZKYYK.',
    '.KYYYYYYYYYYK.',
    '..KYYYYYYYYK..',
    '...KYYYYYYK...',
    '....KKKKKK....',
  ],
};

const PALETAS: Record<string, string> = {
  K: '#15110E',
  W: '#F7F1E3',
  b: '#9A6A3E', // capivara
  c: '#7A5130',
  y: '#F2B705', // onça
  g: '#8C949C', // tatu
  m: '#6E5A48', // tamanduá
  p: '#B9A07A', // preguiça
  d: '#4A3726',
  s: '#6B5A4A', // sagui
  k: '#1A1A1A', // tucano
  o: '#F28C1C',
  a: '#F2C94C',
  z: '#2D63E0', // arara
  j: '#3A3A3A',
  v: '#3F7A3A', // jacaré
  h: '#CFC47A',
  n: '#6B7A2E', // sucuri
  q: '#2E3A16',
  i: '#C8343A', // língua da sucuri
  l: '#D9762B', // lobo-guará
  r: '#E8A0B4', // boto
  x: '#9B7653', // coruja
  f: '#F2C14E',
  L: '#B5651D', // leão (juba)
  Q: '#F2C14E', // leão (cara)
  T: '#2E5E3A', // tartaruga (casco)
  V: '#9CC15A', // tartaruga (placas)
  w: '#3A2A5A', // besouro
  // Times da Série B (ADR-0058): letras maiúsculas.
  A: '#A0612E',
  B: '#3B2618',
  C: '#E8D2A6',
  D: '#3A3A3A',
  E: '#F0A0B0',
  F: '#6B4A22',
  G: '#C9A227',
  H: '#D9622B',
  I: '#E8E2C8',
  J: '#2A2A2A',
  M: '#5A3825',
  N: '#E9DCC0',
  O: '#4A4040',
  R: '#BFA98A',
  U: '#C1272D',
  X: '#6E5E44',
  Y: '#B9471E',
  Z: '#3A2418',
  // Times da Expansão (ADR-0093): algarismos.
  '1': '#3A3646', // gato
  '2': '#9BE15D',
  '3': '#9AA0A6', // rato
  '4': '#D9932F', // escorpião
  '6': '#2A2230', // aranha
  '7': '#D8322A',
};

/** Fundo do medalhão por Time; null = o bicho fica direto na cor do Time. */
const MEDALHAO: Record<TimeId, string | null> = {
  CAP: '#EADFC4',
  ONC: '#2A2A2A',
  TAT: '#EADFC4',
  TAM: '#EADFC4',
  PRE: null,
  SAG: null,
  TUC: '#EADFC4',
  ARA: '#FFD23F',
  JAC: '#EADFC4',
  SUC: '#EADFC4',
  LOB: '#EADFC4',
  LEA: '#3B2A20',
  BOT: '#1C2E5A',
  TAR: '#EADFC4',
  COR: '#EADFC4',
  BES: '#EADFC4',
  QUA: '#EADFC4',
  GAM: '#8FB0A8',
  JAB: '#EADFC4',
  TEI: '#EADFC4',
  ARI: '#EADFC4',
  ANT: '#EADFC4',
  SER: null,
  BUG: '#EADFC4',
  GAT: '#EADFC4',
  RAT: '#EADFC4',
  ESC: '#EADFC4',
  ARN: '#EADFC4',
};

/** Forma do brasão (20×24): P = fundo (primária), S = borda/faixa (secundária), K = contorno. */
const BRASAO = [
  '..KKKKKKKKKKKKKKKK..',
  '.KSSSSSSSSSSSSSSSSK.',
  'KSSPPPPPPPPPPPPPPSSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSPPPPPPPPPPPPPPPPSK',
  'KSSPPPPPPPPPPPPPPSSK',
  '.KSPPPPPPPPPPPPPPSK.',
  '.KSSPPPPPPPPPPPPSSK.',
  '..KSSPPPPPPPPPPSSK..',
  '...KSSPPPPPPPPSSK...',
  '....KKSSPPPPSSKK....',
  '......KKSSSSKK......',
  '........KKKK........',
];

export const LARGURA_ESCUDO = 20;
export const ALTURA_ESCUDO = 24;

const cache = new Map<TimeId, HTMLCanvasElement | OffscreenCanvas>();

export function escudo(time: TimeId): HTMLCanvasElement | OffscreenCanvas {
  const pronto = cache.get(time);
  if (pronto) return pronto;
  const id = IDENTIDADE[time];
  const c: HTMLCanvasElement | OffscreenCanvas =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(LARGURA_ESCUDO, ALTURA_ESCUDO)
      : Object.assign(document.createElement('canvas'), { width: LARGURA_ESCUDO, height: ALTURA_ESCUDO });
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const ponto = (x: number, y: number, cor: string) => {
    g.fillStyle = cor;
    g.fillRect(x, y, 1, 1);
  };
  BRASAO.forEach((linha, y) => {
    for (let x = 0; x < linha.length; x++) {
      const ch = linha[x];
      if (ch === 'K') ponto(x, y, PALETAS.K!);
      else if (ch === 'S') ponto(x, y, id.secundaria);
      else if (ch === 'P') ponto(x, y, id.primaria);
    }
  });
  // Medalhão atrás do bicho quando a cor do Time não dá contraste com ele.
  const fundo = MEDALHAO[time];
  if (fundo) {
    for (let y = 0; y < ALTURA_ESCUDO; y++) {
      for (let x = 0; x < LARGURA_ESCUDO; x++) {
        const d = Math.hypot(x + 0.5 - 10, y + 0.5 - 11);
        if (d < 8.2) ponto(x, y, d > 7.3 ? id.secundaria : fundo);
      }
    }
  }
  // Bicho centralizado no medalhão.
  const ox = 3;
  const oy = 4;
  const grade = BICHOS[time];
  grade.forEach((linha, y) => {
    for (let x = 0; x < linha.length; x++) {
      const ch = linha[x]!;
      if (ch === '.') continue;
      ponto(ox + x, oy + y, PALETAS[ch] ?? PALETAS.K!);
    }
  });
  cache.set(time, c);
  return c;
}

// ---- Estrelas de Título (ADR-0060): acima do escudo, douradas (Série A) antes das pratas (Série B).

/** Estrela 7×7: K contorno, E miolo (ouro ou prata). Vizinhas se encostam pelo contorno. */
const ESTRELA = ['...K...', '..KEK..', 'KKKEKKK', 'KEEEEEK', '.KEEEK.', '.KEKEK.', '.KK.KK.'];
const LADO_DA_ESTRELA = 7;
const PASSO_DA_ESTRELA = 6;
/** Altura da faixa de estrelas acima do escudo, em pixels do escudo (estrela + 1 de folga). */
export const ALTURA_DAS_ESTRELAS = 8;
const MIOLO = { ouro: '#F2C230', prata: '#C8CDD6', bronze: '#2FC27A', supercopa: '#4AA8FF', mundial: '#FFFFFF' } as const;

const estrelasDe = new Map<TimeId, Estrelas>();
const cacheDasEstrelas = new Map<string, HTMLCanvasElement | OffscreenCanvas>();

/** Estrelas de cada Time (estrelasDosTimes). Time fora da lista fica sem estrela. */
export function definirEstrelas(lista: Partial<Record<TimeId, Estrelas>>): void {
  estrelasDe.clear();
  for (const [t, e] of Object.entries(lista)) if (e && e.ouro + e.prata + (e.bronze ?? 0) + (e.supercopa ?? 0) + (e.mundial ?? 0) > 0) estrelasDe.set(t as TimeId, e);
}

/** A fila de estrelas do Time, da esquerda para a direita (no máximo MAXIMO_DE_ESTRELAS). */
export function filaDeEstrelas(time: TimeId): (keyof typeof MIOLO)[] {
  const e = estrelasDe.get(time);
  if (!e) return [];
  // Ouro (Série A), prata (Série B) e a da Copa (ADR-0088; verde-esmeralda, ADR-0146), nessa ordem.
  // A do Mundial da Mata (ADR-0211), branca, vem antes de todas: é a mais rara.
  return [...Array<'mundial'>(e.mundial ?? 0).fill('mundial'), ...Array<'ouro'>(e.ouro).fill('ouro'), ...Array<'prata'>(e.prata).fill('prata'), ...Array<'bronze'>(e.bronze ?? 0).fill('bronze'), ...Array<'supercopa'>(e.supercopa ?? 0).fill('supercopa')].slice(0, MAXIMO_DE_ESTRELAS);
}

/** Largura da fila em pixels do escudo (0 sem estrela). Pode passar da largura do escudo. */
export function larguraDasEstrelas(n: number): number {
  return n ? LADO_DA_ESTRELA + PASSO_DA_ESTRELA * (n - 1) : 0;
}

/** Fila de estrelas do Time como imagem (larguraDasEstrelas × 7), ou null se não tem Título. */
export function estrelasDoEscudo(time: TimeId): HTMLCanvasElement | OffscreenCanvas | null {
  const fila = filaDeEstrelas(time);
  if (!fila.length) return null;
  const chave = fila.join(',');
  const pronta = cacheDasEstrelas.get(chave);
  if (pronta) return pronta;
  const w = larguraDasEstrelas(fila.length);
  const c: HTMLCanvasElement | OffscreenCanvas =
    typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, LADO_DA_ESTRELA) : Object.assign(document.createElement('canvas'), { width: w, height: LADO_DA_ESTRELA });
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  fila.forEach((tipo, i) => {
    ESTRELA.forEach((linha, y) => {
      for (let x = 0; x < linha.length; x++) {
        const ch = linha[x];
        if (ch === '.') continue;
        g.fillStyle = ch === 'K' ? PALETAS.K! : MIOLO[tipo];
        g.fillRect(i * PASSO_DA_ESTRELA + x, y, 1, 1);
      }
    });
  });
  cacheDasEstrelas.set(chave, c);
  return c;
}

/** Uma estrela solta (cartelas de exemplo, ADR-0063), do mesmo desenho das do escudo. */
export function desenharEstrelaSolta(ctx: CanvasRenderingContext2D, tipo: keyof typeof MIOLO, x: number, y: number, tamanhoDoPixel: number): void {
  ESTRELA.forEach((linha, yy) => {
    for (let xx = 0; xx < linha.length; xx++) {
      const ch = linha[xx];
      if (ch === '.') continue;
      ctx.fillStyle = ch === 'K' ? PALETAS.K! : MIOLO[tipo];
      ctx.fillRect(Math.round(x + xx * tamanhoDoPixel), Math.round(y + yy * tamanhoDoPixel), Math.ceil(tamanhoDoPixel), Math.ceil(tamanhoDoPixel));
    }
  });
}
