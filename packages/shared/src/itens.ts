/**
 * Itens da Loja (ADR-0087 e ADR-0101): peças visuais compradas com Moedas. Cada Item ocupa
 * um Encaixe do boneco (só um equipado por Encaixe), é do Jogador para sempre e pode ser
 * trocado sem pagar de novo. A primeira fase da T3 traz a Chuteira colorida e os Acessórios.
 */

export type EncaixeDoJogador = 'CHUTEIRA' | 'MUNHEQUEIRA' | 'FAIXA' | 'LUVA' | 'CORTE' | 'BARBA' | 'COMEMORACAO' | 'CHAPEU' | 'TINTA' | 'MANGA' | 'MEIAO' | 'CORDAO' | 'CALCA' | 'RASTRO' | 'ROSTO';
/** Loja do Técnico (ADR-0111): o boneco à beira do campo tem os seus próprios Encaixes. */
export type EncaixeDoTecnico = 'BONE' | 'OCULOS' | 'PRANCHETA' | 'APITO' | 'ROUPA' | 'MAO' | 'BEIRA';
export type Encaixe = EncaixeDoJogador | EncaixeDoTecnico;
export const ENCAIXES_DO_JOGADOR: readonly EncaixeDoJogador[] = ['CHUTEIRA', 'MUNHEQUEIRA', 'FAIXA', 'LUVA', 'CORTE', 'BARBA', 'COMEMORACAO', 'CHAPEU', 'TINTA', 'MANGA', 'MEIAO', 'CORDAO', 'CALCA', 'RASTRO', 'ROSTO'];
export const ENCAIXES_DO_TECNICO: readonly EncaixeDoTecnico[] = ['BONE', 'OCULOS', 'PRANCHETA', 'APITO', 'ROUPA', 'MAO', 'BEIRA'];
export const ENCAIXES: readonly Encaixe[] = [...ENCAIXES_DO_JOGADOR, ...ENCAIXES_DO_TECNICO];
/** Encaixes de cor (o Item pinta uma parte do boneco); os outros mudam o desenho. */
export const ENCAIXES_DE_COR: readonly Encaixe[] = ['CHUTEIRA', 'MUNHEQUEIRA', 'FAIXA', 'LUVA', 'TINTA', 'MANGA'];
export const NOME_DO_ENCAIXE: Record<Encaixe, string> = {
  CHUTEIRA: 'Chuteira',
  MUNHEQUEIRA: 'Munhequeira',
  FAIXA: 'Faixa na cabeça',
  LUVA: 'Luva do goleiro',
  CORTE: 'Penteado',
  BARBA: 'Barba',
  COMEMORACAO: 'Comemoração de gol',
  CHAPEU: 'Chapéu',
  TINTA: 'Cabelo pintado',
  MANGA: 'Segunda pele',
  MEIAO: 'Meião',
  CORDAO: 'Cordão',
  CALCA: 'Calça do goleiro',
  RASTRO: 'Rastro do chute',
  ROSTO: 'Rosto',
  BONE: 'Boné',
  OCULOS: 'Óculos',
  PRANCHETA: 'Prancheta',
  APITO: 'Apito',
  ROUPA: 'Roupa',
  MAO: 'Na mão',
  BEIRA: 'Na beira do campo',
};

/** Épico (ADR-0155): o Rastro de fogo, os Itens de Conquista e, na T5, as comemorações do futebol de verdade (ADR-0194). */
export type Raridade = 'BASICO' | 'RARO' | 'EPICO';
export const PRECO_DO_ITEM: Record<Raridade, number> = { BASICO: 20, RARO: 100, EPICO: 200 };

