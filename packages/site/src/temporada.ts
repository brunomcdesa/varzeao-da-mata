/**
 * Números da Temporada atual para a página da Temporada (regras testáveis fora do navegador).
 * Tudo sai do que o site já recebe (liga.json e jogadores.json), sem nada novo do worker.
 */
import { NOME_DA_ETAPA_DA_COPA, RODADA_DA_FINAL_DO_MUNDIAL, ehRodadaDaSupercopa, ehRodadaDoMundial, nomeDaFaseDoMundial, type JogadorPublico, type LigaPublica, type LinhaTabelaPublica, type PartidaNoCalendario, type Serie, type TemporadaNaHistoria, type TimeId } from '@liga/shared';
import { situacaoAgora } from './calendario.js';

/** Goleiro só entra na disputa com pelo menos 3 jogos (a mesma regra da História). */
export const MIN_JOGOS_GOLEIRO = 3;

export interface Lider {
  jogador: JogadorPublico;
  valor: number;
  jogos: number;
}

/** Desempate de todos os rankings: menos jogos, depois quem se inscreveu antes (o mesmo do artilheiro no worker). */
const desempate = (a: JogadorPublico, b: JogadorPublico) => a.nestaTemporada.jogos - b.nestaTemporada.jogos || Number(a.id) - Number(b.id);

/** Artilharia: mais gols na Temporada. */
export function artilharia(js: JogadorPublico[], n = 5): Lider[] {
  return js
    .filter((j) => j.nestaTemporada.gols > 0)
    .sort((a, b) => b.nestaTemporada.gols - a.nestaTemporada.gols || desempate(a, b))
    .slice(0, n)
    .map((j) => ({ jogador: j, valor: j.nestaTemporada.gols, jogos: j.nestaTemporada.jogos }));
}

/** Líderes em assistências na Temporada. */
export function assistencias(js: JogadorPublico[], n = 5): Lider[] {
  return js
    .filter((j) => j.nestaTemporada.assistencias > 0)
    .sort((a, b) => b.nestaTemporada.assistencias - a.nestaTemporada.assistencias || desempate(a, b))
    .slice(0, n)
    .map((j) => ({ jogador: j, valor: j.nestaTemporada.assistencias, jogos: j.nestaTemporada.jogos }));
}

/** Desarmes da Temporada (ADR-0113): desarmes + bloqueios, o mesmo número do Carrapato (ADR-0041). */
export const desarmesDe = (j: JogadorPublico): number => j.nestaTemporada.desarmes + j.nestaTemporada.bloqueios;

/** Líderes em desarmes (desarmes + bloqueios) na Temporada, de qualquer Posição. */
export function desarmes(js: JogadorPublico[], n = 5): Lider[] {
  return js
    .filter((j) => desarmesDe(j) > 0)
    .sort((a, b) => desarmesDe(b) - desarmesDe(a) || desempate(a, b))
    .slice(0, n)
    .map((j) => ({ jogador: j, valor: desarmesDe(j), jogos: j.nestaTemporada.jogos }));
}

/**
 * Goleiros: menos gols sofridos por jogo, com pelo menos 3 jogos; desempate: maior nota média,
 * depois mais jogos, depois quem se inscreveu antes. `valor` é a média de gols sofridos por jogo.
 */
export function goleiros(js: JogadorPublico[], n = 3): Lider[] {
  const media = (j: JogadorPublico) => j.nestaTemporada.golsSofridos / j.nestaTemporada.jogos;
  return js
    .filter((j) => j.posicao === 'GOL' && j.nestaTemporada.jogos >= MIN_JOGOS_GOLEIRO)
    .sort((a, b) => media(a) - media(b) || (b.nestaTemporada.notaMedia ?? 0) - (a.nestaTemporada.notaMedia ?? 0) || b.nestaTemporada.jogos - a.nestaTemporada.jogos || Number(a.id) - Number(b.id))
    .slice(0, n)
    .map((j) => ({ jogador: j, valor: media(j), jogos: j.nestaTemporada.jogos }));
}

