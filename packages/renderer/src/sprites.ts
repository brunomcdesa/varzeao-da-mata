/**
 * Bonecos em pixel art (12×16), desenhados a partir de grades de texto e pintados com as
 * cores do Time. Cada pose vira um canvas pequeno, guardado em cache, e é ampliado sem
 * suavização para manter o pixel nítido.
 *
 * Legenda: . vazio · K contorno · H cabelo · S pele · C camisa · c detalhe da camisa
 *          B calção · M meião · L luva/mão do goleiro (cor da camisa)
 *          Itens da Loja (ADR-0101): P chuteira · W munhequeira · F faixa · G luva do goleiro
 *          Boneco feminino (ADR-0156): u boca
 */
import { CABELOS, PELES, PENTEADOS, coresDosItens, detalhesDosItens, estilosDosItens, type Aparencia, type BarbaDaLoja, type ChapeuDaLoja, type RostoDaLoja, type ModeloDaCamisa, type ComemoracaoDaLoja, type CorteDaLoja, type Encaixe, type ItensEquipados, type Penteado, type TimeId, type Boneco } from '@liga/shared';
import type { AcaoJogador } from './jogada.js';
import { PERNAS_DA_MEDITACAO, QUADROS_DA_T5, type ComemoracaoDaT5, type QuadroDaT5 } from './comemoracoesT5.js';
import { QUADROS_DA_T4, QUADROS_DO_BICHO, type ComemoracaoDaT4, type QuadroDoBicho } from './comemoracoesT4.js';
import { QUADROS_DO_PRESENTE } from './presente.js';
import { contraste } from './pixel.js';

export type Direcao = 'FRENTE' | 'COSTAS' | 'LADO';
export type Pose =
  | 'FRENTE_PARADO' | 'FRENTE_CORRE_A' | 'FRENTE_CORRE_B' | 'FRENTE_COMEMORA'
  | 'COSTAS_PARADO' | 'COSTAS_CORRE_A' | 'COSTAS_CORRE_B'
  | 'LADO_PARADO' | 'LADO_CORRE_A' | 'LADO_CORRE_B' | 'LADO_CHUTE'
  /** Chute em 3 tempos da T5 (ADR-0213): perna atrás antes do toque e perna no alto depois. */
  | 'LADO_CHUTE_PREPARA' | 'LADO_CHUTE_SEGUE'
  /** T5 (ADR-0213): disparada, cabeceio, defesa do goleiro e carrinho com quadros próprios. */
  | 'LADO_DISPARA_A' | 'LADO_DISPARA_B'
  | 'LADO_CABECEIO_AGACHA' | 'LADO_CABECEIO_SALTO' | 'LADO_CABECEIO_TOCA'
  | 'FRENTE_GOLEIRO_BASE'
  | 'CARRINHO'
  | 'MERGULHO'
  | 'FRENTE_APITO'
  | 'FRENTE_AVIAO' | 'JOELHADA' | 'AGACHADO' | 'GRUPADO'
  /** Comemorações da T4 (ADR-0155): quadros de comemoracoesT4.ts. */
  | `T4_${string}`;

const CABECA_FRENTE = [
  '....KKKK....',
  '...KHHHHK...',
  '..KHHHHHHK..',
  '..KHSSSSHK..',
  '..KSKSSKSK..',
  '..KSSSSSSK..',
  '...KSSSSK...',
];
const CABECA_COSTAS = [
  '....KKKK....',
  '...KHHHHK...',
  '..KHHHHHHK..',
  '..KHHHHHHK..',
  '..KHHHHHHK..',
  '..KSHHHHSK..',
  '...KSSSSK...',
];
const CORPO_FRENTE = [
  '..KCCCCCCK..',
  '.KCCCccCCCK.',
  '.KSCCccCCSK.',
  '.KSKCCCCKSK.',
  '..KKBBBBKK..',
  '...KBBBBK...',
];
const CORPO_COSTAS = [
  '..KCCCCCCK..',
  '.KCCccccCCK.',
  '.KSCccccCSK.',
  '.KSKCCCCKSK.',
  '..KKBBBBKK..',
  '...KBBBBK...',
];
const PERNAS_PARADO = ['...KMKKMK...', '...KMKKMK...', '...KKKKKK...'];
const PERNAS_CORRE_A = ['...KMKKMK...', '...KKKKMK...', '......KKK...'];
const PERNAS_CORRE_B = ['...KMKKMK...', '...KMKKKK...', '...KKK......'];

const LADO_CABECA = [
  '....KKKKK...',
  '...KHHHHHK..',
  '..KHHHHHHHK.',
  '..KHHHSSSSK.',
  '..KHHSSSKSK.',
  '..KHHSSSSSSK',
  '...KKSSSKK..',
];
const LADO_CORPO = [
  '...KCCCCK...',
  '...KCCCCK...',
  '...KCCSCK...',
  '...KCCSCK...',
  '...KBBBBK...',
  '...KBBBBK...',
];

const POSES: Record<Pose, string[]> = {
  FRENTE_PARADO: [...CABECA_FRENTE, ...CORPO_FRENTE, ...PERNAS_PARADO],
  FRENTE_CORRE_A: [...CABECA_FRENTE, ...CORPO_FRENTE, ...PERNAS_CORRE_A],
  FRENTE_CORRE_B: [...CABECA_FRENTE, ...CORPO_FRENTE, ...PERNAS_CORRE_B],
  FRENTE_COMEMORA: [
    '.S..KKKK..S.',
    '.SKKHHHHKKS.',
    '.CKHHHHHHKC.',
    '.CKHSSSSHKC.',
    '.CKSKSSKSKC.',
    '.CKSSKKSSKC.',
    '.KKKSSSSKKK.',
    '..KCCCCCCK..',
    '..KCCccCCK..',
    '..KCCccCCK..',
    '..KCCCCCCK..',
    '..KKBBBBKK..',
    '...KBBBBK...',
    ...PERNAS_PARADO,
  ],
  COSTAS_PARADO: [...CABECA_COSTAS, ...CORPO_COSTAS, ...PERNAS_PARADO],
  COSTAS_CORRE_A: [...CABECA_COSTAS, ...CORPO_COSTAS, ...PERNAS_CORRE_A],
  COSTAS_CORRE_B: [...CABECA_COSTAS, ...CORPO_COSTAS, ...PERNAS_CORRE_B],
  LADO_PARADO: [...LADO_CABECA, ...LADO_CORPO, '....KMMK....', '....KMMK....', '....KKKKK...'],
  LADO_CORRE_A: [...LADO_CABECA, ...LADO_CORPO, '...KMKKMK...', '..KMK..KMK..', '.KKK....KKKK'],
  LADO_CORRE_B: [...LADO_CABECA, ...LADO_CORPO, '....KMMK....', '....KMKK....', '....KKKKK...'],
  LADO_CHUTE: [
    ...LADO_CABECA,
    '...KCCCCK...',
    '..KSCCCCK...',
    '..KSCCCCK...',
    '...KCCCCK...',
    '...KBBBBKK..',
    '...KBBKKMMK.',
    '...KMK..KKKK',
    '..KMK.......',
    '.KKK........',
  ],
  LADO_CHUTE_PREPARA: [
    ...LADO_CABECA,
    '...KCCCCK...',
    '...KCCCCSK..',
    '...KCCCCSK..',
    '...KCCCCK...',
    '..KKBBBBK...',
    '.KMMKBBK....',
    '.KKK.KMK....',
    '.....KMK....',
    '.....KKKK...',
  ],
  LADO_CHUTE_SEGUE: [
    ...LADO_CABECA,
    '...KCCCCK...',
    '..KSCCCCK...',
    '..KSCCCCK...',
    '...KCCCCK...',
    '...KBBBBKKKK',
    '...KBBKKMMMK',
    '...KMK..KKK.',
    '..KMK.......',
    '.KKK........',
  ],
  // Disparada (T5): tronco à frente, braços balançando e passada larga; no B, o joelho sobe.
  LADO_DISPARA_A: [
    ...LADO_CABECA,
    '...KCCCCK...',
    '...KCCCCKSK.',
    '..KSCCCCKK..',
    '..KKCCCCK...',
    '..KBBBBK....',
    '..KBBBBK....',
    '..KMKKKMK...',
    '.KMK...KMK..',
    'KKK.....KKKK',
  ],
  LADO_DISPARA_B: [
    ...LADO_CABECA,
    '...KCCCCK...',
    '...KCCCCK...',
    '...KCCSCK...',
    '...KCCSCK...',
    '...KBBBBKK..',
    '...KBBKKMMK.',
    '....KMKKKKK.',
    '....KMK.....',
    '....KKKK....',
  ],
  // Cabeceio (T5): agacha para pegar impulso (e para cair), sobe esticado e arqueia no toque.
  // Agachado: desenhado 2 px abaixo (pulo -2), com a cabeça no lugar de sempre na grade.
  LADO_CABECEIO_AGACHA: [
    ...LADO_CABECA,
    '...KCCCCK...',
    '..KSCCCSK...',
    '..KKCCCCK...',
    '...KBBBBK...',
    '..KMMKKMMK..',
    '..KMK..KMK..',
    '.KKK...KKK..',
    '............',
    '............',
  ],
  LADO_CABECEIO_SALTO: [
    ...LADO_CABECA,
    '...KCCCCK...',
    '..KSCCCCK...',
    '..KSCCCCK...',
    '...KCCCCK...',
    '...KBBBBK...',
    '..KMMKBBK...',
    '.KMK.KMMK...',
    '.KK..KMK....',
    '.....KKK....',
  ],
  LADO_CABECEIO_TOCA: [
    ...LADO_CABECA,
    '..KCCCCK....',
    '.KSCCCCK....',
    '.KSCCCCK....',
    '..KCCCCK....',
    '..KBBBBK....',
    '.KMMKKMMK...',
    'KMK...KMK...',
    'KK.....KK...',
    '............',
  ],
  // Goleiro (T5): na base, abaixado e de luvas abertas, antes de voar.
  FRENTE_GOLEIRO_BASE: [
    ...CABECA_FRENTE,
    '.LKCCCCCCKL.',
    'LSKCCccCCKSL',
    '..KCCCCCCK..',
    '..KKBBBBKK..',
    '.KMMK..KMMK.',
    '.KMK....KMK.',
    '.KKK....KKK.',
    '............',
    '............',
  ],
  // Carrinho (T5): deitado de lado, apoiado no braço, com a perna esticada rente ao chão.
  CARRINHO: [
    '............',
    '............',
    '............',
    '............',
    '............',
    '...KKKKK....',
    '..KHHHHHK...',
    '..KHHSSSSK..',
    '..KHSSSKSK..',
    '...KKSSSK...',
    '..KCCCCK....',
    '.KSCCCCK....',
    '.KSKCCCBK...',
    '..KKBBBBKKK.',
    '....KBBKMMMK',
    '....KKKK.KKK',
  ],
  // Comemoração de gol da Loja (segunda fase): o aviãozinho, de braços abertos.
  FRENTE_AVIAO: [
    ...CABECA_FRENTE,
    '..KCCCCCCK..',
    'KKCCCccCCCKK',
    'SCCCCccCCCCS',
    '.KKKCCCCKKK.',
    '..KKBBBBKK..',
    '...KBBBBK...',
    ...PERNAS_PARADO,
  ],
  // De joelhos, deslizando na grama: a comemoração sem as pernas, mais baixa.
  // Mortal: agachado para pular e cair, e grupado (joelhos no peito) no ar. A grade de verdade
  // sai do boneco de frente já vestido (ver `sprite`); estas só reservam o nome.
  AGACHADO: [],
  GRUPADO: [],
  JOELHADA: [
    '............',
    '............',
    '.S..KKKK..S.',
    '.SKKHHHHKKS.',
    '.CKHHHHHHKC.',
    '.CKHSSSSHKC.',
    '.CKSKSSKSKC.',
    '.CKSSKKSSKC.',
    '.KKKSSSSKKK.',
    '..KCCCCCCK..',
    '..KCCccCCK..',
    '..KCCccCCK..',
    '..KCCCCCCK..',
    '..KKBBBBKK..',
    '.KMMKBBKMMK.',
    '.KKKK..KKKK.',
  ],
  // Juiz (ADR-0054): de frente, com o braço direito levantado (apito ou cartão na mão).
  FRENTE_APITO: [
    '....KKKK..S.',
    '...KHHHHKKS.',
    '..KHHHHHHKC.',
    '..KHSSSSHKC.',
    '..KSKSSKSKC.',
    '..KSSSSSSKC.',
    '...KSSSSKKK.',
    '..KCCCCCCK..',
    '.KCCCccCCK..',
    '.KSCCccCCK..',
    '.KSKCCCCKK..',
    '..KKBBBBKK..',
    '...KBBBBK...',
    ...PERNAS_PARADO,
  ],
  // Goleiro esticado no ar, de lado (para a direita).
  MERGULHO: [
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '.........KK.',
    '..KKKK..KHHK',
    '.KMKBBKKCKHK',
    'KMMKBBBCCSSK',
    'KKKKBBBCCSKK',
    '.KMKBBKCCCLL',
    '..KK.KKKKKLL',
    '..........K.',
    '............',
    '............',
  ],
};