export interface Item {
  codigo: string;
  encaixe: Encaixe;
  nome: string;
  cor: string;
  raridade: Raridade;
  /**
   * Fase em que o Item entra na Loja, contada desde a T3 (ADR-0154): 1 e 2 na T3 (abertura e
   * Rodada 4), 3 e 4 na T4, e assim por diante.
   */
  fase: number;
  /** Última fase em que o Item é vendido (a Faixa da T4 só na T4). Quem comprou usa para sempre. */
  ateFase?: number;
  /** Só o goleiro compra e usa (além da Luva e da Calça, que já são do goleiro pelo Encaixe). */
  soGoleiro?: true;
  /** Item de Conquista (ADR-0155): só compra quem já tem a Conquista com esse código. */
  conquista?: string;
  /** Itens de desenho (corte, barba, comemoração): qual. A `cor` é só a da amostra na Loja. */
  estilo?: string;
  /** Segunda cor, no centro da peça (a folha verde da Faixa da Mata, ADR-0108). */
  detalhe?: string;
  /** Item exclusivo (ADR-0108): não está à venda; só aparece na Loja para quem já é dono. */
  exclusivo?: 'APOIADOR';
  /** Item do boneco do Técnico (ADR-0111): só o Técnico compra e usa. */
  tecnico?: true;
  /** Item de época (ADR-0150): só à venda nesse mês (1 a 12, horário de Brasília). Quem comprou usa o ano todo. */
  mes?: number;
}

const CORES_BASICAS: readonly [string, string][] = [
  ['PRETA', '#1E1E1E'],
  ['BRANCA', '#F2F2EE'],
  ['VERMELHA', '#D8322A'],
  ['AZUL', '#2F6FE0'],
  ['VERDE', '#7BD43A'],
  ['LARANJA', '#F08A1C'],
  ['ROSA', '#F06AB0'],
];
const NOME_DA_COR: Record<string, string> = {
  PRETA: 'preta', BRANCA: 'branca', VERMELHA: 'vermelha', AZUL: 'azul', VERDE: 'verde-limão', LARANJA: 'laranja', ROSA: 'rosa', DOURADA: 'dourada',
};
const DOURADO = '#E7B73C';
/** O nome do Encaixe é feminino (chuteira, munhequeira, faixa, luva): a cor concorda com ele. */
const nomeDoItem = (encaixe: Encaixe, cor: string) => `${NOME_DO_ENCAIXE[encaixe]} ${NOME_DA_COR[cor]}`;

// As cores da T3: só os quatro Encaixes de cor da abertura (Tinta e Manga têm as suas, ADR-0154).
const ITENS_DE_COR: readonly Item[] = (['CHUTEIRA', 'MUNHEQUEIRA', 'FAIXA', 'LUVA'] as const).flatMap((encaixe) => [
  ...CORES_BASICAS.map(([cor, hex]): Item => ({ codigo: `${encaixe}_${cor}`, encaixe, nome: nomeDoItem(encaixe, cor), cor: hex, raridade: 'BASICO', fase: 1 })),
  { codigo: `${encaixe}_DOURADA`, encaixe, nome: nomeDoItem(encaixe, 'DOURADA'), cor: DOURADO, raridade: 'RARO', fase: 1 } as Item,
]);
/** Segunda fase (ADR-0101): cortes e barbas básicos, comemorações raras. */
export type CorteDaLoja = 'LONGO' | 'RASPADO' | 'TRANCAS' | 'TOPETE' | CorteDaT4;
export type BarbaDaLoja = 'BIGODE' | 'CAVANHAQUE' | 'CHEIA' | BarbaDaT4;
export type ComemoracaoDaLoja = 'AVIAOZINHO' | 'MORTAL' | 'JOELHADA' | 'DANCINHA' | 'CORACAO' | 'SILENCIO' | 'CONTINENCIA' | 'ARQUEIRO' | 'PRESENTE' | 'BICHO' | 'SURFE' | 'SELFIE' | 'FRIO' | 'MEDITACAO' | 'TROVAO' | 'ROBO' | 'BOXE' | 'PEIXINHO';
const deDesenho = (encaixe: Encaixe, estilo: string, nome: string, raridade: Raridade): Item => ({
  codigo: `${encaixe}_${estilo}`,
  encaixe,
  nome,
  cor: raridade === 'RARO' ? DOURADO : '#4A2E19',
  raridade,
  fase: 2,
  estilo,
});
const ITENS_DE_DESENHO: readonly Item[] = [
  deDesenho('CORTE', 'LONGO', 'Cabelo longo', 'BASICO'),
  deDesenho('CORTE', 'RASPADO', 'Raspado', 'BASICO'),
  deDesenho('CORTE', 'TRANCAS', 'Tranças', 'BASICO'),
  deDesenho('CORTE', 'TOPETE', 'Topete', 'BASICO'),
  deDesenho('BARBA', 'BIGODE', 'Bigode', 'BASICO'),
  deDesenho('BARBA', 'CAVANHAQUE', 'Cavanhaque', 'BASICO'),
  deDesenho('BARBA', 'CHEIA', 'Barba cheia', 'BASICO'),
  deDesenho('COMEMORACAO', 'AVIAOZINHO', 'Aviãozinho', 'RARO'),
  deDesenho('COMEMORACAO', 'MORTAL', 'Mortal', 'RARO'),
  deDesenho('COMEMORACAO', 'JOELHADA', 'Joelhada', 'RARO'),
  deDesenho('COMEMORACAO', 'DANCINHA', 'Dancinha', 'RARO'),
];
/**
 * Item de Apoiador (ADR-0108, ADR-0168): de quem somou R$ 30 em Apoios por Pix numa Temporada. Faixa dourada com a
 * folha verde-mata no centro, para não confundir com a Faixa dourada da Loja. Fora da venda e
 * sem preço em Moedas. Sai com a segunda fase da Loja (Rodada 4 da T3).
 */
