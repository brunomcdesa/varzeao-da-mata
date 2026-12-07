/**
 * Uniforme montado pelo Time (ADR-0153), a partir da T4. O Técnico (sem Técnico, o Capitão) monta
 * no site o Uniforme 1, o Uniforme 2 e a cor do goleiro. Vale a partir do próximo jogo escalado e
 * fica congelado na Escalação: Replay antigo não muda.
 */
import { IDENTIDADE, type TimeId } from './index.js';

export const PRIMEIRA_TEMPORADA_COM_MONTADOR = 4;
export const temMontador = (numeroDaTemporada: number): boolean => numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_MONTADOR;

export type ModeloDaCamisa = 'CLASSICA' | 'LISA' | 'LISTRAS_VERTICAIS' | 'LISTRAS_HORIZONTAIS' | 'FAIXA_DIAGONAL' | 'MEIO_A_MEIO' | 'MANGAS';
export const MODELOS_DA_CAMISA: readonly ModeloDaCamisa[] = ['CLASSICA', 'LISA', 'LISTRAS_VERTICAIS', 'LISTRAS_HORIZONTAIS', 'FAIXA_DIAGONAL', 'MEIO_A_MEIO', 'MANGAS'];
export const NOME_DO_MODELO: Record<ModeloDaCamisa, string> = {
  CLASSICA: 'Clássica',
  LISA: 'Lisa',
  LISTRAS_VERTICAIS: 'Listras em pé',
  LISTRAS_HORIZONTAIS: 'Listras deitadas',
  FAIXA_DIAGONAL: 'Faixa diagonal',
  MEIO_A_MEIO: 'Meio a meio',
  MANGAS: 'Mangas e gola',
};

/** A paleta fechada: 2ª cor, calção, meião, a principal do Uniforme 2 e o goleiro. */
export const PALETA_DO_UNIFORME: readonly { nome: string; cor: string }[] = [
  { nome: 'Branco', cor: '#F2EFE6' },
  { nome: 'Preto', cor: '#1A1A1A' },
  { nome: 'Cinza', cor: '#8A8F98' },
  { nome: 'Vermelho', cor: '#D8322A' },
  { nome: 'Vinho', cor: '#7A1F2B' },
  { nome: 'Laranja', cor: '#F08A1C' },
  { nome: 'Amarelo', cor: '#F2C705' },
  { nome: 'Dourado', cor: '#E7B73C' },
  { nome: 'Verde-limão', cor: '#7BD43A' },
  { nome: 'Verde', cor: '#2E8B57' },
  { nome: 'Verde-escuro', cor: '#1F4D2E' },
  { nome: 'Celeste', cor: '#6EC1E4' },
  { nome: 'Azul', cor: '#2F6FE0' },
  { nome: 'Marinho', cor: '#1B2A55' },
  { nome: 'Roxo', cor: '#6B3FA0' },
  { nome: 'Rosa', cor: '#F06AB0' },
  { nome: 'Marrom', cor: '#7A4A2A' },
  { nome: 'Bege', cor: '#E2D3B0' },
];

export interface PecasDoUniforme {
  modelo: ModeloDaCamisa;
  /** Cor principal da camisa. No Uniforme 1, sempre a do escudo. */
  camisa: string;
  /** Segunda cor (listras, faixa, metade, mangas). */
  detalhe: string;
  calcao: string;
  meiao: string;
}

export interface UniformeDoTime {
  uniforme1: PecasDoUniforme;
  /** Sem ele, o segundo uniforme automático de sempre (ADR-0019). */
  uniforme2: PecasDoUniforme | null;
  /** Cor da camisa do goleiro (sempre lisa). Sem ela, as cores invertidas de sempre. */
  goleiro: string | null;
}

/** O uniforme de hoje, com que todo Time começa a T4: Clássica nas cores do escudo. */
export function uniformePadrao(time: TimeId): UniformeDoTime {
  const id = IDENTIDADE[time];
  return { uniforme1: { modelo: 'CLASSICA', camisa: id.primaria, detalhe: id.secundaria, calcao: id.secundaria, meiao: id.primaria }, uniforme2: null, goleiro: null };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const distanciaDeCor = (a: string, b: string): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));

/** Abaixo disso, o Uniforme 2 se confunde com o 1 e não resolve o choque com o rival. */
export const DISTANCIA_MINIMA_DO_UNIFORME_2 = 120;
/** Abaixo disso, o goleiro se confunde com a linha do próprio Time. */
export const DISTANCIA_MINIMA_DO_GOLEIRO = 90;

const ehHex = (x: unknown): x is string => typeof x === 'string' && /^#[0-9A-F]{6}$/i.test(x);

/** Cores aceitas: a paleta e as duas do escudo do Time. */
function coresAceitas(time: TimeId): Set<string> {
  const id = IDENTIDADE[time];
  return new Set([...PALETA_DO_UNIFORME.map((p) => p.cor.toUpperCase()), id.primaria.toUpperCase(), id.secundaria.toUpperCase()]);
}

function erroDasPecas(time: TimeId, p: unknown, qual: string): string | null {
  if (!p || typeof p !== 'object') return `${qual} inválido.`;
  const x = p as Record<string, unknown>;
  if (!(MODELOS_DA_CAMISA as readonly unknown[]).includes(x.modelo)) return 'Modelo desconhecido.';
  const aceitas = coresAceitas(time);
  for (const campo of ['camisa', 'detalhe', 'calcao', 'meiao'] as const) {
    if (!ehHex(x[campo]) || !aceitas.has((x[campo] as string).toUpperCase())) return 'Escolha as cores da paleta.';
  }
  if (x.modelo !== 'LISA' && (x.detalhe as string).toUpperCase() === (x.camisa as string).toUpperCase()) return 'A 2ª cor tem que ser diferente da principal.';
  return null;
}