/**
 * Boneco feminino (ADR-0156): ombros mais estreitos, cintura fina e quadril um pouco mais largo.
 * Só o tronco muda; a cabeça e as pernas são as mesmas, e o rosto ganha cílios e boca em
 * `comRostoFeminino`. As poses que faltam aqui (mergulho, apito) ficam como as do masculino.
 */
const CORPO_FRENTE_F = [
  '...KCCCCK...',
  '..KCCccCCK..',
  '.KSKCccCKSK.',
  '.KSKCCCCKSK.',
  '..KBBBBBBK..',
  '...KBBBBK...',
];
const CORPO_COSTAS_F = [
  '...KCCCCK...',
  '..KCccccCK..',
  '.KSKCccCKSK.',
  '.KSKCCCCKSK.',
  '..KBBBBBBK..',
  '...KBBBBK...',
];
const LADO_CORPO_F = [
  '....KCCCK...',
  '...KCCCCK...',
  '....KCSCK...',
  '....KCSCK...',
  '...KBBBBK...',
  '...KBBBBK...',
];
const POSES_FEMININAS: Partial<Record<Pose, string[]>> = {
  FRENTE_PARADO: [...CABECA_FRENTE, ...CORPO_FRENTE_F, ...PERNAS_PARADO],
  FRENTE_CORRE_A: [...CABECA_FRENTE, ...CORPO_FRENTE_F, ...PERNAS_CORRE_A],
  FRENTE_CORRE_B: [...CABECA_FRENTE, ...CORPO_FRENTE_F, ...PERNAS_CORRE_B],
  FRENTE_COMEMORA: [
    ...POSES.FRENTE_COMEMORA.slice(0, 7),
    '..KCCCCCCK..',
    '..KCCccCCK..',
    '...KCccCK...',
    '...KCCCCK...',
    '..KBBBBBBK..',
    '...KBBBBK...',
    ...PERNAS_PARADO,
  ],
  COSTAS_PARADO: [...CABECA_COSTAS, ...CORPO_COSTAS_F, ...PERNAS_PARADO],
  COSTAS_CORRE_A: [...CABECA_COSTAS, ...CORPO_COSTAS_F, ...PERNAS_CORRE_A],
  COSTAS_CORRE_B: [...CABECA_COSTAS, ...CORPO_COSTAS_F, ...PERNAS_CORRE_B],
  LADO_PARADO: [...LADO_CABECA, ...LADO_CORPO_F, ...POSES.LADO_PARADO.slice(13)],
  LADO_CORRE_A: [...LADO_CABECA, ...LADO_CORPO_F, ...POSES.LADO_CORRE_A.slice(13)],
  LADO_CORRE_B: [...LADO_CABECA, ...LADO_CORPO_F, ...POSES.LADO_CORRE_B.slice(13)],
  LADO_CHUTE: [...LADO_CABECA, '....KCCCK...', ...POSES.LADO_CHUTE.slice(8, 10), '....KCCCK...', ...POSES.LADO_CHUTE.slice(11)],
  LADO_CHUTE_PREPARA: [...LADO_CABECA, '....KCCCK...', ...POSES.LADO_CHUTE_PREPARA.slice(8, 10), '....KCCCK...', ...POSES.LADO_CHUTE_PREPARA.slice(11)],
  LADO_CHUTE_SEGUE: [...LADO_CABECA, '....KCCCK...', ...POSES.LADO_CHUTE_SEGUE.slice(8, 10), '....KCCCK...', ...POSES.LADO_CHUTE_SEGUE.slice(11)],
  FRENTE_AVIAO: [
    ...CABECA_FRENTE,
    '...KCCCCK...',
    'KKKCCccCCKKK',
    'SCCCCccCCCCS',
    '..KKCCCCKK..',
    '..KBBBBBBK..',
    '...KBBBBK...',
    ...PERNAS_PARADO,
  ],
};

for (const pose of ['LADO_DISPARA_A', 'LADO_DISPARA_B', 'LADO_CABECEIO_SALTO', 'LADO_CABECEIO_AGACHA'] as const) POSES_FEMININAS[pose] = [...LADO_CABECA, '....KCCCK...', ...POSES[pose].slice(8)];

/** A grade da pose para o Boneco: a feminina, quando existe; senão, a de sempre. */
export function gradeDaPose(pose: Pose, boneco: Boneco | undefined): string[] {
  return (boneco === 'FEMININO' ? POSES_FEMININAS[pose] : undefined) ?? POSES[pose] ?? POSES.FRENTE_PARADO;
}

/**
 * Rosto do Boneco feminino (ADR-0156): cílios (contorno) logo acima dos olhos e a boca (u).
 * De frente, os olhos ficam na linha 4 e a boca no meio da linha 5; de lado, o olho e a boca
 * ficam à direita.
 */
export function comRostoFeminino(grade: string[], pose: Pose): string[] {
  const f = familia(pose);
  if (f === 'OUTRA' || f === 'COSTAS') return grade;
  const g = grade.map((l) => [...l]);
  const olhos = [...grade[4]!].flatMap((c, x) => (c === 'K' && noRosto(grade, x, 4) ? [x] : []));
  for (const x of olhos) pinta(g, 3, x, 'K', 'S');
  if (f === 'FRENTE') for (const x of [5, 6]) pinta(g, 5, x, 'u', 'SK');
  else pinta(g, 5, (olhos[olhos.length - 1] ?? 8) + 1, 'u', 'S');
  return g.map((l) => l.join(''));
}

export const LARGURA_SPRITE = 12;
export const ALTURA_SPRITE = 16;