/** Partidas já encerradas pelo relógio de quem vê (nada antes do fim do Ao Vivo), da mais recente para a mais antiga. */
export function encerradas(l: LigaPublica, agora = Date.now()): PartidaNoCalendario[] {
  return l.calendario.filter((p) => p.placar && situacaoAgora(p, agora) === 'ENCERRADA').sort((a, b) => Date.parse(b.apito) - Date.parse(a.apito) || b.id - a.id);
}

export interface Panorama {
  jogos: number;
  totalDeJogos: number;
  gols: number;
  mediaDeGols: number | null;
  /** Fase de Liga: Rodadas já completas de 7; no Mata-mata, null. */
  rodadasJogadas: number;
  totalDeRodadas: number;
}

export function panorama(l: LigaPublica, agora = Date.now()): Panorama {
  const feitas = encerradas(l, agora);
  const gols = feitas.reduce((s, p) => s + p.placar!.mandante + p.placar!.visitante, 0);
  const daLiga = l.calendario.filter((p) => p.fase === 'LIGA');
  const rodadas = [...new Set(daLiga.map((p) => p.rodada))];
  const completas = rodadas.filter((r) => daLiga.filter((p) => p.rodada === r).every((p) => feitas.includes(p)));
  return {
    jogos: feitas.length,
    totalDeJogos: l.calendario.length,
    gols,
    mediaDeGols: feitas.length ? gols / feitas.length : null,
    rodadasJogadas: completas.length,
    totalDeRodadas: rodadas.length,
  };
}

/** Melhor ataque e melhor defesa de uma tabela (desempate: a ordem da tabela). */
export function ataqueEDefesa(tabela: LinhaTabelaPublica[]): { ataque: LinhaTabelaPublica; defesa: LinhaTabelaPublica } | null {
  const jogaram = tabela.filter((t) => t.jogos > 0);
  if (!jogaram.length) return null;
  const ataque = jogaram.reduce((m, t) => (t.golsPro > m.golsPro ? t : m));
  const defesa = jogaram.reduce((m, t) => (t.golsContra < m.golsContra ? t : m));
  return { ataque, defesa };
}

/** Aproveitamento em % (pontos ganhos sobre os possíveis). */
export const aproveitamento = (t: LinhaTabelaPublica): number | null => (t.jogos ? Math.round((t.pontos / (t.jogos * 3)) * 100) : null);

/** Maior goleada da Temporada (maior diferença; desempate: mais gols, depois a mais antiga). */
export function maiorGoleada(l: LigaPublica, serie?: Serie, agora = Date.now()): PartidaNoCalendario | null {
  const dif = (p: PartidaNoCalendario) => Math.abs(p.placar!.mandante - p.placar!.visitante);
  const total = (p: PartidaNoCalendario) => p.placar!.mandante + p.placar!.visitante;
  const lista = encerradas(l, agora).filter((p) => !serie || (p.serie ?? 'A') === serie);
  const melhor = lista.reduce<PartidaNoCalendario | null>((m, p) => (!m || dif(p) > dif(m) || (dif(p) === dif(m) && (total(p) > total(m) || (total(p) === total(m) && Date.parse(p.apito) < Date.parse(m.apito)))) ? p : m), null);
  return melhor && dif(melhor) >= 2 ? melhor : null;
}

/** Quem venceu uma Partida encerrada (com os pênaltis); empate sem pênaltis não tem vencedor. */
export function vencedorDa(p: PartidaNoCalendario): TimeId | null {
  if (p.classificado) return p.classificado;
  if (!p.placar) return null;
  const { mandante: m, visitante: v, penaltis: pen } = p.placar;
  if (m !== v) return m > v ? p.mandante : p.visitante;
  if (pen && pen.mandante !== pen.visitante) return pen.mandante > pen.visitante ? p.mandante : p.visitante;
  return null;
}

