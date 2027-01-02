/**
 * Leitura dos dados públicos. Em produção vêm do bucket público do R2 (liga-dados); o
 * lance a lance de uma Partida que acabou de começar vem do worker na borda (liga-api),
 * porque os arquivos estáticos só são regerados de hora em hora.
 */
import { definirAparencias, definirEstrelas, definirItens, definirUniformes } from '@liga/renderer';
import { comTreinoFeito, type TreinoFeito } from './treinoFeito.js';
import { ordenarPontosCorridos, gruposDaLiga, tabelaDaPreTemporada, timesDaLiga, type Grupo, type JogadorPublico, type LigaPublica, type LinhaTabelaPublica, type PartidaNoCalendario, type PartidaPublica, type Serie, type SituacaoPartida, type TecnicoPublico, type TimeId } from '@liga/shared';

const meta = (nome: string) => document.querySelector<HTMLMetaElement>(`meta[name="${nome}"]`)?.content.trim() ?? '';
const comBarra = (s: string) => (s && !s.endsWith('/') ? `${s}/` : s);

export const BASE_DADOS = comBarra(meta('liga-dados') || './dados/');
export const BASE_API = comBarra(meta('liga-api'));
export const INSTAGRAM = meta('liga-instagram').replace(/^@/, '');
export const TURNSTILE = meta('liga-turnstile');
export const VAPID_PUBLICA = meta('liga-vapid');


const cache = new Map<string, { quando: number; valor: Promise<unknown> }>();
const VALIDADE_MS = 60_000;

async function buscar<T>(url: string, fresco = false): Promise<T> {
  const c = cache.get(url);
  if (c && !fresco && Date.now() - c.quando < VALIDADE_MS) return c.valor as Promise<T>;
  const valor = fetch(url, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new ErroDeDados(r.status, url);
    return r.json() as Promise<T>;
  });
  cache.set(url, { quando: Date.now(), valor });
  valor.catch(() => cache.delete(url));
  return valor;
}

export class ErroDeDados extends Error {
  constructor(
    readonly status: number,
    url: string,
  ) {
    super(`Não deu para carregar ${url} (${status})`);
  }
}

export const liga = async (fresco = false): Promise<LigaPublica> => {
  const l = await completarLiga(await buscar<LigaPublica>(`${BASE_DADOS}liga.json`, fresco));
  // Estrelas de Título nos escudos (ADR-0060).
  definirEstrelas(l.estrelas ?? {});
  // Uniforme montado (ADR-0153): os bonecos do site vestem o de agora.
  definirUniformes(Object.fromEntries(l.times.filter((t) => t.uniforme).map((t) => [t.id, t.uniforme!])));
  return l;
};

/**
 * O liga.json é gerado pelo worker; entre o fim do Ao Vivo e a próxima publicação ele ainda
 * mostra o jogo sem placar. Pelo relógio de quem está vendo, se o Ao Vivo já acabou, o
 * site pega o resultado (o mesmo da transmissão) e atualiza placar, Card da Rodada e
 * tabela na hora, sem esperar a publicação.
 */