export const ITEM_DE_APOIADOR: Item = {
  codigo: 'FAIXA_DA_MATA',
  encaixe: 'FAIXA',
  nome: 'Faixa da Mata',
  cor: DOURADO,
  detalhe: '#1F7A3A',
  raridade: 'RARO',
  fase: 2,
  exclusivo: 'APOIADOR',
};
/**
 * Loja do Técnico (ADR-0111), junto da segunda fase: o boné sai na cor do Time; os outros têm a
 * cor da própria peça. O Terno troca o agasalho do Time.
 */
const doTecnico = (encaixe: EncaixeDoTecnico, estilo: string, nome: string, cor: string, raridade: Raridade = 'BASICO'): Item => ({
  codigo: `${encaixe}_${estilo}`,
  encaixe,
  nome,
  cor,
  raridade,
  fase: 2,
  estilo,
  tecnico: true,
});
export const ITENS_DO_TECNICO: readonly Item[] = [
  doTecnico('BONE', 'DO_TIME', 'Boné do Time', '#2F6FE0'),
  doTecnico('OCULOS', 'ESCUROS', 'Óculos escuros', '#1E1E1E'),
  doTecnico('PRANCHETA', 'TATICA', 'Prancheta', '#A0703C'),
  doTecnico('APITO', 'NO_PESCOCO', 'Apito no pescoço', '#C8CCD2'),
  doTecnico('ROUPA', 'TERNO', 'Terno', '#2B2F3A', 'RARO'),
];
/**
 * Gorro de Natal (ADR-0150): Item de época, à venda só em dezembro, básico. O do Jogador vai no
 * Encaixe Chapéu (cobre o alto da cabeça e a Faixa); o do Técnico vai no lugar do Boné e, como
 * toda a Loja do Técnico, só abre na segunda fase.
 */
export type ChapeuDaLoja = 'GORRO_NATAL' | 'BONE_GOLEIRO' | 'PESCADOR' | 'COROA';
const GORRO = { nome: 'Gorro de Natal', cor: '#D8322A', detalhe: '#F2F2EE', raridade: 'BASICO', fase: 1, estilo: 'GORRO_NATAL', mes: 12 } as const;
export const ITENS_DE_EPOCA: readonly Item[] = [
  { codigo: 'COMEMORACAO_PRESENTE', encaixe: 'COMEMORACAO', nome: 'Abrir presente', cor: '#D8322A', detalhe: '#F2F2EE', raridade: 'RARO', fase: 3, estilo: 'PRESENTE', mes: 12 },
  { codigo: 'CHAPEU_GORRO_NATAL', encaixe: 'CHAPEU', ...GORRO },
  { codigo: 'BONE_GORRO_NATAL', encaixe: 'BONE', ...GORRO, fase: 2, tecnico: true },
];