export interface Visual {
  camisa: string;
  detalhe: string;
  calcao: string;
  meiao: string;
  pele: string;
  cabelo: string;
  penteado?: Penteado;
  /** Número da camisa escolhido pelo dono (1 a 99): só aparece de costas. Sem ele, camisa lisa. */
  numero?: number | null;
  /** Cores dos Itens equipados (ADR-0101), já sem a Luva de quem não é goleiro. */
  itens?: Partial<Record<Encaixe, string>>;
  /** Segundas cores dos Itens (o centro da Faixa da Mata, ADR-0108). */
  detalhesDosItens?: Partial<Record<Encaixe, string>>;
  /** Corte e barba da Loja (segunda fase). */
  corte?: CorteDaLoja;
  barba?: BarbaDaLoja;
  /** Comemoração de gol da Loja: só muda o desenho de quem marcou, na hora do gol. */
  comemoracao?: ComemoracaoDaLoja;
  /** Braçadeira de Capitão (ADR-0112): na manga do braço da direita da tela. */
  bracadeira?: boolean;
  /** Modelo da camisa montado pelo Time (ADR-0153). Sem ele, a Clássica (faixa no meio). */
  modelo?: ModeloDaCamisa;
  /** Chapéu da Loja (o Gorro de Natal, ADR-0150; o Boné de goleiro, ADR-0154): cobre o alto da cabeça e a Faixa. */
  chapeu?: ChapeuDaLoja;
  /** T4 (ADR-0154): meião arriado, cordão de ouro e calça de goleiro. */
  meiaoArriado?: boolean;
  cordao?: boolean;
  calca?: boolean;
  /** Rastro de fogo (ADR-0224): todo chute a gol dele deixa fogo atrás da bola. */
  rastroDeFogo?: boolean;
  /** T5: óculos escuros ou protetor no nariz. */
  rosto?: RostoDaLoja;
  /** Boneco (ADR-0156): o feminino tem silhueta e rosto próprios e não usa a Barba. */
  boneco?: Boneco;
}


/** Aparências escolhidas pelos donos, pelo @ (sem @, minúsculo). Sem escolha, vale o sorteio. */
const escolhidas = new Map<string, Aparencia>();
const chaveDoNome = (nome: string) => nome.replace(/^@/, '').toLowerCase();
export function definirAparencias(lista: Record<string, Aparencia>): void {
  for (const [nome, a] of Object.entries(lista)) escolhidas.set(chaveDoNome(nome), a);
}

/** Itens equipados agora (ADR-0101), pelo @: valem nos cards e no Resumo. O jogo usa os da Escalação. */
const itensAtuais = new Map<string, ItensEquipados>();
export function definirItens(lista: Record<string, ItensEquipados>): void {
  itensAtuais.clear();
  for (const [nome, i] of Object.entries(lista)) itensAtuais.set(chaveDoNome(nome), i);
}
/** O que os Itens mudam no Visual: as cores (a Luva só no goleiro), o corte, a barba, a comemoração e o chapéu. */
type Vestido = Pick<Visual, 'itens' | 'detalhesDosItens' | 'corte' | 'barba' | 'comemoracao' | 'chapeu' | 'meiaoArriado' | 'cordao' | 'calca' | 'rastroDeFogo' | 'rosto'> & { cabelo?: string };
export function vestir(itens: ItensEquipados | null | undefined, goleiro: boolean): Vestido {
  const detalhes = detalhesDosItens(itens, goleiro);
  const cores = coresDosItens(itens, goleiro);
  const { meiao, cordao, calca, rastro, ...estilos } = estilosDosItens(itens, goleiro);
  return {
    itens: cores,
    ...(Object.keys(detalhes).length ? { detalhesDosItens: detalhes } : {}),
    ...estilos,
    // T4 (ADR-0154): o cabelo pintado troca a cor do cabelo.
    ...(cores.TINTA ? { cabelo: cores.TINTA } : {}),
    ...(meiao ? { meiaoArriado: true } : {}),
    ...(cordao ? { cordao: true } : {}),
    ...(calca ? { calca: true } : {}),
    ...(rastro ? { rastroDeFogo: true } : {}),
  };
}
/** Os Itens equipados agora pelo dono do @, prontos para espalhar no Visual. */
export function itensDe(nome: string, goleiro: boolean): Vestido {
  return vestir(itensAtuais.get(chaveDoNome(nome)), goleiro);
}

/** Pele e cabelo do Jogador: os que o dono escolheu, ou os sorteados pelo @ (sempre os mesmos). */
export function aparencia(nome: string): Aparencia {
  const escolhida = escolhidas.get(chaveDoNome(nome));
  if (escolhida) return escolhida;
  let h = 2166136261;
  for (let i = 0; i < nome.length; i++) h = Math.imul(h ^ nome.charCodeAt(i), 16777619);
  h >>>= 0;
  return { pele: PELES[h % PELES.length]!, cabelo: CABELOS[(h >>> 8) % 7]! };
}

/** Troca o cabelo da grade: careca (H vira pele), moicano (só o meio), black (cabelo mais largo). */
function comPenteado(grade: string[], penteado: Penteado | undefined, pose: Pose): string[] {
  // Penteado que não existe mais (o Coque grátis saiu, ADR-0156) desenha como o Curto.
  if (!penteado || penteado === 'CURTO' || pose === 'MERGULHO' || pose === 'CARRINHO' || !PENTEADOS.includes(penteado)) return grade;
  if (penteado === 'RABO' || penteado === 'SOLTO' || penteado === 'TRANCADO') return comCabeloComprido(grade, penteado, pose);
  if (penteado === 'CARECA') return grade.map((l) => l.replace(/H/g, 'S'));
  if (penteado === 'MOICANO') return grade.map((l) => [...l].map((c, x) => (c === 'H' && (x < 5 || x > 6) ? 'S' : c)).join(''));
  if (familia(pose) === 'OUTRA') return grade;
  // BLACK: as três primeiras linhas da cabeça ganham uma coluna de cabelo de cada lado.
  return grade.map((l, y) => {
    if (y > 2) return l;
    const a = l.indexOf('K');
    const b = l.lastIndexOf('K');
    if (a < 1 || b > l.length - 2 || l[a - 1] !== '.' || l[b + 1] !== '.') return l;
    const c = [...l];
    c[a - 1] = 'K';
    c[b + 1] = 'K';
    // Na linha de cima só o contorno cresce; nas outras, o cabelo também.
    if (y > 0) {
      c[a] = 'H';
      c[b] = 'H';
    }
    return c.join('');
  });
}

/**
 * Veste os Itens na grade (ADR-0101). A regra vale para todas as poses, sem desenho novo:
 * - Chuteira: o contorno logo abaixo do meião (o pé) ganha a cor da chuteira.
 * - Munhequeira: no braço (pele fora do rosto com pele logo abaixo), o pixel do
 *   pulso, que é o de cima com o braço para baixo e o de baixo com o braço levantado.
 * - Luva: a mão do goleiro (a outra ponta do braço) e a luva do mergulho.
 * - Faixa: a terceira linha da cabeça, por cima do cabelo (ou da careca). Com segunda cor
 *   (Faixa da Mata, ADR-0108), os pixels do centro da faixa ficam com ela.
 */
export function comItens(grade: string[], itens: Visual['itens'], pose: Pose, detalhes?: Visual['detalhesDosItens']): string[] {
  if (!itens || !Object.keys(itens).length) return grade;
  const g = grade.map((l) => [...l]);
  const cabeca = pose === 'MERGULHO' || pose === 'CARRINHO' ? -1 : 6;
  // Segunda pele (ADR-0154): a pele dos braços, abaixo da cabeça, ganha a cor da manga (V).
  if (itens.MANGA && pose !== 'MERGULHO' && pose !== 'CARRINHO') for (let y = 7; y < 12; y++) for (let x = 0; x < LARGURA_SPRITE; x++) if (g[y]![x] === 'S') g[y]![x] = 'V';
  if (itens.CHUTEIRA) {
    for (let x = 0; x < LARGURA_SPRITE; x++) {
      for (let y = 1; y < g.length; y++) if (grade[y]![x] === 'K' && grade[y - 1]![x] === 'M' && (y + 1 >= grade.length || grade[y + 1]![x] !== 'M')) g[y]![x] = 'P';
    }
  }
  if ((itens.MUNHEQUEIRA || itens.LUVA) && pose !== 'MERGULHO' && pose !== 'CARRINHO') {
    for (let y = 0; y < g.length - 1; y++) {
      for (let x = 0; x < LARGURA_SPRITE; x++) {
        if (grade[y]![x] !== 'S' || grade[y + 1]![x] !== 'S' || noRosto(grade, x, y) || noRosto(grade, x, y + 1)) continue;
        // Par vertical de pele fora do rosto: o braço. Levantado (na altura da cabeça), a mão fica em cima.
        const [pulso, mao] = y < 7 ? [y + 1, y] : [y, y + 1];
        if (itens.MUNHEQUEIRA) g[pulso]![x] = 'W';
        if (itens.LUVA) g[mao]![x] = 'G';
      }
    }
  }
  if (itens.LUVA) for (const l of g) for (let x = 0; x < l.length; x++) if (l[x] === 'L') l[x] = 'G';
  // Bicolor (ADR-0154): na chuteira, a 2ª cor alterna com a 1ª; na luva, vai no punho (acima da mão).
  if (detalhes?.CHUTEIRA) for (const l of g) { let i = 0; for (let x = 0; x < l.length; x++) if (l[x] === 'P' && i++ % 2) l[x] = 'Q'; }
  if (detalhes?.LUVA) for (let y = 1; y < g.length; y++) for (let x = 0; x < LARGURA_SPRITE; x++) if (g[y]![x] === 'G' && g[y - 1]![x] !== 'G' && g[y - 1]![x] !== 'K' && g[y - 1]![x] !== '.') g[y - 1]![x] = 'g';
  if (itens.FAIXA && cabeca > 0 && familia(pose) !== 'OUTRA') {
    const l = g[2]!;
    for (let x = 0; x < l.length; x++) if (l[x] === 'H' || (l[x] === 'S' && grade[2]![x] !== '.' && x > l.indexOf('K') && x < l.lastIndexOf('K'))) l[x] = 'F';
    if (detalhes?.FAIXA) {
      const faixa = l.flatMap((c, x) => (c === 'F' ? [x] : []));
      const meio = faixa.length / 2;
      // O centro: dois pixels se a faixa tem largura par, um se ímpar.
      for (const x of faixa.length % 2 ? [faixa[Math.floor(meio)]!] : [faixa[meio - 1]!, faixa[meio]!]) l[x] = 'f';
    }
  }
  return g.map((l) => l.join(''));
}