async function completarLiga(l: LigaPublica): Promise<LigaPublica> {
  const atrasadas = l.calendario.filter((p) => p.situacao !== 'ENCERRADA' && situacaoAgora(p) === 'ENCERRADA' && !p.placar);
  if (!atrasadas.length) return l;
  const resultados = await Promise.all(atrasadas.map((p) => partida(p.id).catch(() => null)));
  const calendario = [...l.calendario];
  // Com Série B, as duas tabelas (ADR-0017); cada Time está numa só.
  const tabela = new Map([...l.tabela, ...(l.tabelaB ?? [])].map((t) => [t.time, { ...t }]));
  let mudouTabela = false;
  atrasadas.forEach((p, k) => {
    const r = resultados[k]?.resultado as ResultadoMinimo | null | undefined;
    if (!r?.gols) return;
    const pen = r.penaltis?.placar;
    const placar = { mandante: r.gols.mandante, visitante: r.gols.visitante, ...(pen ? { penaltis: { mandante: pen.mandante, visitante: pen.visitante } } : {}) };
    const novo: PartidaNoCalendario = { ...p, situacao: 'ENCERRADA', placar };
    if (p.fase === 'MATA_MATA' && !p.amistoso && r.vencedor) novo.classificado = r.vencedor === 'mandante' ? p.mandante : p.visitante;
    calendario[calendario.indexOf(p)] = novo;
    if (p.fase !== 'LIGA') return;
    for (const [time, pro, contra] of [
      [p.mandante, placar.mandante, placar.visitante],
      [p.visitante, placar.visitante, placar.mandante],
    ] as const) {
      const t = tabela.get(time);
      if (!t) continue;
      t.jogos++;
      t.golsPro += pro;
      t.golsContra += contra;
      t.saldo = t.golsPro - t.golsContra;
      if (pro > contra) (t.vitorias++, (t.pontos += 3));
      else if (pro === contra) (t.empates++, (t.pontos += 1));
      else t.derrotas++;
      mudouTabela = true;
    }
  });
  // Mesmo critério do worker: pontos, vitórias, saldo, gols pró, sigla.
  const ordem = (a: LinhaTabelaPublica, b: LinhaTabelaPublica) => b.pontos - a.pontos || b.vitorias - a.vitorias || b.saldo - a.saldo || b.golsPro - a.golsPro || a.time.localeCompare(b.time);
  // Pontos corridos (ADR-0187): confronto direto e sorteio, com todos os placares da Liga.
  const jogados = l.pontosCorridos
    ? calendario.filter((p) => p.fase === 'LIGA' && !p.amistoso && p.placar).map((p) => ({ mandante: p.mandante, visitante: p.visitante, gm: p.placar!.mandante, gv: p.placar!.visitante }))
    : null;
  const refazer = (linhas: LinhaTabelaPublica[]) => {
    const novas = linhas.map((x) => tabela.get(x.time)!);
    if (!jogados) return novas.sort(ordem);
    const times = new Set(novas.map((x) => x.time));
    return ordenarPontosCorridos(novas, jogados.filter((j) => times.has(j.mandante)));
  };
  return {
    ...l,
    calendario,
    tabela: mudouTabela ? refazer(l.tabela) : l.tabela,
    ...(l.tabelaB ? { tabelaB: mudouTabela ? refazer(l.tabelaB) : l.tabelaB } : {}),
    // Grupos da T2 (ADR-0064): a Fase de Liga é só dentro do Grupo, então a linha do Time é a mesma.
    ...(l.grupos && !preTemporada(l) ? { grupos: mudouTabela ? l.grupos.map((g) => ({ ...g, tabela: refazer(g.tabela) })) : l.grupos } : {}),
  };
}

/**
 * Pré-temporada com Grupos (ADR-0081): a tabela já mostra os Grupos da próxima Temporada,
 * zerados, enquanto o resto do site ainda é da que acabou.
 */
export const preTemporada = (l: LigaPublica): boolean => tabelaDaPreTemporada(l);

