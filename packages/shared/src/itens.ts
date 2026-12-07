/**
 * Itens da Loja (ADR-0087 e ADR-0101): peças visuais compradas com Moedas. Cada Item ocupa
 * um Encaixe do boneco (só um equipado por Encaixe), é do Jogador para sempre e pode ser
 * trocado sem pagar de novo. A primeira fase da T3 traz a Chuteira colorida e os Acessórios.
 */

export type EncaixeDoJogador = 'CHUTEIRA' | 'MUNHEQUEIRA' | 'FAIXA' | 'LUVA' | 'CORTE' | 'BARBA' | 'COMEMORACAO' | 'CHAPEU';
/** Loja do Técnico (ADR-0111): o boneco à beira do campo tem os seus próprios Encaixes. */
export type EncaixeDoTecnico = 'BONE' | 'OCULOS' | 'PRANCHETA' | 'APITO' | 'ROUPA';
export type Encaixe = EncaixeDoJogador | EncaixeDoTecnico;
export const ENCAIXES_DO_JOGADOR: readonly EncaixeDoJogador[] = ['CHUTEIRA', 'MUNHEQUEIRA', 'FAIXA', 'LUVA', 'CORTE', 'BARBA', 'COMEMORACAO', 'CHAPEU'];
export const ENCAIXES_DO_TECNICO: readonly EncaixeDoTecnico[] = ['BONE', 'OCULOS', 'PRANCHETA', 'APITO', 'ROUPA'];
export const ENCAIXES: readonly Encaixe[] = [...ENCAIXES_DO_JOGADOR, ...ENCAIXES_DO_TECNICO];
/** Encaixes de cor (o Item pinta uma parte do boneco); os outros mudam o desenho. */
export const ENCAIXES_DE_COR: readonly Encaixe[] = ['CHUTEIRA', 'MUNHEQUEIRA', 'FAIXA', 'LUVA'];
export const NOME_DO_ENCAIXE: Record<Encaixe, string> = {
  CHUTEIRA: 'Chuteira',
  MUNHEQUEIRA: 'Munhequeira',
  FAIXA: 'Faixa na cabeça',
  LUVA: 'Luva do goleiro',
  CORTE: 'Penteado',
  BARBA: 'Barba',
  COMEMORACAO: 'Comemoração de gol',
  CHAPEU: 'Chapéu',
  BONE: 'Boné',
  OCULOS: 'Óculos',
  PRANCHETA: 'Prancheta',
  APITO: 'Apito',
  ROUPA: 'Roupa',
};

export type Raridade = 'BASICO' | 'RARO';
export const PRECO_DO_ITEM: Record<Raridade, number> = { BASICO: 20, RARO: 100 };