/**
 * Braçadeira (ADR-0112): o pixel da manga logo acima (braço para baixo) ou logo abaixo (braço
 * levantado) do braço mais à direita da grade. Vale em todas as poses, sem desenho novo.
 */
export function comBracadeira(grade: readonly string[]): string[] {
  const g = grade.map((l) => [...l]);
  for (let x = LARGURA_SPRITE - 1; x >= 0; x--) {
    for (let y = 0; y < grade.length - 1; y++) {
      if (grade[y]![x] !== 'S' || grade[y + 1]![x] !== 'S' || noRosto(grade, x, y) || noRosto(grade, x, y + 1)) continue;
      const alvo = y < 7 ? y + 2 : y - 1;
      if (grade[alvo]?.[x] === 'C') {
        g[alvo]![x] = 'Y';
        return g.map((l) => l.join(''));
      }
    }
  }
  return [...grade];
}

/** Amarela, ou azul quando a camisa já é amarelada. */
export function corDaBracadeira(camisa: string): string {
  const v = parseInt(camisa.slice(1), 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  return r > 170 && g > 140 && b < 110 ? '#2F6FE0' : '#F6D02F';
}

/** Pele da cabeça (rosto e pescoço): nas 7 primeiras linhas, entre o primeiro e o último contorno. */
function noRosto(grade: readonly string[], x: number, y: number): boolean {
  if (y >= 7) return false;
  const l = grade[y]!;
  return x > l.indexOf('K') && x < l.lastIndexOf('K');
}

/** Cortes (por cima da grade, nas 7 linhas da cabeça) e barbas (na cor do cabelo, de frente e de lado) da Loja, segunda fase (ADR-0101). */

/** O quadro da T5 de uma pose "T4_SURFE_2"; null nas outras poses. */
function quadroDaT5(pose: Pose): QuadroDaT5 | null {
  const [t4, qual, i] = pose.split('_');
  return t4 === 'T4' && qual! in QUADROS_DA_T5 ? (QUADROS_DA_T5[qual as ComemoracaoDaT5][Number(i)] ?? null) : null;
}

const familia = (pose: Pose): 'FRENTE' | 'COSTAS' | 'LADO' | 'OUTRA' =>
  quadroDaT5(pose)?.cabeca ?? (pose.startsWith('COSTAS') ? 'COSTAS' : pose.startsWith('LADO') || pose.startsWith('T4_ARQUEIRO') || pose.startsWith('T4_SURFE') ? 'LADO' : pose === 'MERGULHO' || pose === 'CARRINHO' ? 'OUTRA' : 'FRENTE');

/**
 * Quadros das comemorações da T4 (ADR-0155): "T4_CORACAO_2" é o 3º quadro do Coraçãozinho e
 * "T4_BICHO_ONC_1" o 2º quadro do bicho da Onça. As grades vêm de comemoracoesT4.ts.
 */
export function gradeDaT4(pose: Pose): readonly string[] | null {
  if (!pose.startsWith('T4_')) return null;
  const partes = pose.split('_');
  const i = Number(partes.at(-1));
  if (partes[1] === 'BICHO') return QUADROS_DO_BICHO[partes[2] as TimeId]?.[i]?.grade ?? null;
  if (partes[1] === 'PRESENTE') return QUADROS_DO_PRESENTE[i]?.grade ?? null;
  if (partes[1]! in QUADROS_DA_T5) return quadroDaT5(pose)?.grade ?? null;
  return QUADROS_DA_T4[partes[1] as ComemoracaoDaT4]?.[i] ?? null;
}
/**
 * Gorro de Natal (ADR-0150): as três primeiras linhas da cabeça, R vermelho e r branco (barra e
 * pompom), com a ponta caída de lado. '.' mantém o que já estava (as mãos levantadas da
 * comemoração). Cobre o corte, o topete e a Faixa. O Técnico usa a de frente.
 */
export const GORRO: Record<'FRENTE' | 'COSTAS' | 'LADO', string[]> = {
  FRENTE: ['....KRRK....', '...KRRRRRRr.', '..KrrrrrrK..'],
  COSTAS: ['....KRRK....', '.rRRRRRRK...', '..KrrrrrrK..'],
  LADO: ['....KRRRK...', '.rRRRRRRRK..', '..KrrrrrrrK.'],
};
/** A sombra da barba por fazer: a pele um pouco mais escura. */
function escurecerPele(hex: string): string {
  const c = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.72));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}
export const COR_DO_GORRO = { R: '#D8322A', r: '#F2F2EE' } as const;
/** Boné de goleiro (ADR-0154): copa na cor da camisa (Z) e aba na 2ª cor (z). */
const BONE_GOLEIRO: Record<'FRENTE' | 'COSTAS' | 'LADO', string[]> = {
  FRENTE: ['...KKKKKK...', '..KZZZZZZK..', '.KzzzzzzzzK.'],
  COSTAS: ['...KKKKKK...', '..KZZZZZZK..', '..KZZZZZZK..'],
  LADO: ['....KKKKK...', '...KZZZZZK..', '..KZZZZZZZzz'],
};
/** Chapéu de pescador (T5): copa e aba caída em bege (X), com a fita (x). */
const PESCADOR: Record<'FRENTE' | 'COSTAS' | 'LADO', string[]> = {
  FRENTE: ['...KXXXXK...', '..KxxxxxxK..', '.KXXXXXXXXK.'],
  COSTAS: ['...KXXXXK...', '..KxxxxxxK..', '.KXXXXXXXXK.'],
  LADO: ['...KXXXXXK..', '..KxxxxxxxK.', '.KXXXXXXXXXK'],
};
/** Coroa do Colecionador (T5): três pontas douradas e as pedras (R), com o cabelo embaixo. */
const COROA: Record<'FRENTE' | 'COSTAS' | 'LADO', string[]> = {
  FRENTE: ['..KOKOOKOK..', '..KOROOROK..', '............'],
  COSTAS: ['..KOKOOKOK..', '..KOOOOOOK..', '............'],
  LADO: ['..KOKOKOKOK.', '..KOROOOROK.', '............'],
};
const comDesenho = (grade: string[], d: string[]) => grade.map((l, y) => (y < 3 ? [...l].map((c, x) => (d[y]![x] === '.' ? c : d[y]![x])).join('') : l));
/** Óculos escuros e protetor no nariz (T5): na linha dos olhos, só por cima do rosto. */
export function comRosto(grade: string[], rosto: RostoDaLoja | undefined, pose: Pose): string[] {
  const f = familia(pose);
  if (!rosto || f === 'OUTRA' || f === 'COSTAS') return grade;
  const g = grade.map((l) => [...l]);
  if (rosto === 'OCULOS') {
    if (f === 'FRENTE') { for (const x of [3, 4, 7, 8]) pinta(g, 4, x, 'j', 'SK'); for (const x of [5, 6]) pinta(g, 4, x, 'K', 'S'); pinta(g, 4, 3, 'J', 'j'); pinta(g, 4, 7, 'J', 'j'); }
    else { for (const x of [7, 8, 9]) pinta(g, 4, x, 'j', 'SK'); for (const x of [5, 6]) pinta(g, 4, x, 'K', 'S'); pinta(g, 4, 8, 'J', 'j'); }
  } else if (f === 'FRENTE') for (const x of [5, 6]) pinta(g, 4, x, 'w', 'S');
  else pinta(g, 5, 10, 'w', 'S');
  return g.map((l) => l.join(''));
}
export function comChapeu(grade: string[], chapeu: Visual['chapeu'], pose: Pose): string[] {
  const f = familia(pose);
  if (!chapeu || f === 'OUTRA') return grade;
  if (chapeu === 'BONE_GOLEIRO') return grade.map((l, y) => (y < 3 ? [...l].map((c, x) => (BONE_GOLEIRO[f][y]![x] === '.' ? c : BONE_GOLEIRO[f][y]![x])).join('') : l));
  if (chapeu === 'PESCADOR') return comDesenho(grade, PESCADOR[f]);
  if (chapeu === 'COROA') return comDesenho(grade, COROA[f]);
  return comGorro(grade, f);
}
/** Põe o gorro nas três primeiras linhas de uma grade 12 de largura. */
export function comGorro<T extends readonly string[]>(grade: T, f: keyof typeof GORRO = 'FRENTE'): string[] {
  return grade.map((l, y) => (y < 3 ? [...l].map((c, x) => (GORRO[f][y]![x] === '.' ? c : GORRO[f][y]![x])).join('') : l));
}
/**
 * Uniforme montado (ADR-0153): repinta a camisa (C e c nas linhas 7 a 10) com o desenho do
 * modelo. C é a cor principal e c a segunda cor. A Clássica é a camisa de sempre (faixa no meio).
 */