/** Mês de agora no horário de Brasília (1 a 12). */
export const mesDeBrasilia = (agora: Date): number => new Date(agora.getTime() - 3 * 3600_000).getUTCMonth() + 1;
/** O Item está à venda neste mês? Os de época só no mês deles; os outros sempre. */
export const aVendaNoMes = (item: Item, agora: Date): boolean => item.mes === undefined || item.mes === mesDeBrasilia(agora);

/**
 * Abertura da T4 (ADR-0154, fase 3): cabelo pintado, cortes, barbas, meião arriado, segunda pele,
 * cordão, chuteira bicolor, Faixa da T4, Itens do goleiro e do Técnico.
 */
export type CorteDaT4 = 'MOICANO' | 'BLACK_POWER' | 'COQUE' | 'MULLET' | 'DREADS';
export type BarbaDaT4 = 'COSTELETA' | 'POR_FAZER';
const T4 = 3;
const daT4 = (encaixe: Encaixe, estilo: string, nome: string, cor: string, raridade: Raridade = 'BASICO', extra: Partial<Item> = {}): Item => ({ codigo: `${encaixe}_${estilo}`, encaixe, nome, cor, raridade, fase: T4, estilo, ...extra });
const TINTAS: readonly [string, string, string][] = [['PLATINADO', 'platinado', '#E8E2C8'], ['VERMELHO', 'vermelho', '#C8302A'], ['AZUL', 'azul', '#2F6FE0'], ['VERDE', 'verde', '#7BD43A'], ['ROSA', 'rosa', '#F06AB0']];
export const ITENS_DA_T4: readonly Item[] = [
  ...TINTAS.map(([e, n, c]) => daT4('TINTA', e, `Cabelo ${n}`, c)),
  daT4('CORTE', 'MOICANO', 'Moicano', '#4A2E19'),
  daT4('CORTE', 'BLACK_POWER', 'Black power', '#4A2E19'),
  daT4('CORTE', 'COQUE', 'Coque', '#4A2E19'),
  daT4('CORTE', 'MULLET', 'Mullet', '#4A2E19'),
  daT4('CORTE', 'DREADS', 'Dreads', '#4A2E19'),
  daT4('BARBA', 'COSTELETA', 'Costeleta', '#4A2E19'),
  daT4('BARBA', 'POR_FAZER', 'Barba por fazer', '#6E4630'),
  daT4('MEIAO', 'ARRIADO', 'Meião arriado', '#F2EFE6'),
  ...CORES_BASICAS.map(([cor, hex]) => daT4('MANGA', cor, `Segunda pele ${NOME_DA_COR[cor]}`, hex)),
  daT4('CORDAO', 'OURO', 'Cordão de ouro', DOURADO, 'RARO'),
  daT4('CHUTEIRA', 'BICOLOR_ROSA', 'Chuteira rosa e preta', '#F06AB0', 'RARO', { detalhe: '#1E1E1E' }),
  daT4('CHUTEIRA', 'BICOLOR_AZUL', 'Chuteira azul e branca', '#2F6FE0', 'RARO', { detalhe: '#F2F2EE' }),
  daT4('CHUTEIRA', 'BICOLOR_LARANJA', 'Chuteira laranja e preta', '#F08A1C', 'RARO', { detalhe: '#1E1E1E' }),
  daT4('FAIXA', 'T4', 'Faixa da T4', '#1B2A55', 'BASICO', { detalhe: DOURADO, ateFase: 4 }),
  daT4('CALCA', 'COMPRIDA', 'Calça de goleiro', '#2B2B2B'),
  daT4('CHAPEU', 'BONE_GOLEIRO', 'Boné de goleiro', '#1E1E1E', 'BASICO', { soGoleiro: true }),
  daT4('LUVA', 'BICOLOR_ROSA', 'Luva rosa e preta', '#F06AB0', 'RARO', { detalhe: '#1E1E1E' }),
  daT4('LUVA', 'BICOLOR_AZUL', 'Luva azul e branca', '#2F6FE0', 'RARO', { detalhe: '#F2F2EE' }),
  daT4('BONE', 'PALHA', 'Chapéu de palha', '#E2C46A', 'BASICO', { tecnico: true }),
  daT4('BONE', 'VISEIRA', 'Viseira', '#F2EFE6', 'BASICO', { tecnico: true }),
  daT4('ROUPA', 'RETRO', 'Agasalho retrô', '#F2EFE6', 'BASICO', { tecnico: true }),
  daT4('MAO', 'CAFE', 'Garrafa de café', '#C8CCD2', 'BASICO', { tecnico: true }),
  daT4('MAO', 'MEGAFONE', 'Megafone', '#F2EFE6', 'RARO', { tecnico: true }),
];