export type Competicao = 'MUNDIAL' | 'LIGA' | 'COPA' | 'SUPERCOPA';

/** O Mundial, a Copa ou a Supercopa da Temporada atual (ADR-0088, ADR-0118, ADR-0146, ADR-0232), pelo relógio de quem vê. */
export interface TacaDaTemporada {
  competicao: 'MUNDIAL' | 'COPA' | 'SUPERCOPA';
  /** Em andamento: a etapa da vez ("Quartas de Final"); com campeão, null. */
  etapa: string | null;
  campeao: TimeId | null;
  vice: TimeId | null;
  /** A Final (na Supercopa, o jogo único), só quando encerrada. */
  final: PartidaNoCalendario | null;
  /** Em andamento: a próxima Partida a acabar. */
  daVez: PartidaNoCalendario | null;
}

/**
 * Mundial, Copa e Supercopa da Temporada atual para a página da Temporada (ADR-0146): o campeão só aparece
 * depois do fim do Ao Vivo da Final; antes disso, a etapa da vez. Ordem: Mundial (abre a
 * Temporada), Copa e Supercopa.
 */
export function tacasDaTemporada(l: LigaPublica, agora = Date.now()): TacaDaTemporada[] {
  const acabou = (p: PartidaNoCalendario) => !!p.placar && situacaoAgora(p, agora) === 'ENCERRADA';
  const porApito = (a: PartidaNoCalendario, b: PartidaNoCalendario) => Date.parse(a.apito) - Date.parse(b.apito) || a.id - b.id;
  const taca = (competicao: TacaDaTemporada['competicao'], jogos: PartidaNoCalendario[], final: PartidaNoCalendario | undefined, nome: (p: PartidaNoCalendario) => string): TacaDaTemporada | null => {
    if (!jogos.length) return null;
    const campeao = final && acabou(final) ? vencedorDa(final) : null;
    if (campeao && final) return { competicao, etapa: null, campeao, vice: campeao === final.mandante ? final.visitante : final.mandante, final, daVez: null };
    const daVez = [...jogos].sort(porApito).find((p) => !acabou(p)) ?? final;
    return { competicao, etapa: daVez ? nome(daVez) : null, campeao: null, vice: null, final: null, daVez: daVez ?? null };
  };
  const mundial = l.calendario.filter((p) => p.fase === 'MATA_MATA' && ehRodadaDoMundial(p.rodada));
  const tacaDoMundial = taca('MUNDIAL', mundial, mundial.find((p) => p.rodada === RODADA_DA_FINAL_DO_MUNDIAL), (p) => nomeDaFaseDoMundial(p.rodada));
  // Entre uma fase e outra os próximos jogos ainda não existem: vale a fase seguinte à última jogada.
  if (tacaDoMundial && !tacaDoMundial.campeao && !tacaDoMundial.daVez) {
    tacaDoMundial.etapa = nomeDaFaseDoMundial(Math.max(RODADA_DA_FINAL_DO_MUNDIAL, Math.min(...mundial.map((p) => p.rodada)) - 1));
  }
  const copa = l.calendario.filter((p) => p.copa);
  const supercopa = l.calendario.filter((p) => ehRodadaDaSupercopa(p.rodada));
  return [
    tacaDoMundial,
    taca('COPA', copa, copa.find((p) => p.copa === 'FINAL'), (p) => NOME_DA_ETAPA_DA_COPA[p.copa!]),
    taca('SUPERCOPA', supercopa, supercopa[0], () => 'Jogo único'),
  ].filter((t): t is TacaDaTemporada => t !== null);
}

/** Um Título na galeria da História: a competição e a Temporada. */
export interface Titulo {
  competicao: Competicao;
  temporada: number;
}

const ORDEM_DAS_COMPETICOES: readonly Competicao[] = ['MUNDIAL', 'LIGA', 'COPA', 'SUPERCOPA'];