export function comModelo(grade: string[], modelo: ModeloDaCamisa | undefined, pose: Pose, comNumero = false): string[] {
  if (!modelo || modelo === 'CLASSICA' || familia(pose) === 'OUTRA') return grade;
  // Costas com número: o miolo fica liso na cor principal, para o número ler; o desenho fica nas mangas.
  const lisoNoMiolo = comNumero && familia(pose) === 'COSTAS';
  return grade.map((l, y) => {
    if (y < 7 || y > 10) return l;
    const xs = [...l].flatMap((c, x) => (c === 'C' || c === 'c' ? [x] : []));
    const ponta = (x: number) => x === xs[0] || x === xs[xs.length - 1];
    return [...l]
      .map((c, x) => {
        if (c !== 'C' && c !== 'c') return c;
        if (lisoNoMiolo && !ponta(x)) return 'C';
        const d =
          modelo === 'LISTRAS_VERTICAIS' ? x % 2 === 0
          : modelo === 'LISTRAS_HORIZONTAIS' ? y % 2 === 0
          : modelo === 'FAIXA_DIAGONAL' ? x - y === -4 || x - y === -3
          : modelo === 'MEIO_A_MEIO' ? x >= 6
          : modelo === 'MANGAS' ? (y <= 8 && ponta(x)) || (y === 7 && (x === 5 || x === 6))
          : false;
        return d ? 'c' : 'C';
      })
      .join('');
  });
}
/** Meião arriado, calça de goleiro e cordão de ouro (ADR-0154), por cima da grade já vestida. */
export function comVestuario(grade: string[], v: Pick<Visual, 'meiaoArriado' | 'calca' | 'cordao'>, pose: Pose): string[] {
  const f = familia(pose);
  if (f === 'OUTRA' || (!v.meiaoArriado && !v.calca && !v.cordao)) return grade;
  const g = grade.map((l) => [...l]);
  // Calça comprida: as canelas na cor do calção. Meião arriado: a canela de fora, o meião no tornozelo.
  if (v.calca) for (const y of [13, 14]) for (let x = 0; x < LARGURA_SPRITE; x++) pinta(g, y, x, 'B', 'M');
  else if (v.meiaoArriado) for (let x = 0; x < LARGURA_SPRITE; x++) pinta(g, 13, x, 'S', 'M');
  if (v.cordao) {
    if (f === 'FRENTE') { pinta(g, 7, 4, 'O', 'Cc'); pinta(g, 7, 7, 'O', 'Cc'); pinta(g, 8, 5, 'O', 'Cc'); pinta(g, 8, 6, 'O', 'Cc'); }
    if (f === 'LADO') pinta(g, 7, 6, 'O', 'Cc');
  }
  return g.map((l) => l.join(''));
}

/** Desloca a cabeça da comemoração (braços para cima nas laterais): o rosto fica igual. */
const pinta = (g: string[][], y: number, x: number, c: string, so?: string) => {
  const l = g[y];
  if (!l || x < 0 || x >= l.length) return;
  if (so !== undefined && !so.includes(l[x]!)) return;
  l[x] = c;
};

/**
 * Penteados do ADR-0156 (grátis, para qualquer Boneco), desenhados por cima do Curto:
 * - Rabo de cavalo: de frente, a ponta aparece à direita da cabeça; de costas, desce pela nuca;
 *   de lado, sai para trás.
 * - Longo solto: dos lados do rosto até o peito; de costas, cobre a nuca e as costas.
 * - Tranças longas: duas tranças (cabelo e contorno alternados) até a cintura.
 * Só pinta onde está vazio ou no boneco, nunca por cima das mãos levantadas da comemoração.
 */
function comCabeloComprido(grade: string[], penteado: 'RABO' | 'SOLTO' | 'TRANCADO', pose: Pose): string[] {
  const f = familia(pose);
  if (f === 'OUTRA') return grade;
  const g = grade.map((l) => [...l]);
  const trancado = (y: number) => (y % 2 ? 'H' : 'K');
  if (penteado === 'RABO') {
    if (f === 'FRENTE' && grade[2]![10] === '.') {
      pinta(g, 1, 9, 'K', '.');
      pinta(g, 2, 9, 'H', 'K');
      pinta(g, 2, 10, 'K', '.');
      pinta(g, 3, 10, 'H', '.');
      pinta(g, 3, 11, 'K', '.');
      pinta(g, 4, 10, 'K', '.');
    }
    if (f === 'COSTAS') {
      for (let y = 6; y <= 8; y++) for (const x of [5, 6]) pinta(g, y, x, 'H', 'SKCc');
      for (const x of [5, 6]) pinta(g, 9, x, 'K', 'SKCc');
    }
    if (f === 'LADO') {
      for (let y = 2; y <= 5; y++) {
        pinta(g, y, 1, 'H', '.K');
        pinta(g, y, 0, 'K', '.');
      }
      pinta(g, 3, 2, 'H', 'K');
      pinta(g, 6, 1, 'K', '.');
    }
  }
  if (penteado === 'SOLTO') {
    if (f === 'FRENTE') {
      for (let y = 3; y <= 9; y++) {
        pinta(g, y, 2, 'H', 'SKCcB');
        pinta(g, y, 9, 'H', 'SKCcB');
        pinta(g, y, 1, 'K', '.K');
        pinta(g, y, 10, 'K', '.K');
      }
      pinta(g, 10, 2, 'K', '.SKCc');
      pinta(g, 10, 9, 'K', '.SKCc');
    }
    if (f === 'COSTAS') {
      for (let y = 5; y <= 9; y++) for (let x = 3; x <= 8; x++) pinta(g, y, x, 'H', 'SKCc');
      for (let x = 3; x <= 8; x++) pinta(g, 10, x, 'K', 'SKCc');
    }
    if (f === 'LADO') {
      for (let y = 3; y <= 9; y++) {
        pinta(g, y, 3, 'H', 'SK.C');
        pinta(g, y, 2, 'K', '.KS');
      }
      pinta(g, 10, 3, 'K', 'C.');
    }
  }
  if (penteado === 'TRANCADO') {
    if (f === 'FRENTE') {
      for (let y = 4; y <= 10; y++) for (const x of [1, 10]) pinta(g, y, x, trancado(y), '.K');
      for (const x of [1, 10]) pinta(g, 11, x, 'K', '.');
    }
    if (f === 'COSTAS') for (let y = 6; y <= 10; y++) for (const x of [4, 7]) pinta(g, y, x, trancado(y), 'SKCc');
    if (f === 'LADO') for (let y = 4; y <= 10; y++) pinta(g, y, 2, trancado(y), '.K');
  }
  return g.map((l) => l.join(''));
}

export function comCorte(grade: string[], corte: CorteDaLoja | undefined, pose: Pose): string[] {
  const f = familia(pose);
  if (!corte || f === 'OUTRA') return grade;
  const g = grade.map((l) => [...l]);
  // Colunas da cabeça em cada linha (entre o primeiro e o último contorno da cabeça).
  const dentro = (y: number) => {
    const l = grade[y]!;
    const xs = [...l].map((c, x) => (c === 'K' || c === 'H' || c === 'S' ? x : -1)).filter((x) => x >= 0 && x > 0 && x < 11);
    // Na comemoração, as mãos ficam nas pontas: a cabeça é o miolo.
    return xs.filter((x) => !(pose === 'FRENTE_COMEMORA' && (x <= 1 || x >= 10)));
  };
  if (corte === 'RASPADO') {
    // Degradê: o cabelo fica só no alto; dos lados e da nuca, pele.
    for (let y = 3; y < 7; y++) for (const x of dentro(y)) if (g[y]![x] === 'H' && (y >= 4 || f !== 'COSTAS' || x < 4 || x > 7)) g[y]![x] = 'S';
    if (f === 'FRENTE') { pinta(g, 2, 3, 'S', 'H'); pinta(g, 2, 8, 'S', 'H'); }
  }
  if (corte === 'LONGO') {
    // Cabelo até o ombro: dos lados de frente, a nuca inteira de costas.
    if (f === 'FRENTE') for (let y = 4; y <= 6; y++) { pinta(g, y, 3, 'H', 'SK'); pinta(g, y, 8, 'H', 'SK'); pinta(g, y, 2, 'K', '.'); pinta(g, y, 9, 'K', '.'); }
    if (f === 'COSTAS') for (let y = 5; y <= 6; y++) for (const x of dentro(y)) if (g[y]![x] === 'S') g[y]![x] = 'H';
    if (f === 'LADO') for (let y = 5; y <= 6; y++) { pinta(g, y, 3, 'H', 'SK'); pinta(g, y, 4, 'H', 'SK'); }
  }
  if (corte === 'TRANCAS') {
    // Trança nagô: listras de cabelo e contorno no alto da cabeça.
    for (let y = 1; y <= (f === 'COSTAS' ? 5 : 2); y++) for (const x of dentro(y)) if (g[y]![x] === 'H' && x % 2 === 1) g[y]![x] = 'K';
  }
  if (corte === 'TOPETE') {
    // Topete: o alto da cabeça sobe e avança um pixel.
    if (f === 'FRENTE') { pinta(g, 0, 4, 'H', 'K'); pinta(g, 0, 5, 'H', 'K'); pinta(g, 0, 6, 'H', 'K'); pinta(g, 0, 3, 'K', '.'); pinta(g, 0, 7, 'K', 'K'); }
    if (f === 'LADO') { pinta(g, 0, 9, 'K', '.'); pinta(g, 1, 9, 'H', 'K'); pinta(g, 1, 10, 'K', '.'); pinta(g, 0, 5, 'H', 'K'); pinta(g, 0, 6, 'H', 'K'); }
    if (f === 'COSTAS') { pinta(g, 0, 5, 'H', 'K'); pinta(g, 0, 6, 'H', 'K'); }
  }
  // T4 (ADR-0154).
  const linha = (y: number, l: string) => [...l].forEach((c, x) => (c === '?' ? null : pinta(g, y, x, c)));
  if (corte === 'MOICANO') {
    // Só a crista do meio fica, e sobe um pixel; os lados viram pele.
    for (let y = 1; y < (f === 'FRENTE' ? 4 : 6); y++) for (const x of dentro(y)) if (g[y]![x] === 'H' && x !== 5 && x !== 6) g[y]![x] = 'S';
    linha(0, '????KHHK????');
  }
  if (corte === 'BLACK_POWER') {
    // Cabelo volumoso: um pixel a mais para cada lado e para cima.
    const novo: Record<'FRENTE' | 'COSTAS' | 'LADO', string[]> = {
      FRENTE: ['???KKKKKK???', '??KHHHHHHK??', '?KHHHHHHHHK?', '?KHH????HHK?', '?KH??????HK?'],
      COSTAS: ['???KKKKKK???', '??KHHHHHHK??', '?KHHHHHHHHK?', '?KHHHHHHHHK?', '?KHHHHHHHHK?'],
      LADO: ['???KKKKKK???', '??KHHHHHHHK?', '?KHHHHHHHHHK', '?KHHH???????', '?KHH????????'],
    };
    novo[f].forEach((l, y) => linha(y, l));
  }
  if (corte === 'COQUE') {
    if (f === 'FRENTE') { linha(0, '????KHHK????'); linha(1, '???KHHHHK???'); }
    if (f === 'COSTAS') linha(0, '????KHHK????');
    if (f === 'LADO') { linha(0, '?KHK????????'); linha(1, '?KHK????????'); }
  }
  if (corte === 'MULLET') {
    // Curto em cima, comprido atrás.
    if (f === 'FRENTE') for (const y of [4, 5]) { pinta(g, y, 2, 'H', 'K'); pinta(g, y, 9, 'H', 'K'); pinta(g, y, 1, 'K', '.'); pinta(g, y, 10, 'K', '.'); }
    if (f === 'COSTAS') { for (const y of [5, 6]) for (let x = 3; x <= 8; x++) pinta(g, y, x, 'H', 'S'); for (let x = 3; x <= 8; x++) pinta(g, 7, x, 'H', 'C'); }
    if (f === 'LADO') { for (const y of [4, 5, 6]) { pinta(g, y, 3, 'H', 'SK'); pinta(g, y, 2, 'K', '.'); } pinta(g, 7, 3, 'H', 'K'); }
  }
  if (corte === 'DREADS') {
    // Mechas caindo, alternando cabelo e contorno.
    if (f === 'FRENTE') for (const y of [3, 4, 5, 6]) for (const x of [2, 9]) pinta(g, y, x, y % 2 ? 'H' : 'K');
    if (f === 'COSTAS') for (const y of [5, 6, 7]) for (let x = 3; x <= 8; x++) pinta(g, y, x, x % 2 ? 'H' : 'K');
    if (f === 'LADO') for (const y of [4, 5, 6, 7]) { pinta(g, y, 3, y % 2 ? 'H' : 'K'); pinta(g, y, 2, 'K', '.'); }
  }
  return g.map((l) => l.join(''));
}