/**
 * Segunda fase da T4 (ADR-0155, fase 4, Rodada 4): comemorações novas (raras), o Rastro de fogo e
 * os Itens de Conquista (épicos).
 */
const T4_2 = 4;
const daT42 = (encaixe: Encaixe, estilo: string, nome: string, cor: string, raridade: Raridade, extra: Partial<Item> = {}): Item => ({ codigo: `${encaixe}_${estilo}`, encaixe, nome, cor, raridade, fase: T4_2, estilo, ...extra });
export const ITENS_DA_T4_2: readonly Item[] = [
  daT42('COMEMORACAO', 'CORACAO', 'Coraçãozinho', DOURADO, 'RARO'),
  daT42('COMEMORACAO', 'SILENCIO', 'Pedir silêncio', DOURADO, 'RARO'),
  daT42('COMEMORACAO', 'CONTINENCIA', 'Continência', DOURADO, 'RARO'),
  daT42('COMEMORACAO', 'ARQUEIRO', 'Arqueiro', DOURADO, 'RARO'),
  daT42('COMEMORACAO', 'BICHO', 'Imitar o bicho', DOURADO, 'RARO'),
  daT42('RASTRO', 'FOGO', 'Rastro de fogo', '#F08A1C', 'EPICO'),
  daT42('CHUTEIRA', 'ARTILHEIRO', 'Chuteira do Artilheiro', DOURADO, 'EPICO', { detalhe: '#1E1E1E', conquista: 'VINTE_GOLS' }),
  daT42('FAIXA', 'CAMPEAO', 'Faixa do Campeão', '#F2F2EE', 'EPICO', { detalhe: DOURADO, conquista: 'PRIMEIRO_TITULO' }),
  daT42('LUVA', 'MURALHA', 'Luva da Muralha', '#8A8F98', 'EPICO', { detalhe: DOURADO, conquista: 'MURALHA' }),
];

/**
 * Abertura da T5 (ADR-0194, fase 5): Itens de verão, só à venda em janeiro, Faixa da T5 e o que o Técnico
 * põe na beira do campo, mais duas comemorações raras (ADR-0229). Segunda fase (6, Rodada 4): duas
 * comemorações raras, quatro épicas e a Coroa, que é Item de Conquista.
 */