/** "A Temporada 2 começa quinta-feira, 19 de novembro. Todos os Times começam com 0 ponto." (Pré-temporada, ADR-0081/0084) */
export function avisoDaPreTemporada(l: LigaPublica): string {
  const p = l.proximaTemporada;
  const dia = p && p.numero === l.temporada?.numero
    ? new Date(`${p.inicio}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' })
    : null;
  return `${dia ? `A Temporada ${l.temporada?.numero} começa ${dia}. ` : ''}Todos os Times começam com 0 ponto.`;
}

/** A Temporada atual tem Série B (ADR-0017)? */
export const temSeries = (l: LigaPublica): boolean => Boolean(l.series?.B.length);

/** A Série de um Time na Temporada atual (sem Séries, todos são da A). */
export function serieDoTime(l: LigaPublica, t: TimeId): Serie {
  return l.series?.B.includes(t) ? 'B' : 'A';
}

/** A tabela de uma Série. */
export function tabelaDaSerie(l: LigaPublica, s: Serie): LinhaTabelaPublica[] {
  return s === 'B' ? (l.tabelaB ?? []) : l.tabela;
}

/**
 * Os Times da Temporada que aceita Inscrição (ADR-0068): na Pré-temporada, já os da próxima. Em
 * dados antigos, os das Séries ou os fundadores.
 */
export const timesAtivos = (l: LigaPublica): TimeId[] => timesDaLiga(l);

/** Os Grupos da Temporada que aceita Inscrição (T2, ADR-0064), ou null. */
export const gruposAtivos = (l: LigaPublica): Record<Grupo, TimeId[]> | null => gruposDaLiga(l);

/** As Séries da Temporada atual, na ordem (só a A antes da Série B). */
export function seriesDaLiga(l: LigaPublica): Serie[] {
  return temSeries(l) ? ['A', 'B'] : ['A'];
}

/** A Série de uma Partida do calendário. */
export const serieDaPartida = (p: PartidaNoCalendario): Serie => p.serie ?? 'A';

interface ResultadoMinimo {
  gols: { mandante: number; visitante: number };
  penaltis?: { placar: { mandante: number; visitante: number } };
  vencedor: 'mandante' | 'visitante' | null;
}
/**
 * Mudanças que o dono acabou de fazer pelo site (ADR-0013). Já estão no banco, mas o
 * jogadores.json só é republicado em 1 ou 2 minutos; até lá, este navegador já mostra.
 */
export interface AjusteLocal {
  visual?: JogadorPublico['visual'];
  numero?: number;
  time?: JogadorPublico['time'];
  posicao?: JogadorPublico['posicao'];
  transferenciaUsada?: boolean;
  apelido?: string | null;
  apelidoTrocadoEm?: string | null;
  especializacao?: NonNullable<JogadorPublico['especializacao']> | null;
  treino?: NonNullable<JogadorPublico['treino']> | null;
  /** Treino que acabou de valer (ADR-0241): soma ao publicado até a publicação trazer esse dia. */
  treinoFeito?: TreinoFeito;
  em: number;
}
const CHAVE_AJUSTES = 'varzeao:ajustes';
const VALIDADE_AJUSTE_MS = 15 * 60_000;
export function ajustarLocalmente(jogadorId: string, a: Omit<AjusteLocal, 'em'>): void {
  try {
    const todos = JSON.parse(localStorage.getItem(CHAVE_AJUSTES) ?? '{}') as Record<string, AjusteLocal>;
    todos[jogadorId] = { ...todos[jogadorId], ...a, em: Date.now() };
    localStorage.setItem(CHAVE_AJUSTES, JSON.stringify(todos));
  } catch {
    /* sem armazenamento: aparece na próxima publicação */
  }
}
function comAjustes(lista: JogadorPublico[]): JogadorPublico[] {
  let todos: Record<string, AjusteLocal> = {};
  try {
    todos = JSON.parse(localStorage.getItem(CHAVE_AJUSTES) ?? '{}') as Record<string, AjusteLocal>;
  } catch {
    return lista;
  }
  const validos = Object.entries(todos).filter(([, a]) => Date.now() - a.em < VALIDADE_AJUSTE_MS);
  if (!validos.length) return lista;
  const porId = new Map(validos);
  return lista.map((j) => {
    const a = porId.get(j.id);
    if (!a) return j;
    const { em: _em, treinoFeito, ...campos } = a;
    const ajustado = { ...j, ...campos };
    return treinoFeito ? comTreinoFeito(ajustado, treinoFeito) : ajustado;
  });
}

export const jogadores = async (fresco = false): Promise<JogadorPublico[]> => {
  const [bruta, tecs] = await Promise.all([buscar<JogadorPublico[]>(`${BASE_DADOS}jogadores.json`, fresco), tecnicos(fresco)]);
  const lista = comAjustes(bruta);
  // Os Técnicos (ADR-0122) entram só no visual: o boneco deles também é o que o dono escolheu.
  const comTecnicos: JogadorPublico[] = [...lista, ...tecs];
  // O boneco de cada um como o dono escolheu (ADR-0013); sem escolha, o sorteado pelo @.
  definirAparencias(Object.fromEntries(comTecnicos.filter((j) => j.visual).map((j) => [j.username, j.visual!])));
  // Itens da Loja equipados agora (ADR-0101): aparecem nos cards e no painel.
  definirItens(Object.fromEntries(comTecnicos.filter((j) => j.itens).map((j) => [j.username, j.itens!])));
  return lista;
};

/**
 * Sem Time (ADR-0140): pendurou as chuteiras, deixou o cargo de Técnico e ainda não voltou a um
 * Time. Sem o arquivo (ou se falhar), o site segue sem eles.
 */
export const semTime = async (fresco = false): Promise<JogadorPublico[]> => {
  try {
    return await buscar<JogadorPublico[]>(`${BASE_DADOS}sem-time.json`, fresco);
  } catch {
    return [];
  }
};

/**
 * Os Técnicos (ADR-0122): fora do Elenco, com boneco e a Carreira de quando jogavam. Antes de o
 * worker publicar o arquivo, ou se ele falhar, o site segue sem eles.
 */
export const tecnicos = async (fresco = false): Promise<TecnicoPublico[]> => {
  try {
    return await buscar<TecnicoPublico[]>(`${BASE_DADOS}tecnicos.json`, fresco);
  } catch {
    return [];
  }
};

/**
 * Partida com o que já pode ser mostrado agora. Se o Apito já soou e o arquivo estático
 * ainda não tem o lance a lance, pede ao worker na borda.
 */
export async function partida(id: number, fresco = false): Promise<PartidaPublica | null> {
  let p: PartidaPublica | null = null;
  try {
    p = await buscar<PartidaPublica>(`${BASE_DADOS}partidas/${id}.json`, fresco);
  } catch (e) {
    if (!(e instanceof ErroDeDados && e.status === 404)) throw e;
  }
  if ((!p || !p.resultado) && BASE_API && (!p || Date.parse(p.apito) <= Date.now())) {
    try {
      p = await buscar<PartidaPublica>(`${BASE_API}partidas/${id}`, true);
    } catch {
      /* borda fora do ar: fica com o estático */
    }
  }
  return p;
}

export { ehDiaDaCopa as diaDaCopa, foraDasSeries, formaDosTimes, rodadaAtual, separaPorSerie, situacaoAgora } from './calendario.js';
import { situacaoAgora } from './calendario.js';

export function partidasDaRodada(l: LigaPublica, rodada: number): PartidaNoCalendario[] {
  return l.calendario.filter((p) => p.rodada === rodada);
}

/**
 * Por que a troca entre esses Times está fechada agora: a Copa (ADR-0088) ou um deles travado até
 * o fim da Supercopa (ADR-0237). null: dá para trocar.
 */
export const trocasFechadas = (l: Pick<LigaPublica, 'travaDaSupercopa' | 'trocasFechadasNaCopa'>, ...times: TimeId[]): 'COPA' | 'SUPERCOPA' | null =>
  times.some((t) => l.travaDaSupercopa?.times.includes(t)) ? 'SUPERCOPA' : l.trocasFechadasNaCopa ? 'COPA' : null;

const FUSO = 'America/Sao_Paulo';
const fmtHora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
const fmtDia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit' });
const fmtDiaLongo = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: 'numeric', month: 'long' });
const fmtChave = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });

export const hora = (iso: string) => fmtHora.format(new Date(iso)).replace(':00', 'h').replace(':', 'h');
const fmtDiaCurto = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' });
export const diaCurto = (iso: string) => fmtDiaCurto.format(new Date(iso));
export const dia = (iso: string) => fmtDia.format(new Date(iso)).replace('.', '');
export const diaLongo = (iso: string) => fmtDiaLongo.format(new Date(iso));
export const mesmoDia = (a: string, b: string) => fmtChave.format(new Date(a)) === fmtChave.format(new Date(b));

export { contagem } from './contagem.js';