export function comBarba(grade: string[], barba: BarbaDaLoja | undefined, pose: Pose): string[] {
  const f = familia(pose);
  if (!barba || f === 'OUTRA' || f === 'COSTAS') return grade;
  const g = grade.map((l) => [...l]);
  // De frente, a boca fica na linha 5 e o queixo na 6; de lado, o rosto vai para a direita.
  const [boca, queixo] = f === 'FRENTE' ? [[4, 5, 6, 7], [4, 5, 6, 7]] : [[8, 9], [5, 6, 7]];
  if (barba === 'BIGODE') for (const x of boca) pinta(g, 5, x, 'H', 'S');
  if (barba === 'CAVANHAQUE') for (const x of f === 'FRENTE' ? [5, 6] : [6, 7]) pinta(g, 6, x, 'H', 'S');
  if (barba === 'CHEIA') {
    for (const x of queixo) pinta(g, 6, x, 'H', 'S');
    if (f === 'FRENTE') { pinta(g, 5, 3, 'H', 'S'); pinta(g, 5, 8, 'H', 'S'); pinta(g, 4, 3, 'H', 'S'); pinta(g, 4, 8, 'H', 'S'); }
    else { pinta(g, 5, 5, 'H', 'S'); pinta(g, 5, 6, 'H', 'S'); }
  }
  // T4 (ADR-0154): costeleta na cor do cabelo; barba por fazer numa sombra da pele (h).
  if (barba === 'COSTELETA') {
    if (f === 'FRENTE') for (const y of [3, 4, 5]) { pinta(g, y, 3, 'H', 'S'); pinta(g, y, 8, 'H', 'S'); }
    else for (const y of [3, 4, 5]) pinta(g, y, 5, 'H', 'S');
  }
  if (barba === 'POR_FAZER') {
    if (f === 'FRENTE') { for (let x = 3; x <= 8; x++) pinta(g, 5, x, 'h', 'S'); for (let x = 4; x <= 7; x++) pinta(g, 6, x, 'h', 'S'); }
    else { for (let x = 6; x <= 10; x++) pinta(g, 5, x, 'h', 'S'); for (let x = 5; x <= 7; x++) pinta(g, 6, x, 'h', 'S'); }
  }
  return g.map((l) => l.join(''));
}

/**
 * Quadro da comemoração de gol da Loja (ADR-0101), com f de 0 a 1 ao longo de cerca de 1 s:
 * a pose, o giro (radianos), o pulo (pixels do boneco) e se espelha. O deslocamento no campo
 * continua sendo o da corrida de comemoração.
 */
export function quadroDaComemoracao(c: ComemoracaoDaLoja, f: number, time?: TimeId): { pose: Pose; angulo: number; pulo: number; espelhar: boolean; efeito?: QuadroDoBicho } {
  const x = Math.min(1, Math.max(0, f));
  switch (c) {
    case 'CORACAO':
    case 'SILENCIO':
    case 'CONTINENCIA':
    case 'ARQUEIRO': {
      // T4 (ADR-0155): 4 quadros, o último segura até o fim.
      const i = x < 0.15 ? 0 : x < 0.35 ? 1 : x < 0.65 ? 2 : 3;
      return { pose: `T4_${c}_${i}`, angulo: 0, pulo: 0, espelhar: false };
    }
    case 'PRESENTE': {
      // Abrir presente (Natal): caixa no chão, chacoalha, a tampa voa e a taça sobe com confete.
      const i = x < 0.15 ? 0 : x < 0.3 ? 1 : x < 0.5 ? 2 : 3;
      return { pose: `T4_PRESENTE_${i}`, angulo: 0, pulo: 0, espelhar: false, efeito: QUADROS_DO_PRESENTE[i]! };
    }
    case 'SURFE':
    case 'SELFIE':
    case 'FRIO':
    case 'MEDITACAO':
    case 'TROVAO':
    case 'ROBO':
    case 'BOXE':
    case 'PEIXINHO': {
      // T5 (ADR-0194 e ADR-0229): 6 quadros; o surfe e a meditação sobem, e o frio treme (gradeDoBoneco).
      const i = Math.min(5, Math.floor(x * 6));
      const q = QUADROS_DA_T5[c][i]!;
      return { pose: `T4_${c}_${i}`, angulo: 0, pulo: q.pulo ?? 0, espelhar: false, efeito: q };
    }
    case 'BICHO': {
      // Imitar o bicho (ADR-0155): o gesto do Time de quem marcou, com o efeito em volta. Sem Time
      // (ou sem gesto) comemora de braços para cima.
      const quadros = time ? QUADROS_DO_BICHO[time] : undefined;
      if (!quadros) return { pose: 'FRENTE_COMEMORA', angulo: 0, pulo: 0, espelhar: false };
      const i = x < 0.2 ? 0 : x < 0.45 ? 1 : 2;
      // O pulinho do Sagui e o salto do Boto sobem de verdade.
      const pulo = (time === 'SAG' || time === 'BOT') && i > 0 ? Math.abs(Math.sin(x * Math.PI * 6)) * (time === 'BOT' ? 6 : 2) : 0;
      return { pose: `T4_BICHO_${time}_${i}`, angulo: 0, pulo, espelhar: false, efeito: quadros[i]! };
    }
    case 'AVIAOZINHO':
      // Braços abertos, balançando as asas.
      return { pose: 'FRENTE_AVIAO', angulo: Math.sin(x * Math.PI * 4) * 0.25, pulo: Math.abs(Math.sin(x * Math.PI * 4)) * 1, espelhar: false };
    case 'MORTAL': {
      // Agacha, pula grupado girando para trás em passos de 90° (giro liso borra o pixel), cai
      // agachado e levanta de braços para cima.
      if (x < 0.12) return { pose: 'AGACHADO', angulo: 0, pulo: 0, espelhar: false };
      if (x < 0.8) {
        const voo = (x - 0.12) / 0.68;
        const passo = Math.min(3, Math.floor(voo * 4));
        return { pose: 'GRUPADO', angulo: -passo * (Math.PI / 2), pulo: Math.sin(voo * Math.PI) * 12, espelhar: false };
      }
      if (x < 0.9) return { pose: 'AGACHADO', angulo: 0, pulo: 0, espelhar: false };
      return { pose: 'FRENTE_COMEMORA', angulo: 0, pulo: 0, espelhar: false };
    }
    case 'JOELHADA':
      // Cai de joelhos e desliza.
      return { pose: x < 0.2 ? 'FRENTE_CORRE_A' : 'JOELHADA', angulo: 0, pulo: 0, espelhar: false };
    case 'DANCINHA': {
      // Troca de pose e de lado no ritmo, com um pulinho.
      const passo = Math.floor(x * 8);
      return { pose: passo % 2 ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO', angulo: 0, pulo: passo % 2 ? 1 : 0, espelhar: passo % 4 >= 2 };
    }
  }
}

const CONTORNO = '#15110E';
/** Boca do Boneco feminino (ADR-0156). */
export const COR_DA_BOCA = '#B04A4A';
const cache = new Map<string, HTMLCanvasElement | OffscreenCanvas>();

function novoCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Algarismos 3×5 do número da camisa (1 = ponto aceso), em meio pixel do boneco. */
export const ALGARISMOS: Readonly<Record<string, readonly string[]>> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
};