export type RostoDaLoja = 'OCULOS' | 'PROTETOR';
export type BeiraDaLoja = 'GUARDA_SOL' | 'COOLER';
const daT5 = (fase: 5 | 6, encaixe: Encaixe, estilo: string, nome: string, cor: string, raridade: Raridade = 'BASICO', extra: Partial<Item> = {}): Item => ({ codigo: `${encaixe}_${estilo}`, encaixe, nome, cor, raridade, fase, estilo, ...extra });
export const ITENS_DA_T5: readonly Item[] = [
  daT5(5, 'ROSTO', 'OCULOS', 'Óculos escuros', '#1E1E1E', 'BASICO', { mes: 1 }),
  daT5(5, 'ROSTO', 'PROTETOR', 'Protetor no nariz', '#F2F2EE', 'BASICO', { mes: 1 }),
  daT5(5, 'CHAPEU', 'PESCADOR', 'Chapéu de pescador', '#D8C08A', 'BASICO', { mes: 1 }),
  daT5(5, 'FAIXA', 'T5', 'Faixa da T5', '#0F8B8D', 'BASICO', { detalhe: '#F2C705', ateFase: 6 }),
  daT5(5, 'BEIRA', 'GUARDA_SOL', 'Guarda-sol', '#D8322A', 'RARO', { tecnico: true }),
  daT5(5, 'BEIRA', 'COOLER', 'Cooler', '#2F6FE0', 'BASICO', { tecnico: true }),
  daT5(5, 'COMEMORACAO', 'BOXE', 'Boxe na bandeirinha', DOURADO, 'RARO'),
  daT5(5, 'COMEMORACAO', 'PEIXINHO', 'Peixinho', DOURADO, 'RARO'),
  daT5(6, 'COMEMORACAO', 'SURFE', 'Surfe', DOURADO, 'RARO'),
  daT5(6, 'COMEMORACAO', 'SELFIE', 'Selfie', DOURADO, 'RARO'),
  daT5(6, 'COMEMORACAO', 'FRIO', 'Que frio!', DOURADO, 'EPICO'),
  daT5(6, 'COMEMORACAO', 'MEDITACAO', 'Meditação', DOURADO, 'EPICO'),
  daT5(6, 'COMEMORACAO', 'TROVAO', 'Pulo do trovão', DOURADO, 'EPICO'),
  daT5(6, 'COMEMORACAO', 'ROBO', 'Robô', DOURADO, 'EPICO'),
  daT5(6, 'CHAPEU', 'COROA', 'Coroa do Colecionador', DOURADO, 'EPICO', { conquista: 'TRES_TITULOS' }),
];

/** O Item está à venda nesta fase da Loja (entrou e ainda não saiu)? */
export const aVendaNaFase = (item: Item, fase: number): boolean => item.fase <= fase && (item.ateFase === undefined || fase <= item.ateFase);

export const ITENS: readonly Item[] = [...ITENS_DE_COR, ...ITENS_DE_DESENHO, ITEM_DE_APOIADOR, ...ITENS_DO_TECNICO, ...ITENS_DE_EPOCA, ...ITENS_DA_T4, ...ITENS_DA_T4_2, ...ITENS_DA_T5];
/** Os Itens que a Loja vende (sem os exclusivos). Os do Técnico só aparecem para o Técnico. */
export const ITENS_A_VENDA: readonly Item[] = ITENS.filter((i) => !i.exclusivo);
export const ITEM_POR_CODIGO: ReadonlyMap<string, Item> = new Map(ITENS.map((i) => [i.codigo, i]));

/** Os Itens equipados, um código por Encaixe. A Escalação guarda uma cópia (ADR-0087). */
export type ItensEquipados = Partial<Record<Encaixe, string>>;

/** Só a Luva depende da Posição: ela aparece só no goleiro. */
export const ENCAIXE_SO_DO_GOLEIRO: Encaixe = 'LUVA';
/** Encaixes que só o goleiro usa: a Luva e a Calça (ADR-0154). */
export const ENCAIXES_SO_DO_GOLEIRO: readonly Encaixe[] = ['LUVA', 'CALCA'];
/** O Item é só do goleiro (pelo Encaixe ou pelo próprio Item, como o Boné de goleiro)? */
export const itemSoDoGoleiro = (item: Item): boolean => ENCAIXES_SO_DO_GOLEIRO.includes(item.encaixe) || !!item.soGoleiro;

