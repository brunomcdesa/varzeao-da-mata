/**
 * Pontos corridos no site (ADR-0187): o campeão já certo, o que ainda está em jogo e o que vale em
 * cada jogo da última Rodada. A conta é feita aqui, com os placares que quem vê já pode ver (a
 * tabela muda na hora em que o Ao Vivo acaba, sem esperar a publicação).
 */
import { CORTE_MINUTOS, certezasNaTabela, tituloGarantido, turnoDaRodada, type LigaPublica, type LinhaTabelaPublica, type PartidaNoCalendario, type Serie, type SituacaoNaBriga, type TimeId } from '@liga/shared';

/** Acima disso, testar todos os resultados pesa no celular (3 por jogo). */
const MAXIMO_DE_JOGOS = 5;

export interface CorridosDaSerie {
  serie: Serie;
  /** Rodadas com jogo por jogar, contando a de agora. */
  faltam: number;
  acabou: boolean;
  /** Campeão certo, mesmo com jogos por jogar. */
  campeao: TimeId | null;
  /** Só na última Rodada: quem já tem o destino certo no título e no acesso (B) ou na queda (A). */
  titulo: Map<TimeId, SituacaoNaBriga> | null;
  /** GARANTIDO: sobe (B) ou fica (A). ELIMINADO: não sobe (B) ou cai (A). */
  outra: Map<TimeId, SituacaoNaBriga> | null;
}

type Liga = Pick<LigaPublica, 'pontosCorridos' | 'calendario' | 'tabela' | 'tabelaB'> & { caem?: number };
const prontas = new WeakMap<object, Map<Serie, CorridosDaSerie>>();

export const ehDePontosCorridos = (l: Pick<LigaPublica, 'pontosCorridos'>): boolean => Boolean(l.pontosCorridos);

/** O estado de uma Série nos pontos corridos, ou null (Temporada com Mata-mata, ou sem jogos). */
export function corridosDaSerie(l: Liga, serie: Serie): CorridosDaSerie | null {
  if (!l.pontosCorridos) return null;
  const guardadas = prontas.get(l) ?? new Map<Serie, CorridosDaSerie>();
  prontas.set(l, guardadas);
  const pronta = guardadas.get(serie);
  if (pronta) return pronta;
  const tabela: LinhaTabelaPublica[] = serie === 'B' ? (l.tabelaB ?? []) : l.tabela;
  const jogos = l.calendario.filter((p) => p.fase === 'LIGA' && !p.amistoso && (p.serie ?? 'A') === serie);
  if (!tabela.length || !jogos.length) return null;
  const abertos = jogos.filter((p) => !p.placar);
  const acabou = !abertos.length;
  const faltam = new Set(abertos.map((p) => p.rodada)).size;
  const naUltima = !acabou && faltam === 1 && abertos.length <= MAXIMO_DE_JOGOS;
  const caem = l.caem ?? 0;
  const vagas = serie === 'B' ? l.pontosCorridos.sobem : tabela.length - caem;
  const r: CorridosDaSerie = {
    serie,
    faltam,
    acabou,
    campeao: acabou ? tabela[0]!.time : tituloGarantido(tabela, abertos),
    titulo: naUltima ? certezasNaTabela(tabela, abertos, 1) : null,
    outra: naUltima && vagas < tabela.length ? certezasNaTabela(tabela, abertos, vagas) : null,
  };
  guardadas.set(serie, r);
  return r;
}

const quem = (m: Map<TimeId, SituacaoNaBriga> | null, s: SituacaoNaBriga): TimeId[] => (m ? [...m].filter(([, x]) => x === s).map(([t]) => t) : []);
/** Quem ainda pode ser campeão, na última Rodada. */
export const brigamPeloTitulo = (c: CorridosDaSerie): TimeId[] => quem(c.titulo, 'DEPENDE');
/** Quem ainda pode subir (B) ou cair (A), na última Rodada. */
export const brigamNaOutra = (c: CorridosDaSerie): TimeId[] => quem(c.outra, 'DEPENDE');

/** O que vale num jogo da última Rodada: "Vale o título", "Vale o acesso", "Vale a permanência"; senão null. */
export function valeNoJogo(l: Liga, p: PartidaNoCalendario): string | null {
  if (p.fase !== 'LIGA' || p.amistoso || p.placar) return null;
  const c = corridosDaSerie(l, p.serie ?? 'A');
  if (!c?.titulo) return null;
  const joga = (ts: TimeId[]) => ts.includes(p.mandante) || ts.includes(p.visitante);
  if (joga(brigamPeloTitulo(c))) return 'Vale o título';
  if (joga(brigamNaOutra(c))) return c.serie === 'B' ? 'Vale o acesso' : 'Vale a permanência';
  return null;
}

/** "1º turno" ou "Returno". */
export const nomeDoTurno = (rodada: number, rodadas: number): string => (turnoDaRodada(rodada, rodadas) === 1 ? '1º turno' : 'Returno');

/**
 * O turno que conta para a Transferência agora (uma por turno, ADR-0187), ou null fora dos pontos
 * corridos. A virada é no Corte do último jogo do 1º turno, como no worker.
 */
export function turnoDasTransferencias(l: Pick<LigaPublica, 'pontosCorridos' | 'calendario'>, agora = Date.now()): 1 | 2 | null {
  const rodadas = l.pontosCorridos?.rodadas;
  if (!rodadas) return null;
  const doPrimeiro = l.calendario.filter((p) => p.fase === 'LIGA' && !p.amistoso && turnoDaRodada(p.rodada, rodadas) === 1).map((p) => Date.parse(p.apito));
  return doPrimeiro.length && agora >= Math.max(...doPrimeiro) - CORTE_MINUTOS * 60_000 ? 2 : 1;
}