/** Abaixo disso a segunda cor some em cima da camisa, e o número sai em branco ou escuro. */
const CONTRASTE_MINIMO_DO_NUMERO = 90;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Cor do número: a segunda cor do uniforme, ou branco/escuro se ela se confunde com a camisa. */
export function corDoNumero(camisa: string, detalhe: string): string {
  const d = Math.hypot(...rgb(camisa).map((v, i) => v - rgb(detalhe)[i]!));
  return d >= CONTRASTE_MINIMO_DO_NUMERO ? detalhe : contraste(camisa);
}

/** O número só vai nas costas, e só se o dono escolheu um válido (1 a 99). */
export function numeroNasCostas(pose: Pose, numero: number | null | undefined): number | null {
  if (!pose.startsWith('COSTAS_') || numero == null) return null;
  return Number.isInteger(numero) && numero >= 1 && numero <= 99 ? numero : null;
}

/** Com número nas costas, o boneco vem espelhado do sprite() e o número continua legível. */
export function espelharNoSprite(pose: Pose, numero: number | null | undefined, espelhar: boolean): boolean {
  return espelhar && numeroNasCostas(pose, numero) !== null;
}

/**
 * Pontos acesos do número, em meio pixel do boneco (grade 24×32): centrado nas costas,
 * nas linhas 7 a 9 do boneco, onde fica a faixa de detalhe da camisa lisa.
 */
export function pontosDoNumero(numero: number): { x: number; y: number }[] {
  const texto = String(numero);
  const largura = texto.length * 4 - 1;
  const x0 = LARGURA_SPRITE - Math.ceil(largura / 2);
  const y0 = 15;
  const pontos: { x: number; y: number }[] = [];
  [...texto].forEach((a, i) =>
    ALGARISMOS[a]!.forEach((linha, y) => {
      for (let x = 0; x < 3; x++) if (linha[x] === '1') pontos.push({ x: x0 + i * 4 + x, y: y0 + y });
    }),
  );
  return pontos;
}

/** A grade do boneco já vestido (Boneco, penteado, corte, rosto, Itens, chapéu, modelo), antes de espelhar e pintar. */
export function gradeDoBoneco(pose: Pose, v: Visual, comNumero = false): string[] {
  // A joelhada é a comemoração de braços para cima, dois pixels mais baixa e de joelhos: veste
  // tudo como a comemoração e só depois desce e troca as pernas.
  const base = pose === 'JOELHADA' ? 'FRENTE_COMEMORA' : pose === 'AGACHADO' || pose === 'GRUPADO' || pose.startsWith('T4_MEDITACAO') ? 'FRENTE_PARADO' : pose;
  // Quadros da T4: a cabeça só é vestida (corte, barba) quando está no alto da grade, como no boneco de sempre.
  const daT4 = gradeDaT4(base);
  const bruta = daT4 ? [...daT4] : gradeDaPose(base, v.boneco);
  const t5 = quadroDaT5(base);
  const cabecaNoAlto = t5?.cabeca ? t5.cabeca !== 'OUTRA' : !daT4 || daT4[0] === '....KKKK....' || daT4[0] === '....KKKKK...' || base.startsWith('T4_PRESENTE') || /^T4_SELFIE/.test(base);
  const feminino = v.boneco === 'FEMININO';
  let grade = bruta;
  if (cabecaNoAlto) {
    grade = comCorte(comPenteado(bruta, v.corte ? 'CURTO' : v.penteado, base), v.corte, base);
    // O Boneco feminino ganha cílios e boca e não usa a Barba (ADR-0156).
    grade = feminino ? (/^T4_FRIO/.test(base) ? grade : comRostoFeminino(grade, base)) : comBarba(grade, v.barba, base);
  }
  if (cabecaNoAlto) grade = comRosto(grade, v.rosto, base);
  grade = comItens(grade, v.itens, base, v.detalhesDosItens);
  if (v.bracadeira) grade = comBracadeira(grade);
  if (cabecaNoAlto) grade = comChapeu(grade, v.chapeu, base);
  grade = comVestuario(grade, v, base);
  grade = comModelo(grade, v.modelo, base, comNumero);
  if (pose === 'JOELHADA') grade = ['............', '............', ...grade.slice(0, 12), '.KMMKBBKMMK.', '.KKKK..KKKK.'];
  // Agachado: a cabeça e o tronco descem dois pixels e as pernas dobram para os lados.
  // Meditação (T5): sentado de pernas cruzadas, com as mãos nos joelhos.
  if (pose.startsWith('T4_MEDITACAO')) {
    // Olhos fechados: no lugar das pupilas, a pele mais escura.
    if (!v.rosto) grade = grade.map((l, y) => (y === 4 ? [...l].map((c, x) => (c === 'K' && (x === 4 || x === 7) ? 'h' : c)).join('') : l));
    grade = [...Array.from({ length: 3 }, () => '............'), ...grade.slice(0, 10), ...PERNAS_DA_MEDITACAO];
  }
  // Gestos reais (T5, ADR-0229): depois de vestido, a cabeça vai para trás ou o boneco desce.
  if (t5?.inclina) grade = grade.map((l, y) => (y < 7 ? l.slice(t5.inclina) + '.'.repeat(t5.inclina!) : l));
  if (t5?.desce) grade = [...Array.from({ length: t5.desce }, () => '............'), ...grade.slice(0, 16 - t5.desce)];
  // Que frio! (T5): o corpo inteiro treme um pixel para cada lado.
  if (/^T4_FRIO_[135]$/.test(pose)) grade = grade.map((l) => `.${l.slice(0, 11)}`);
  if (pose === 'AGACHADO') grade = ['............', '............', ...grade.slice(0, 12), '..KMMKKMMK..', '..KKKKKKKK..'];
  // Grupado: a cabeça e, logo abaixo, os joelhos no peito com as mãos segurando. Fica no meio
  // da grade, para girar em volta do próprio centro.
  if (pose === 'GRUPADO')
    grade = [
      '............',
      '............',
      ...grade.slice(0, 7),
      '.KKCCCCCCKK.',
      '.KSMMKKMMSK.',
      '.KCMMKKMMCK.',
      '..KKBBBBKK..',
      '...KPPPPK...'.replace(/P/g, grade[15]!.includes('P') ? 'P' : 'K'),
      '............',
      '............',
    ];
  return grade;
}

/**
 * `espelhado` vira o boneco já no desenho, para quem corre para a esquerda sem inverter o
 * número (quem desenha não espelha o canvas nesse caso; veja precisaEspelharNoDesenho).
 */
export function sprite(pose: Pose, v: Visual, espelhado = false): HTMLCanvasElement | OffscreenCanvas {
  const numero = numeroNasCostas(pose, v.numero);
  const k = `${pose}|${v.camisa}|${v.detalhe}|${v.calcao}|${v.meiao}|${v.pele}|${v.cabelo}|${v.penteado ?? ''}|${numero ?? ''}|${espelhado ? 'E' : ''}|${v.itens ? Object.entries(v.itens).map((e) => e.join(':')).join(',') : ''}|${v.detalhesDosItens ? Object.entries(v.detalhesDosItens).map((e) => e.join(':')).join(',') : ''}|${v.corte ?? ''}|${v.barba ?? ''}|${v.bracadeira ? 'Y' : ''}|${v.chapeu ?? ''}|${v.meiaoArriado ? 'A' : ''}${v.cordao ? 'O' : ''}${v.calca ? 'L' : ''}|${v.modelo ?? ''}|${v.boneco ?? ''}|${v.rosto ?? ''}`;
  const pronto = cache.get(k);
  if (pronto) return pronto;
  let grade = gradeDoBoneco(pose, v, numero !== null);
  if (espelhado) grade = grade.map((l) => [...l].reverse().join(''));
  // Com número, a faixa de detalhe das costas sai e o boneco é pintado em dobro (meio pixel
  // para o número caber). Quem desenha sempre passa o tamanho final, então nada mais muda.
  const passo = numero === null ? 1 : 2;
  if (numero !== null && (!v.modelo || v.modelo === 'CLASSICA')) grade = grade.map((l) => l.replace(/c/g, 'C'));
  const c = novoCanvas(LARGURA_SPRITE * passo, ALTURA_SPRITE * passo);
  const g = c.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  const cores: Record<string, string> = {
    K: CONTORNO, H: v.cabelo, S: v.pele, C: v.camisa, c: v.detalhe, B: v.calcao, M: v.meiao, L: v.detalhe,
    P: v.itens?.CHUTEIRA ?? CONTORNO, W: v.itens?.MUNHEQUEIRA ?? v.pele, F: v.itens?.FAIXA ?? v.cabelo, f: v.detalhesDosItens?.FAIXA ?? v.itens?.FAIXA ?? v.cabelo, G: v.itens?.LUVA ?? v.pele, ...COR_DO_GORRO, o: '#F08A1C', t: '#8B5A2B', w: '#F2F2EE', Q: v.detalhesDosItens?.CHUTEIRA ?? CONTORNO, g: v.detalhesDosItens?.LUVA ?? v.pele, V: v.itens?.MANGA ?? v.pele, O: '#E7B73C', h: escurecerPele(v.pele), Z: v.camisa, z: v.detalhe, u: COR_DA_BOCA, X: '#D8C08A', x: '#A8552F', j: '#101418', J: '#3B4F63', Y: corDaBracadeira(v.camisa),
  };
  grade.forEach((linha, y) => {
    for (let x = 0; x < linha.length; x++) {
      const cor = cores[linha[x]!];
      if (!cor) continue;
      g.fillStyle = cor;
      g.fillRect(x * passo, y * passo, passo, passo);
    }
  });
  if (numero !== null) {
    g.fillStyle = corDoNumero(v.camisa, v.detalhe);
    for (const p of pontosDoNumero(numero)) g.fillRect(p.x, p.y, 1, 1);
  }
  cache.set(k, c);
  return c;
}