export interface Item {
  codigo: string;
  encaixe: Encaixe;
  nome: string;
  cor: string;
  raridade: Raridade;
  /** Fase da T3 em que o Item entra na Loja (1 na abertura, 2 no meio da Temporada). */
  fase: 1 | 2;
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

const ITENS_DE_COR: readonly Item[] = ENCAIXES_DE_COR.flatMap((encaixe) => [
  ...CORES_BASICAS.map(([cor, hex]): Item => ({ codigo: `${encaixe}_${cor}`, encaixe, nome: nomeDoItem(encaixe, cor), cor: hex, raridade: 'BASICO', fase: 1 })),
  { codigo: `${encaixe}_DOURADA`, encaixe, nome: nomeDoItem(encaixe, 'DOURADA'), cor: DOURADO, raridade: 'RARO', fase: 1 } as Item,
]);
/** Segunda fase (ADR-0101): cortes e barbas básicos, comemorações raras. */
export type CorteDaLoja = 'LONGO' | 'RASPADO' | 'TRANCAS' | 'TOPETE';
export type BarbaDaLoja = 'BIGODE' | 'CAVANHAQUE' | 'CHEIA';
export type ComemoracaoDaLoja = 'AVIAOZINHO' | 'MORTAL' | 'JOELHADA' | 'DANCINHA';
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
 * Item de Apoiador (ADR-0108, ADR-0155): de quem somou R$ 15 em Apoios por Pix numa Temporada. Faixa dourada com a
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
export type ChapeuDaLoja = 'GORRO_NATAL';
const GORRO = { nome: 'Gorro de Natal', cor: '#D8322A', detalhe: '#F2F2EE', raridade: 'BASICO', fase: 1, estilo: 'GORRO_NATAL', mes: 12 } as const;
export const ITENS_DE_EPOCA: readonly Item[] = [
  { codigo: 'CHAPEU_GORRO_NATAL', encaixe: 'CHAPEU', ...GORRO },
  { codigo: 'BONE_GORRO_NATAL', encaixe: 'BONE', ...GORRO, fase: 2, tecnico: true },
];

/** Mês de agora no horário de Brasília (1 a 12). */
export const mesDeBrasilia = (agora: Date): number => new Date(agora.getTime() - 3 * 3600_000).getUTCMonth() + 1;
/** O Item está à venda neste mês? Os de época só no mês deles; os outros sempre. */
export const aVendaNoMes = (item: Item, agora: Date): boolean => item.mes === undefined || item.mes === mesDeBrasilia(agora);

export const ITENS: readonly Item[] = [...ITENS_DE_COR, ...ITENS_DE_DESENHO, ITEM_DE_APOIADOR, ...ITENS_DO_TECNICO, ...ITENS_DE_EPOCA];
/** Os Itens que a Loja vende (sem os exclusivos). Os do Técnico só aparecem para o Técnico. */
export const ITENS_A_VENDA: readonly Item[] = ITENS.filter((i) => !i.exclusivo);
export const ITEM_POR_CODIGO: ReadonlyMap<string, Item> = new Map(ITENS.map((i) => [i.codigo, i]));

/** Os Itens equipados, um código por Encaixe. A Escalação guarda uma cópia (ADR-0087). */
export type ItensEquipados = Partial<Record<Encaixe, string>>;

/** Só a Luva depende da Posição: ela aparece só no goleiro. */
export const ENCAIXE_SO_DO_GOLEIRO: Encaixe = 'LUVA';

/** Cores dos Itens equipados, prontas para o desenho. Códigos desconhecidos são ignorados. */
export function coresDosItens(itens: ItensEquipados | null | undefined, goleiro: boolean): Partial<Record<Encaixe, string>> {
  const cores: Partial<Record<Encaixe, string>> = {};
  if (!itens) return cores;
  for (const encaixe of ENCAIXES_DE_COR) {
    const item = ITEM_POR_CODIGO.get(itens[encaixe] ?? '');
    if (!item || item.encaixe !== encaixe) continue;
    if (encaixe === ENCAIXE_SO_DO_GOLEIRO && !goleiro) continue;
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
    if (encaixe === ENCAIXE_SO_DO_GOLEIRO && !goleiro) continue;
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

/** Os Itens de desenho equipados: o corte (que troca o penteado), a barba, a comemoração e o chapéu. */
export function estilosDosItens(itens: ItensEquipados | null | undefined): { corte?: CorteDaLoja; barba?: BarbaDaLoja; comemoracao?: ComemoracaoDaLoja; chapeu?: ChapeuDaLoja } {
  const de = (e: Encaixe) => {
    const item = ITEM_POR_CODIGO.get(itens?.[e] ?? '');
    return item && item.encaixe === e ? item.estilo : undefined;
  };
  const corte = de('CORTE') as CorteDaLoja | undefined;
  const barba = de('BARBA') as BarbaDaLoja | undefined;
  const comemoracao = de('COMEMORACAO') as ComemoracaoDaLoja | undefined;
  const chapeu = de('CHAPEU') as ChapeuDaLoja | undefined;
  return { ...(corte ? { corte } : {}), ...(barba ? { barba } : {}), ...(comemoracao ? { comemoracao } : {}), ...(chapeu ? { chapeu } : {}) };
}