/** Cores dos Itens equipados, prontas para o desenho. Códigos desconhecidos são ignorados. */
export function coresDosItens(itens: ItensEquipados | null | undefined, goleiro: boolean): Partial<Record<Encaixe, string>> {
  const cores: Partial<Record<Encaixe, string>> = {};
  if (!itens) return cores;
  for (const encaixe of ENCAIXES_DE_COR) {
    const item = ITEM_POR_CODIGO.get(itens[encaixe] ?? '');
    if (!item || item.encaixe !== encaixe) continue;
    if (itemSoDoGoleiro(item) && !goleiro) continue;
    cores[encaixe] = item.cor;
  }
  return cores;
}

/** Segundas cores dos Itens equipados (o centro da Faixa da Mata). Códigos desconhecidos são ignorados. */
export function detalhesDosItens(itens: ItensEquipados | null | undefined, goleiro: boolean): Partial<Record<Encaixe, string>> {
  const detalhes: Partial<Record<Encaixe, string>> = {};
  if (!itens) return detalhes;
  for (const encaixe of ENCAIXES_DE_COR) {
    const item = ITEM_POR_CODIGO.get(itens[encaixe] ?? '');
    if (!item?.detalhe || item.encaixe !== encaixe) continue;
    if (itemSoDoGoleiro(item) && !goleiro) continue;
    detalhes[encaixe] = item.detalhe;
  }
  return detalhes;
}

/** Aceita só um código por Encaixe e só Itens que existem. */
export function itensValidos(v: unknown): v is ItensEquipados {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  return Object.entries(v as Record<string, unknown>).every(
    ([encaixe, codigo]) => (ENCAIXES as readonly string[]).includes(encaixe) && typeof codigo === 'string' && ITEM_POR_CODIGO.get(codigo)?.encaixe === encaixe,
  );
}

export interface EstilosDosItens {
  corte?: CorteDaLoja;
  barba?: BarbaDaLoja;
  comemoracao?: ComemoracaoDaLoja;
  chapeu?: ChapeuDaLoja;
  /** T4 (ADR-0154). */
  meiao?: 'ARRIADO';
  cordao?: 'OURO';
  calca?: 'COMPRIDA';
  /** Rastro de fogo (ADR-0224): em todo chute a gol. */
  rastro?: 'FOGO';
  /** T5: óculos escuros ou protetor no nariz. */
  rosto?: RostoDaLoja;
}
/**
 * Os Itens de desenho equipados: o corte (que troca o penteado), a barba, a comemoração, o
 * chapéu e, na T4, o meião arriado, o cordão e a calça. O que é só do goleiro some de quem não é.
 */
export function estilosDosItens(itens: ItensEquipados | null | undefined, goleiro = true): EstilosDosItens {
  const de = (e: Encaixe) => {
    const item = ITEM_POR_CODIGO.get(itens?.[e] ?? '');
    return item && item.encaixe === e && (goleiro || !itemSoDoGoleiro(item)) ? item.estilo : undefined;
  };
  const corte = de('CORTE') as CorteDaLoja | undefined;
  const barba = de('BARBA') as BarbaDaLoja | undefined;
  const comemoracao = de('COMEMORACAO') as ComemoracaoDaLoja | undefined;
  const chapeu = de('CHAPEU') as ChapeuDaLoja | undefined;
  const meiao = de('MEIAO') as EstilosDosItens['meiao'];
  const cordao = de('CORDAO') as EstilosDosItens['cordao'];
  const calca = de('CALCA') as EstilosDosItens['calca'];
  const rastro = de('RASTRO') as EstilosDosItens['rastro'];
  const rosto = de('ROSTO') as RostoDaLoja | undefined;
  return {
    ...(corte ? { corte } : {}),
    ...(barba ? { barba } : {}),
    ...(comemoracao ? { comemoracao } : {}),
    ...(chapeu ? { chapeu } : {}),
    ...(meiao ? { meiao } : {}),
    ...(cordao ? { cordao } : {}),
    ...(calca ? { calca } : {}),
    ...(rastro ? { rastro } : {}),
    ...(rosto ? { rosto } : {}),
  };
}