/**
 * Galeria "Títulos por Time" (ADR-0146): Mundial, Liga, Copa e Supercopa. Ordem dos Times: mais
 * Títulos do Mundial (o mais raro, ADR-0211), depois da Liga, depois da Copa, depois da Supercopa; empate vai para quem ganhou o primeiro antes. Os
 * Títulos de cada Time vêm na ordem Mundial, Liga, Copa, Supercopa e, dentro de cada uma, por Temporada.
 */
export function titulosPorTime(temporadas: readonly TemporadaNaHistoria[]): { time: TimeId; titulos: Titulo[] }[] {
  const por = new Map<TimeId, Titulo[]>();
  const somar = (time: TimeId | null | undefined, competicao: Competicao, temporada: number) => {
    if (time) por.set(time, [...(por.get(time) ?? []), { competicao, temporada }]);
  };
  for (const t of temporadas) {
    somar(t.mundial?.campeao, 'MUNDIAL', t.numero);
    somar(t.campeao, 'LIGA', t.numero);
    somar(t.copa?.campeao, 'COPA', t.numero);
    somar(t.supercopa?.campeao, 'SUPERCOPA', t.numero);
  }
  const quantos = (ts: Titulo[], c: Competicao) => ts.filter((x) => x.competicao === c).length;
  const ordem = (x: Titulo) => ORDEM_DAS_COMPETICOES.indexOf(x.competicao);
  return [...por]
    .map(([time, ts]) => ({ time, titulos: [...ts].sort((a, b) => ordem(a) - ordem(b) || a.temporada - b.temporada) }))
    .sort(
      (a, b) =>
        quantos(b.titulos, 'MUNDIAL') - quantos(a.titulos, 'MUNDIAL') ||
        quantos(b.titulos, 'LIGA') - quantos(a.titulos, 'LIGA') ||
        quantos(b.titulos, 'COPA') - quantos(a.titulos, 'COPA') ||
        quantos(b.titulos, 'SUPERCOPA') - quantos(a.titulos, 'SUPERCOPA') ||
        Math.min(...a.titulos.map((x) => x.temporada)) - Math.min(...b.titulos.map((x) => x.temporada)),
    );
}

/** Competições que contam como Título na página do Time: as da galeria e a Série B. */
export type CompeticaoDoTime = Competicao | 'SERIE_B';

/** Títulos de um Time, na ordem Mundial, Liga, Série B, Copa e Supercopa; as Temporadas em ordem. */
export function titulosDoTime(temporadas: readonly TemporadaNaHistoria[], time: TimeId): { competicao: CompeticaoDoTime; temporadas: number[] }[] {
  const ganhou: [CompeticaoDoTime, (t: TemporadaNaHistoria) => TimeId | null | undefined][] = [
    ['MUNDIAL', (t) => t.mundial?.campeao],
    ['LIGA', (t) => t.campeao],
    ['SERIE_B', (t) => t.serieB?.campeao],
    ['COPA', (t) => t.copa?.campeao],
    ['SUPERCOPA', (t) => t.supercopa?.campeao],
  ];
  return ganhou
    .map(([competicao, campeao]) => ({ competicao, temporadas: temporadas.filter((t) => campeao(t) === time).map((t) => t.numero).sort((a, b) => a - b) }))
    .filter((x) => x.temporadas.length);
}

/** Legenda da galeria: "T1, T2 · Copa T3, T5 · Supercopa T4". */
export function legendaDosTitulos(titulos: readonly Titulo[]): string {
  const nome: Record<Competicao, string> = { MUNDIAL: 'Mundial ', LIGA: '', COPA: 'Copa ', SUPERCOPA: 'Supercopa ' };
  return ORDEM_DAS_COMPETICOES.map((c) => {
    const ns = titulos.filter((x) => x.competicao === c).map((x) => `T${x.temporada}`);
    return ns.length ? `${nome[c]}${ns.join(', ')}` : '';
  })
    .filter(Boolean)
    .join(' · ');
}