/** null quando o uniforme vale; senão, a mensagem para quem está montando. */
export function erroDoUniforme(time: TimeId, u: unknown): string | null {
  if (!u || typeof u !== 'object') return 'Uniforme inválido.';
  const x = u as Record<string, unknown>;
  const e1 = erroDasPecas(time, x.uniforme1, 'Uniforme 1');
  if (e1) return e1;
  const u1 = x.uniforme1 as PecasDoUniforme;
  if (u1.camisa.toUpperCase() !== IDENTIDADE[time].primaria.toUpperCase()) return 'A cor principal do Uniforme 1 é a do escudo.';
  if (x.uniforme2 != null) {
    const e2 = erroDasPecas(time, x.uniforme2, 'Uniforme 2');
    if (e2) return e2;
    if (distanciaDeCor((x.uniforme2 as PecasDoUniforme).camisa, u1.camisa) < DISTANCIA_MINIMA_DO_UNIFORME_2) return 'Muito parecido com o Uniforme 1. Escolha uma principal bem diferente.';
  }
  if (x.goleiro != null) {
    if (!ehHex(x.goleiro) || !coresAceitas(time).has(x.goleiro.toUpperCase())) return 'Escolha a cor do goleiro na paleta.';
    if (distanciaDeCor(x.goleiro, u1.camisa) < DISTANCIA_MINIMA_DO_GOLEIRO) return 'O goleiro precisa de uma cor bem diferente da camisa do Time.';
  }
  return null;
}

/** Lê o que veio do banco ou do site; uniforme que não vale vira null. */
export function lerUniforme(time: TimeId, v: unknown): UniformeDoTime | null {
  const x = typeof v === 'string' ? (JSON.parse(v) as unknown) : v;
  if (erroDoUniforme(time, x)) return null;
  const u = x as UniformeDoTime;
  const pecas = (p: PecasDoUniforme): PecasDoUniforme => ({ modelo: p.modelo, camisa: p.camisa, detalhe: p.detalhe, calcao: p.calcao, meiao: p.meiao });
  return { uniforme1: pecas(u.uniforme1), uniforme2: u.uniforme2 ? pecas(u.uniforme2) : null, goleiro: u.goleiro ?? null };
}

/**
 * Código curto do uniforme, para ir do site ao worker numa escolha (até 30 letras): modelo do
 * Uniforme 1 (0 a 6) e suas 3 cores; o Uniforme 2 (modelo e 4 cores) ou "-"; o goleiro ou "-".
 * Cada cor é uma letra: a a r na paleta, P e S as duas do escudo.
 */
export const FORMATO_DO_CODIGO_DO_UNIFORME = /^[0-6][a-rPS]{3}(-|[0-6][a-rPS]{4})(-|[a-rPS])$/;

function letraDaCor(time: TimeId, cor: string): string {
  const id = IDENTIDADE[time];
  const i = PALETA_DO_UNIFORME.findIndex((p) => p.cor.toUpperCase() === cor.toUpperCase());
  if (i >= 0) return String.fromCharCode(97 + i);
  if (cor.toUpperCase() === id.primaria.toUpperCase()) return 'P';
  if (cor.toUpperCase() === id.secundaria.toUpperCase()) return 'S';
  throw new Error(`Cor fora da paleta: ${cor}`);
}
function corDaLetra(time: TimeId, l: string): string {
  if (l === 'P') return IDENTIDADE[time].primaria;
  if (l === 'S') return IDENTIDADE[time].secundaria;
  return PALETA_DO_UNIFORME[l.charCodeAt(0) - 97]!.cor;
}

export function codigoDoUniforme(time: TimeId, u: UniformeDoTime): string {
  const c = (x: string) => letraDaCor(time, x);
  const m = (p: PecasDoUniforme) => String(MODELOS_DA_CAMISA.indexOf(p.modelo));
  const u2 = u.uniforme2 ? m(u.uniforme2) + c(u.uniforme2.camisa) + c(u.uniforme2.detalhe) + c(u.uniforme2.calcao) + c(u.uniforme2.meiao) : '-';
  return m(u.uniforme1) + c(u.uniforme1.detalhe) + c(u.uniforme1.calcao) + c(u.uniforme1.meiao) + u2 + (u.goleiro ? c(u.goleiro) : '-');
}

/** O uniforme do código (a principal do Uniforme 1 é sempre a do escudo); null se o código não vale. */
export function uniformeDoCodigo(time: TimeId, codigo: string): UniformeDoTime | null {
  if (!FORMATO_DO_CODIGO_DO_UNIFORME.test(codigo)) return null;
  const k = (l: string) => corDaLetra(time, l);
  const u1: PecasDoUniforme = { modelo: MODELOS_DA_CAMISA[Number(codigo[0])]!, camisa: IDENTIDADE[time].primaria, detalhe: k(codigo[1]!), calcao: k(codigo[2]!), meiao: k(codigo[3]!) };
  let resto = codigo.slice(4);
  let u2: PecasDoUniforme | null = null;
  if (resto[0] === '-') resto = resto.slice(1);
  else {
    u2 = { modelo: MODELOS_DA_CAMISA[Number(resto[0])]!, camisa: k(resto[1]!), detalhe: k(resto[2]!), calcao: k(resto[3]!), meiao: k(resto[4]!) };
    resto = resto.slice(5);
  }
  return { uniforme1: u1, uniforme2: u2, goleiro: resto === '-' ? null : k(resto) };
}