/**
 * Escolhe pose, direção e espelhamento a partir do movimento e da ação do Jogador.
 * `fase` alterna os quadros da corrida.
 */
export function escolherPose(acao: AcaoJogador, vel: { x: number; y: number }, olhar: { x: number; y: number }, fase: number, rumo?: { x: number; y: number }): { pose: Pose; espelhar: boolean; pulo: number } {
  const andando = Math.hypot(vel.x, vel.y) > 0.0016;
  const ref = rumo ?? (andando ? vel : olhar);
  const lateral = Math.abs(ref.x) > Math.abs(ref.y) * 1.1;
  const direcao: Direcao = lateral ? 'LADO' : ref.y < 0 ? 'COSTAS' : 'FRENTE';
  const espelhar = ref.x < 0;

  switch (acao) {
    case 'COMEMORANDO':
      return { pose: 'FRENTE_COMEMORA', espelhar: false, pulo: fase % 2 === 0 ? 3 : 0 };
    case 'ARREMESSO':
      // Lateral: as duas mãos para cima, segurando a bola.
      return { pose: 'FRENTE_COMEMORA', espelhar: false, pulo: 0 };
    case 'MERGULHO':
    case 'CARRINHO':
      return { pose: 'MERGULHO', espelhar, pulo: acao === 'MERGULHO' ? 2 : 0 };
    case 'CHUTE':
    case 'PASSE':
      return { pose: 'LADO_CHUTE', espelhar, pulo: 0 };
    case 'CABECEIO':
      return { pose: direcao === 'COSTAS' ? 'COSTAS_PARADO' : direcao === 'LADO' ? 'LADO_PARADO' : 'FRENTE_PARADO', espelhar, pulo: 4 };
    default: {
      if (!andando) return { pose: `${direcao}_PARADO` as Pose, espelhar, pulo: 0 };
      const quadro = fase % 4;
      const sufixo = quadro === 0 ? 'CORRE_A' : quadro === 2 ? 'CORRE_B' : 'PARADO';
      return { pose: `${direcao}_${sufixo}` as Pose, espelhar, pulo: quadro % 2 === 1 ? 1 : 0 };
    }
  }
}

/**
 * Passos por segundo de Ao Vivo na T5 (ADR-0213), pela velocidade na tela (pixels lógicos por
 * segundo de Ao Vivo): trote, corrida e disparada. Em degraus, para o passo não pular a cada quadro.
 */
export function passosPorSegundo(velocidadeNaTela: number): number {
  return velocidadeNaTela < 25 ? 3 : velocidadeNaTela < 50 ? 4 : 5.5;
}

/** Tempo do chute da T5 pelo progresso da ação: perna atrás, toque, perna no alto. */
export function tempoDoChute(progresso: number): 'LADO_CHUTE_PREPARA' | 'LADO_CHUTE' | 'LADO_CHUTE_SEGUE' {
  return progresso < 0.3 ? 'LADO_CHUTE_PREPARA' : progresso < 0.6 ? 'LADO_CHUTE' : 'LADO_CHUTE_SEGUE';
}

/** Abaixo disto (px lógicos por s de Ao Vivo) o Jogador anda olhando a bola, mesmo de costas para onde vai. */
export const AJUSTE_OLHANDO_A_BOLA = 30;
/** Recuando (indo para longe da bola) abaixo disto, também segue de frente para a bola. */
export const RECUO_OLHANDO_A_BOLA = 75;

/**
 * Para onde o boneco da T5 está virado: devagar, ou recuando sem pressa, olha a bola (anda de
 * costas, como no jogo de verdade); correndo de verdade, olha para onde vai. Evita o boneco virar
 * de costas por um instante quando só ajusta a posição (no começo da jogada, por exemplo).
 */
export function rumoDaT5(vel: { x: number; y: number }, olhar: { x: number; y: number }, velocidadeNaTela: number): { x: number; y: number } {
  const recuando = vel.x * olhar.x + vel.y * olhar.y < 0;
  return velocidadeNaTela < AJUSTE_OLHANDO_A_BOLA || (recuando && velocidadeNaTela < RECUO_OLHANDO_A_BOLA) ? olhar : vel;
}

/** Fases (de 0 a 1 da ação) de cada animação de 3 tempos da T5. */
const FASES = { CABECEIO: [0.2, 0.45, 0.62, 0.85], MERGULHO: [0.18, 0.72], CARRINHO: [0.15] } as const;
/** Altura máxima do salto do cabeceio e do voo do goleiro (pixels do boneco). */
export const SALTO_DO_CABECEIO = 8;
export const VOO_DO_GOLEIRO = 7;

/**
 * Pose da T5 (ADR-0213). `passo` é a fase contínua da corrida, em passos (cada passo = 2 quadros:
 * perna à frente e passagem); `velocidadeNaTela` escolhe a disparada e o rumo do boneco.
 */
export function escolherPoseT5(
  acao: AcaoJogador,
  vel: { x: number; y: number },
  olhar: { x: number; y: number },
  passo: number,
  progresso?: number,
  o: { velocidadeNaTela?: number; goleiro?: boolean } = {},
): { pose: Pose; espelhar: boolean; pulo: number } {
  const tela = o.velocidadeNaTela ?? 0;
  const lado = (ref: { x: number; y: number }) => ref.x < 0;
  if ((acao === 'CHUTE' || acao === 'PASSE') && progresso !== undefined) {
    const { espelhar } = escolherPose(acao, vel, olhar, 0);
    return { pose: tempoDoChute(progresso), espelhar, pulo: 0 };
  }
  if (acao === 'CABECEIO' && progresso !== undefined) {
    // Agacha, sobe esticado, arqueia no toque, desce e cai agachado; sempre de lado, virado para a bola.
    const [agacha, toca, solta, desce] = FASES.CABECEIO;
    const espelhar = lado(olhar);
    if (progresso < agacha || progresso >= desce) return { pose: 'LADO_CABECEIO_AGACHA', espelhar, pulo: -2 };
    const u = (progresso - agacha) / (desce - agacha);
    const pulo = Math.round(SALTO_DO_CABECEIO * Math.sin(Math.PI * u));
    return { pose: progresso >= toca && progresso < solta ? 'LADO_CABECEIO_TOCA' : 'LADO_CABECEIO_SALTO', espelhar, pulo };
  }
  if (acao === 'MERGULHO' && progresso !== undefined) {
    // Goleiro: base, voo em arco e queda no chão. Quem cai na falta vai direto ao chão.
    const [base, chao] = FASES.MERGULHO;
    const { espelhar } = escolherPose(acao, vel, olhar, 0);
    // Base: abaixado (2 px abaixo); no chão, o mergulho deitado na grama (2 px abaixo do voo de sempre).
    if (o.goleiro && progresso < base) return { pose: 'FRENTE_GOLEIRO_BASE', espelhar: false, pulo: -2 };
    if (progresso >= chao || !o.goleiro) return { pose: 'MERGULHO', espelhar, pulo: -2 };
    const u = (progresso - base) / (chao - base);
    return { pose: 'MERGULHO', espelhar, pulo: Math.round(VOO_DO_GOLEIRO * Math.sin(Math.PI * u)) };
  }
  if (acao === 'CARRINHO' && progresso !== undefined) {
    // Chega correndo e se joga: o resto da ação é o deslize.
    const espelhar = lado(Math.hypot(vel.x, vel.y) > 0.0016 ? vel : olhar);
    return { pose: progresso < FASES.CARRINHO[0] ? 'LADO_DISPARA_A' : 'CARRINHO', espelhar, pulo: 0 };
  }
  const quadro = ((Math.floor(passo * 2) % 4) + 4) % 4;
  const rumo = rumoDaT5(vel, olhar, tela);
  const base = escolherPose(acao, vel, olhar, quadro, rumo);
  // Disparada: quadros próprios de lado e o corpo subindo mais na passagem.
  if (acao === 'CORRENDO' && tela >= 50) {
    if (base.pose.startsWith('LADO_')) return { pose: quadro % 2 === 0 ? 'LADO_DISPARA_A' : 'LADO_DISPARA_B', espelhar: base.espelhar, pulo: quadro % 2 === 1 ? 2 : 0 };
    return { ...base, pulo: quadro % 2 === 1 ? 2 : 0 };
  }
  return base;
}

/** Pixel (coluna, linha) da mão levantada na pose FRENTE_APITO: onde o cartão aparece. */
export const MAO_DO_APITO = { x: 10, y: 0 } as const;

export const TODAS_AS_POSES = Object.keys(POSES) as Pose[];
