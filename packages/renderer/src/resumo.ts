/**
 * Reels do Resumo da Rodada (19h): placares, tabela, Novos Contratados, Candidatos a Craque
 * e a chamada para votar e jogar. Sequência de cartelas no mesmo estilo de várzea dos lances,
 * narrada pelo Locutor da Liga; cada cartela estica até a sua fala caber inteira.
 */
import { desenharCompartilhe } from './anuncio.js';
import { nomeVisivel, rankingPorSaldoNaCopa, CLASSIFICAM_POR_GRUPO, NOME_DA_ETAPA_DA_COPA, type EtapaDaCopa, DESTAQUE_DA_POSICAO, ehFeminino, NOME_CURTO_DO_GRUPO, porcentagem, textoDaQueda, textoDaSemifinal, textoDoTitulo, textoDoAcesso, FALA_DO_TIME, IDENTIDADE, NOME_DO_GRUPO, TIMES_QUE_TROCAM_DE_SERIE, type Grupo, doTime, nomeDaRodada, type Posicao, type Serie, type TimeId, type Aparencia, type Estrelas, type ChancesDoTime, type ItensEquipados, type PremioDoMundial, NOME_DO_PREMIO_DO_MUNDIAL } from '@liga/shared';
import { cenario } from './cenario.js';
import { desenharEstrelaSolta } from './escudos.js';
import { FONTE_DISPLAY, FONTE_TEXTO, desenharEscudo, plaquinha } from './desenho.js';
import { aPosicao, apelidoFalavel, nomeDaPosicao, type Fala } from './narracao.js';
import { COLUNAS, COR, LINHAS, Pincel, contraste } from './pixel.js';
import type { Segmento } from './roteiro.js';
import { aparencia, itensDe, sprite } from './sprites.js';
import { desenharEscudoDaLiga, veu } from './video.js';
import { RoteiroEmSequencia, emSequencia, escurecerTela, type MinimosDaNarracao } from './roteiroDeCartelas.js';

type EtapaDoPlacar = EtapaDaCopa | 'SUPERCOPA' | 'MUNDIAL';

export interface DadosDoResumo {
  temporada: number;
  rodada: number;
  fase: 'LIGA' | 'MATA_MATA';
  /** `serie`: em Temporadas com Série B, de qual Série é o placar (ADR-0017). */
  placares: { mandante: TimeId; visitante: TimeId; golsMandante: number; golsVisitante: number; penaltis: { mandante: number; visitante: number } | null; hora: number; serie?: Serie; etapa?: EtapaDoPlacar }[];
  /** Amistosos do dia (ADR-0129): cartela própria depois dos placares da disputa. */
  amistosos?: { mandante: TimeId; visitante: TimeId; golsMandante: number; golsVisitante: number; penaltis: null; hora: number }[];
  /** Tabela da Série A (ou da Liga inteira, antes das Séries). */
  tabela: { time: TimeId; jogos: number; pontos: number; vitorias: number; saldo: number }[];
  /** Quantos Times da Série A caem no fim da Temporada (2 com Série B; 8 na T2, só com a A de 16, ADR-0062). */
  caem?: number;
  /** Com Grupos (T2, ADR-0064): a tabela de cada Grupo; os 2 primeiros vão às Semifinais e os `caem` últimos caem. */
  grupos?: { grupo: Grupo; tabela: { time: TimeId; jogos: number; pontos: number; vitorias: number; saldo: number }[] }[];
  /** Tabela da Série B, quando existe. */
  tabelaB?: { time: TimeId; jogos: number; pontos: number; vitorias: number; saldo: number }[];
  novosContratados: { username: string; apelido?: string | null; time: TimeId; posicao: Posicao }[];
  totalNovos: number;
  /**
   * `numero`: o número interno do Candidato (ADR-0011); `rotulo`: o que se comenta para votar
   * ("3", ou "A3" e "B3" com duas Séries); `serie`: a Série do Candidato (ADR-0017).
   */
  /** `posicao` é a vaga em que jogou; `posicaoDeOrigem`, a do cadastro, quando foi fora dela (ADR-0134). */
  candidatos: { numero?: number; rotulo?: string; serie?: Serie; username: string; apelido?: string | null; time: TimeId; posicao: Posicao; posicaoDeOrigem?: Posicao; nota: number; gols: number }[];
  /**
   * Resumo das Semifinais (ADR-0048): o jogo da Final de cada Série, já marcado para o dia
   * seguinte. Ganha a cartela "A Final".
   */
  final?: { mandante: TimeId; visitante: TimeId; hora: number; serie?: Serie }[];
  /**
   * Na Copa (ADR-0137), a etapa dos jogos de `final`: a Final da Copa, ou as Semifinais da Copa
   * de 20 Times, marcadas para o dia seguinte.
   */
  proximaEtapa?: EtapaDaCopa;
  /** Fase do Clássico da Copa de 20 (ADR-0182): quem vai direto às Quartas, na ordem do Ranking, e a Repescagem de amanhã. */
  destinosDaCopa?: { direto: TimeId[]; repescagem: { mandante: TimeId; visitante: TimeId; hora: number }[] };
  /** Resumo da Final: o Time campeão ganha uma cartela própria. */
  campeao?: TimeId;
  /** Campeão da Série B, quando existe. */
  campeaoB?: TimeId;
  /** Último dia da Copa (ADR-0088): o campeão da Copa ganha a cartela de campeão. */
  campeaoCopa?: TimeId;
  /** Supercopa (ADR-0118): o campeão dela ganha a cartela de campeão. */
  campeaoSupercopa?: TimeId;
  /**
   * Mundial da Mata (ADR-0211): a edição, a fase do dia e a de amanhã (os jogos dela vão em
   * `final`). No dia da Final, o campeão (cartela de campeão) e os prêmios individuais.
   */
  mundial?: {
    edicao: number;
    fase: string;
    proxima?: string;
    campeao?: TimeId;
    premios?: { premio: PremioDoMundial; username: string; apelido?: string | null; time: TimeId; posicao: Posicao; valor: number; legenda: string }[];
  };
  /** Na Final os Candidatos são da Temporada inteira (nota = nota média). */
  votacao?: 'RODADA' | 'TEMPORADA';
  /**
   * Resumo da Temporada (o dia seguinte à Final): campeão, Craque eleito, artilheiro, melhor
   * goleiro e quando começa a próxima. Junto com `craqueDaTemporada`.
   */
  fimDaTemporada?: {
    artilheiro?: { username: string; apelido?: string | null; time: TimeId; posicao: Posicao; gols: number };
    goleiro?: { username: string; apelido?: string | null; time: TimeId; notaMedia: number };
    proxima?: { numero: number; inicio: string };
    /** Créditos (ADR-0108): os @ de quem apoiou a Liga na Temporada, sem valor. */
    apoiadores?: string[];
  };
  /** Anúncio do Craque da Temporada (o dia seguinte à Final): só essa cartela e a chamada. */
  craqueDaTemporada?: { username: string; apelido?: string | null; time: TimeId; posicao: Posicao; notaMedia: number; gols: number; jogos: number; votos: number };
  /** Craque da Temporada da Série B, quando há (ADR-0017): ganha a sua cartela depois do da A. */
  craqueDaTemporadaB?: { username: string; apelido?: string | null; time: TimeId; posicao: Posicao; notaMedia: number; gols: number; jogos: number; votos: number };
  /** Craque da Rodada anterior: a votação fechou no Corte do primeiro jogo e o anúncio abre o Resumo. */
  craqueDaRodada?: { rodada: number; fase: 'LIGA' | 'MATA_MATA'; username: string; apelido?: string | null; time: TimeId; posicao: Posicao; posicaoDeOrigem?: Posicao; nota: number; gols: number; votos: number };
  /** Craque da Rodada anterior na Série B, quando há (ADR-0017). */
  craqueDaRodadaB?: { rodada: number; fase: 'LIGA' | 'MATA_MATA'; username: string; apelido?: string | null; time: TimeId; posicao: Posicao; posicaoDeOrigem?: Posicao; nota: number; gols: number; votos: number };
  /**
   * Seleção da Rodada (ADR-0041), da T2 em diante: Muralha, Carrapato, Garçom e Matador,
   * um por Posição em cada Série. No Resumo da Temporada (`fimDaTemporada`), é a Seleção da Temporada.
   */
  destaques?: { posicao: Posicao; posicaoDeOrigem?: Posicao; serie?: Serie; username: string; apelido?: string | null; time: TimeId; nota: number; numero: { valor: number; legenda: string }; /** Jogos na Posição: só a Seleção da Temporada mostra (ADR-0236). */ jogos?: number }[];
  /**
   * Chances da reta final (ADR-0099): da metade da Fase de Liga até a penúltima Rodada, a
   * chance de cada Time ir às Semifinais e de cair, um bloco por Grupo (ou por Série), na ordem
   * da tabela. Ganha a cartela "Chances", logo depois da tabela.
   */
  chances?: { grupo?: Grupo; serie?: Serie; classificam: number; caem: number; times: ChancesDoTime[]; /** Pontos corridos (ADR-0187): título e, na B, acesso no lugar da Semifinal. */ corridos?: boolean }[];
  /** Pontos corridos (ADR-0187): quantas Rodadas a Liga tem, quantos sobem da B e se esta foi a última. */
  corridos?: { rodadas: number; sobem: number; ultima: boolean };
  /** Pontos corridos: quem garantiu o título nesta Rodada, com Rodadas por jogar. */
  jaCampeao?: { serie?: Serie; time: TimeId; faltam: number }[];
  /** Resumo da última Rodada da Fase de Liga: a cartela das Chances vira "Fim da Fase de Liga", só com selos. */
  fimDaFaseDeLiga?: boolean;
  /** Copa de 20 Times (ADR-0093): os dias são Fase do Clássico, Repescagem e Quartas, Semifinais e Final. */
  copaDeVinte?: boolean;
  /** Aparências escolhidas pelos donos (ADR-0013), pelo @. */
  aparencias?: Record<string, Aparencia>;
  /** Itens equipados agora pelos donos (ADR-0101), pelo @. */
  itens?: Record<string, ItensEquipados>;
  /** Estrelas de Título nos escudos (ADR-0060). */
  estrelas?: Partial<Record<TimeId, Estrelas>>;
}

export type Cartela = 'ABERTURA' | 'PLACARES' | 'AMISTOSOS' | 'DESTINOS' | 'FINALISTAS' | 'CAMPEAO' | 'PREMIOS' | 'JA_CAMPEAO' | 'TABELA' | 'ACESSO' | 'CHANCES' | 'NOVOS' | 'CANDIDATOS' | 'CRAQUE' | 'DESTAQUES' | 'POSICOES' | 'APOIADORES' | 'CHAMADA' | 'COMPARTILHE';

/**
 * Segmento do Roteiro com a cartela que ele mostra (tipo 'ABERTURA' = trilha cheia na mixagem).
 * `serie`: com Série B, placares, tabela e Candidatos ganham uma cartela por Série (ADR-0017).
 */
export type SegmentoResumo = Segmento & { cartela: Cartela; serie?: Serie; etapa?: EtapaDoPlacar };

/** Cartelas que se repetem por Série quando a Temporada tem Série B. */
const POR_SERIE: ReadonlySet<Cartela> = new Set(['PLACARES', 'TABELA', 'POSICOES', 'CANDIDATOS']);

/** As etapas da Copa ou a Supercopa nos placares do dia, na ordem em que foram jogadas. */
export function etapasDosPlacares(d: Pick<DadosDoResumo, 'placares'>): EtapaDoPlacar[] {
  return [...new Set(d.placares.flatMap((p) => (p.etapa ? [p.etapa] : [])))];
}

/** Com Série B, os dados de uma cartela são só os da Série dela; na Copa/Supercopa, só os da etapa. */
export function dadosDaSerie(d: DadosDoResumo, serie: Serie | undefined, etapa?: EtapaDoPlacar): Pick<DadosDoResumo, 'placares' | 'tabela' | 'candidatos' | 'destaques'> {
  if (etapa) return { ...d, placares: d.placares.filter((p) => p.etapa === etapa) };
  if (!serie) return d;
  return {
    destaques: (d.destaques ?? []).filter((x) => (x.serie ?? 'A') === serie),
    placares: d.placares.filter((p) => (p.serie ?? 'A') === serie),
    tabela: serie === 'B' ? (d.tabelaB ?? []) : d.tabela,
    candidatos: d.candidatos.filter((c) => (c.serie ?? 'A') === serie),
  };
}

/**
 * A Posição escrita na cartela: a vaga em que jogou (a Nota é pela vaga), com a do cadastro
 * entre parênteses quando foi fora dela: "meia (é atacante)" (ADR-0134).
 */
export function posicaoNaCartela(j: { posicao: Posicao; posicaoDeOrigem?: Posicao }, feminina = false): string {
  const nome = nomeDaPosicao(j.posicao, feminina);
  return j.posicaoDeOrigem && j.posicaoDeOrigem !== j.posicao ? `${nome} (é ${nomeDaPosicao(j.posicaoDeOrigem, feminina)})` : nome;
}

/** Boneco feminino do Jogador (ADR-0156), pelo @: o Resumo diz "a goleira", "a lateral". */
const ehFeminina = (d: Pick<DadosDoResumo, 'aparencias'>, username: string): boolean => ehFeminino(d.aparencias?.[username.toLowerCase()]);

const DURACAO_BASE: Record<Cartela, number> = { ABERTURA: 3, PLACARES: 5, AMISTOSOS: 5, DESTINOS: 8, FINALISTAS: 5, CAMPEAO: 6, PREMIOS: 9, JA_CAMPEAO: 6, TABELA: 6, ACESSO: 7, CHANCES: 7, NOVOS: 4, CANDIDATOS: 7, CRAQUE: 7, DESTAQUES: 6, POSICOES: 7, APOIADORES: 6, CHAMADA: 5, COMPARTILHE: 6 };
/** Até onde as listas das cartelas podem ir, em pixels da grade (a tela tem 480). */
export const RODAPE = 462;

/** Onde começam e que passo têm os placares de uma cartela: placa grande até 4, compacta até 8, e menor com 10. */
export function gradeDosPlacares(n: number): { topo: number; alto: number } {
  if (n <= 4) return { topo: 92, alto: 86 };
  const topo = n > 8 ? 80 : 90;
  return { topo, alto: Math.min(44, Math.floor((RODAPE - topo) / n)) };
}

/** A Seleção: cartão grande até 4 Posições; com as 7 da T4 (ADR-0148), cartões baixos que cabem na tela. */
export const gradeDaSelecao = (n: number): { topo: number; alto: number } => ({ topo: 88, alto: n > 4 ? Math.min(60, Math.floor((RODAPE - 88) / n)) : 86 });

/** Passo das linhas das Chances: com 2 blocos, cada um tem 176 de altura (19 por linha com 8 Times, 15 com 10). */
export const passoDasChances = (blocos: number, linhas: number): number => (blocos > 1 ? Math.min(19, Math.floor(154 / linhas)) : Math.min(36, Math.floor(320 / linhas)));

interface CartelaDoResumo {
  cartela: Cartela;
  serie?: Serie;
  etapa?: EtapaDoPlacar;
}

/** Quais cartelas este Resumo mostra, na ordem. */
function cartelasDoResumo(dados: DadosDoResumo): CartelaDoResumo[] {
  const cartelas: Cartela[] = ['ABERTURA'];
  if (dados.craqueDaTemporada || dados.fimDaTemporada) {
    // Resumo da Temporada: campeão, Craque eleito, artilheiro e goleiro.
    if (dados.fimDaTemporada && dados.campeao) cartelas.push('CAMPEAO');
    if (dados.craqueDaTemporada) cartelas.push('CRAQUE');
    if (dados.fimDaTemporada?.artilheiro || dados.fimDaTemporada?.goleiro) cartelas.push('DESTAQUES');
    if (dados.fimDaTemporada && dados.destaques?.length) cartelas.push('POSICOES');
    if (dados.fimDaTemporada?.apoiadores?.length) cartelas.push('APOIADORES');
  }
  else {
    if (dados.craqueDaRodada || dados.craqueDaRodadaB) cartelas.push('CRAQUE');
    // Amistosos (ADR-0129): uma cartela só, antes dos placares da disputa, para o jogo que vale fechar o dia (ADR-0139).
    if (dados.amistosos?.length) cartelas.push('AMISTOSOS');
    if (dados.placares.length) cartelas.push('PLACARES');
    if (dados.destinosDaCopa) cartelas.push('DESTINOS');
    if (dados.final?.length) cartelas.push('FINALISTAS');
    if (dados.campeao || dados.campeaoCopa || dados.campeaoSupercopa || dados.mundial?.campeao) cartelas.push('CAMPEAO');
    // Mundial da Mata (ADR-0211): os prêmios individuais, no lugar do Craque.
    if (dados.mundial?.premios?.length) cartelas.push('PREMIOS');
    if (dados.jaCampeao?.length) cartelas.push('JA_CAMPEAO');
    if (dados.fase === 'LIGA') cartelas.push('TABELA');
    // Última Rodada dos pontos corridos: quem sobe e quem cai (no lugar das Chances).
    if (dados.corridos?.ultima && dados.tabelaB) cartelas.push('ACESSO');
    if (dados.fase === 'LIGA' && dados.chances?.length) cartelas.push('CHANCES');
    if (dados.totalNovos > 0) cartelas.push('NOVOS');
    if (dados.destaques?.length) cartelas.push('POSICOES');
    if (dados.candidatos.length) cartelas.push('CANDIDATOS');
  }
  cartelas.push('CHAMADA', 'COMPARTILHE');
  // Com Série B: cada cartela por Série vira duas, a da A e a da B (se a B tiver o que mostrar).
  const comSeries = !!dados.tabelaB || !!dados.destaques?.some((x) => x.serie === 'B');
  const lista: CartelaDoResumo[] = cartelas.flatMap((cartela): CartelaDoResumo[] => {
    // Copa (ADR-0137) e Supercopa: cartelas de placares separadas por etapa.
    if (cartela === 'PLACARES' && etapasDosPlacares(dados).length) return etapasDosPlacares(dados).map((etapa) => ({ cartela, etapa }));
    if (cartela === 'JA_CAMPEAO') return dados.jaCampeao!.map((j) => ({ cartela, ...(j.serie ? { serie: j.serie } : {}) }));
    if (!comSeries || !POR_SERIE.has(cartela)) return [{ cartela }];
    return (['A', 'B'] as const).filter((serie) => {
      const x = dadosDaSerie(dados, serie);
      return cartela === 'PLACARES' ? x.placares.length > 0 : cartela === 'TABELA' ? x.tabela.length > 0 : cartela === 'POSICOES' ? (x.destaques?.length ?? 0) > 0 : x.candidatos.length > 0;
    }).map((serie) => ({ cartela, serie }));
  });
  // Campeão e Craque da Temporada: com Série B, uma cartela para cada Série.
  const dupla = (cartela: Cartela, temB: boolean) => {
    const k = lista.findIndex((x) => x.cartela === cartela);
    if (k >= 0 && temB) lista.splice(k, 1, { cartela, serie: 'A' }, { cartela, serie: 'B' });
  };
  dupla('CAMPEAO', !!dados.campeaoB);
  dupla('CRAQUE', !!(dados.craqueDaTemporadaB || (dados.craqueDaRodada && dados.craqueDaRodadaB)));
  // Só a B tem Craque da Rodada (a A ficou sem Candidatos): a cartela é da B.
  if (!dados.craqueDaRodada && dados.craqueDaRodadaB && !dados.craqueDaTemporada) {
    const k = lista.findIndex((x) => x.cartela === 'CRAQUE');
    if (k >= 0) lista[k] = { cartela: 'CRAQUE', serie: 'B' };
  }
  return lista;
}

export class RoteiroResumo extends RoteiroEmSequencia<SegmentoResumo> {
  constructor(
    readonly dados: DadosDoResumo,
    minimos: MinimosDaNarracao = {},
  ) {
    super(
      emSequencia(
        cartelasDoResumo(dados),
        ({ cartela }, i) => Math.max(DURACAO_BASE[cartela], minimos[i]?.antes ?? 0),
        (item, tempo) => ({ tipo: 'ABERTURA', ...item, ...tempo }),
      ),
    );
  }
}

// ---------------------------------------------------------------- narração

const curto = (t: TimeId) => FALA_DO_TIME[t].curto;
/** "Nas Quartas de final", "Na Semifinal" → falado como "Nas Semifinais" (ADR-0137). */
const naEtapa = (e: EtapaDoPlacar) => (e === 'MUNDIAL' ? 'No Mundial da Mata' : e === 'SUPERCOPA' ? 'Na Supercopa' : e === 'SEMIFINAL' ? 'Nas Semifinais' : e === 'QUARTAS' ? 'Nas Quartas de final' : e === 'OITAVAS' ? 'Nas Oitavas de Clássico' : `Na ${NOME_DA_ETAPA_DA_COPA[e]}`);
const dasEtapas = (e: EtapaDoPlacar) => naEtapa(e).replace(/^Nas /, 'das ').replace(/^Na /, 'da ').replace(/^No /, 'do ');
/** Título da cartela de placares de uma etapa da Copa ou da Supercopa. */
const tituloDaEtapa = (e: EtapaDoPlacar) => (e === 'MUNDIAL' ? 'Mundial' : e === 'SUPERCOPA' ? 'Supercopa' : e === 'SEMIFINAL' ? 'Semifinais' : e === 'QUARTAS' ? 'Quartas' : e === 'OITAVAS' ? 'Oitavas' : NOME_DA_ETAPA_DA_COPA[e]);
/** "da Rodada 3", "das Semifinais". */
const daRodada = (r: { fase: 'LIGA' | 'MATA_MATA'; rodada: number }, copaDeVinte = false) => {
  const n = nomeDaRodada(r.fase, r.rodada, copaDeVinte);
  return n.startsWith('Rodada') ? `da ${n}` : n === 'Semifinais' ? 'das Semifinais' : `da ${n}`;
};

export function narracaoDoResumo(roteiro: RoteiroResumo): Fala[] {
  const d = roteiro.dados;
  const falas: Fala[] = [];
  roteiro.segmentos.forEach((s, i) => {
    let texto = '';
    // Com Série B, a fala de placares, tabela e Candidatos é só da Série da cartela.
    const x = dadosDaSerie(d, s.serie, s.etapa);
    const naSerie = s.etapa ? `${naEtapa(s.etapa)}: ` : s.serie ? `Na Série ${s.serie}, ` : '';
    switch (s.cartela) {
      case 'ABERTURA':
        texto = d.fimDaTemporada
          ? `Acabou a Temporada ${d.temporada} do Varzeão da Mata! Bora pro resumo!`
          : d.craqueDaTemporada
          ? `Chegou a hora! Quem é o Craque da Temporada ${d.temporada} do Varzeão da Mata?`
          : d.mundial?.campeao
            ? 'Acabou o Mundial da Mata! O torneio mais raro do Varzeão tem campeão!'
          : d.mundial
            ? `Fim ${d.mundial.fase === 'Semifinal' ? 'das Semifinais' : `das ${d.mundial.fase}`} do Mundial da Mata! Bora pro resumo!`
          : d.campeaoSupercopa
            ? 'Acabou a Supercopa do Varzeão da Mata!'
          : d.campeaoCopa
            ? 'Acabou a Final da Copa do Varzeão da Mata!'
          : d.campeao && d.corridos
            ? 'Acabou a Liga do Varzeão da Mata! Temos campeão!'
          : d.jaCampeao?.length
            ? `Fim da Rodada ${d.rodada} no Varzeão da Mata, e já tem campeão!`
          : d.campeao
            ? 'Acabou a Final do Varzeão da Mata!'
          : etapasDosPlacares(d).length
            ? `Fim ${etapasDosPlacares(d).map(dasEtapas).join(' e ')} da Copa! Bora pro resumo!`
            : d.final?.length
              ? 'Fim das Semifinais no Varzeão da Mata! Bora pro resumo!'
              : d.fase === 'LIGA'
              ? `Fim da Rodada ${d.rodada} no Varzeão da Mata! Bora pro resumo!`
              : 'Fim do dia de mata-mata no Varzeão da Mata!';
        break;
      case 'DESTINOS': {
        const { direto, repescagem } = d.destinosDaCopa!;
        const nomes = direto.map(curto);
        texto = `Direto nas Quartas: ${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}! Na Repescagem de amanhã, ${repescagem.map((j) => `${curto(j.mandante)} contra ${curto(j.visitante)}`).join(', e ')}!`;
        break;
      }
      case 'FINALISTAS': {
        const jogos = d.final ?? [];
        const confronto = (j: (typeof jogos)[number]) => `${curto(j.mandante)} contra ${curto(j.visitante)}`;
        const quando = `Amanhã, às ${jogos[0]!.hora} horas, no Varzeão!`;
        texto = d.mundial?.proxima === 'Final'
          ? `Tá definida a Final do Mundial da Mata: ${confronto(jogos[0]!)}! ${quando}`
          : d.mundial?.proxima
          ? `Tão definidas as ${d.mundial.proxima === 'Semifinal' ? 'Semifinais' : d.mundial.proxima} do Mundial da Mata: ${jogos.map(confronto).join('; ')}! Amanhã no Varzeão, a partir das ${jogos[0]!.hora} horas!`
          : d.proximaEtapa === 'SEMIFINAL'
          ? `Tão definidas as Semifinais da Copa: ${jogos.map(confronto).join('; e ')}! ${quando}`
          : d.proximaEtapa
          ? `Tá definida a Final da Copa: ${confronto(jogos[0]!)}! ${quando}`
          : jogos.length > 1
          ? `Tá definida a Final! Na Série A, ${confronto(jogos.find((j) => j.serie !== 'B') ?? jogos[0]!)}. Na Série B, ${confronto(jogos.find((j) => j.serie === 'B') ?? jogos[1]!)}. ${quando}`
          : `Tá definida a Final: ${confronto(jogos[0]!)}! ${quando}`;
        break;
      }
      case 'CAMPEAO': {
        const t = s.serie === 'B' ? d.campeaoB! : (d.mundial?.campeao ?? d.campeao ?? d.campeaoCopa ?? d.campeaoSupercopa!);
        texto = d.mundial?.campeao
          ? `${artigo(t, true)} ${curto(t)} é campeão do Mundial da Mata! A estrela branca, a mais rara do Varzeão, vai pro escudo! ${FALA_DO_TIME[t].bordao}`
          : s.serie === 'B'
          ? `Na Série B, ${artigo(t)} ${curto(t)} é campeão! ${FALA_DO_TIME[t].bordao}`
          : !d.campeao && !d.campeaoCopa && d.campeaoSupercopa
            ? `${artigo(t, true)} ${curto(t)} é campeão da Supercopa da Temporada ${d.temporada}! ${FALA_DO_TIME[t].bordao}`
          : !d.campeao && d.campeaoCopa
            ? `${artigo(t, true)} ${curto(t)} é campeão da Copa da Temporada ${d.temporada}! ${FALA_DO_TIME[t].bordao}`
            : `${artigo(t, true)} ${curto(t)} é campeão da Temporada ${d.temporada}! ${FALA_DO_TIME[t].bordao}`;
        break;
      }
      case 'PREMIOS': {
        // Pela Posição e pelo Time, como na Seleção: os nomes estão na tela.
        const lista = d.mundial?.premios ?? [];
        texto = `Os prêmios do Mundial! ${lista.map((p) => `${NOME_DO_PREMIO_DO_MUNDIAL[p.premio]}: ${apelidoFalavel(p.apelido) ?? `${aPosicao(p.posicao, ehFeminina(d, p.username))} ${doTime(p.time)}`}, ${p.legenda.replace(/^1 /, 'um ').replace(/,/g, ' vírgula ')}`).join('. ')}.`;
        break;
      }
      case 'JA_CAMPEAO': {
        const j = d.jaCampeao!.find((y) => y.serie === s.serie) ?? d.jaCampeao![0]!;
        texto = `${s.serie ? `Na Série ${s.serie}, ${artigo(j.time)}` : artigo(j.time, true)} ${curto(j.time)} já é campeão, com ${j.faltam === 1 ? 'uma Rodada' : `${POR_EXTENSO_NO_FEMININO[j.faltam] ?? j.faltam} Rodadas`} por jogar! ${FALA_DO_TIME[j.time].bordao}`;
        break;
      }
      case 'ACESSO': {
        const { sobem, caem } = acessoEQueda(d);
        texto = `Sobem para a Série A ${comArtigos(sobem)}. E caem para a Série B ${comArtigos(caem)}.`;
        break;
      }
      case 'CRAQUE': {
        const t = s.serie === 'B' ? d.craqueDaTemporadaB : d.craqueDaTemporada;
        const naSerieDoCraque = s.serie ? `Na Série ${s.serie}: ` : '';
        if (!t) {
          const c = (s.serie === 'B' ? d.craqueDaRodadaB : d.craqueDaRodada)!;
          const quem = apelidoFalavel(c.apelido) ? `${apelidoFalavel(c.apelido)}, ${nomeDaPosicao(c.posicao, ehFeminina(d, c.username))} ${doTime(c.time)}` : `${aPosicao(c.posicao, ehFeminina(d, c.username))} ${doTime(c.time)}`;
          texto = naSerieDoCraque + (c.votos > 0
            ? `O Craque ${daRodada(c, d.copaDeVinte)}, eleito pela torcida com ${c.votos} ${c.votos === 1 ? 'voto' : 'votos'}, é ${quem}!`
            : `Ninguém votou, então o Craque ${daRodada(c, d.copaDeVinte)} ficou com a maior nota: ${quem}!`);
          break;
        }
        texto = `${naSerieDoCraque}Com ${t.votos} ${t.votos === 1 ? 'voto' : 'votos'} da torcida, o Craque da Temporada é ${apelidoFalavel(t.apelido) ? `${apelidoFalavel(t.apelido)}, ${nomeDaPosicao(t.posicao, ehFeminina(d, t.username))} ${doTime(t.time)}` : `${aPosicao(t.posicao, ehFeminina(d, t.username))} ${doTime(t.time)}`}! Nota média ${t.notaMedia.toFixed(1).replace('.', ',')}.`;
        break;
      }
      case 'DESTAQUES': {
        const f = d.fimDaTemporada!;
        const partes: string[] = [];
        if (f.artilheiro) partes.push(`O artilheiro foi ${apelidoFalavel(f.artilheiro.apelido) ?? `${aPosicao(f.artilheiro.posicao, ehFeminina(d, f.artilheiro.username))} ${doTime(f.artilheiro.time)}`}, com ${f.artilheiro.gols} ${f.artilheiro.gols === 1 ? 'gol' : 'gols'}.`);
        if (f.goleiro) partes.push(`E ${ehFeminina(d, f.goleiro.username) ? 'a melhor goleira foi' : 'o melhor goleiro foi'} ${apelidoFalavel(f.goleiro.apelido) ? `${apelidoFalavel(f.goleiro.apelido)}, ${doTime(f.goleiro.time)}` : `${ehFeminina(d, f.goleiro.username) ? 'a' : 'o'} ${doTime(f.goleiro.time)}`}, nota média ${f.goleiro.notaMedia.toFixed(1).replace('.', ',')}.`);
        texto = partes.join(' ');
        break;
      }
      case 'POSICOES': {
        // Pelo apelido, com a Posição e o Time (ADR-0237); sem apelido falável, só a Posição e o Time. Nunca pelo @.
        const lista = x.destaques ?? [];
        const selecao = `${s.serie ? `Na Série ${s.serie}, a` : 'A'} Seleção ${d.fimDaTemporada ? 'da Temporada' : 'da Rodada'}`;
        const pos = (j: (typeof lista)[number]) => ehFeminina(d, j.username);
        // Com as 7 Posições (T4), sem o nome do Destaque (Muralha, Garçom...), que está na tela.
        if (lista.length > 4) {
          const quem = lista.map((j) => `${nomeDaPosicao(j.posicao, pos(j))} ${doTime(j.time)}`);
          if (lista.some((j) => apelidoFalavel(j.apelido))) {
            texto = `${selecao}! ${lista.map((j, k) => `${quem[k]!.replace(/^./, (c) => c.toUpperCase())}${apelidoFalavel(j.apelido) ? `, ${apelidoFalavel(j.apelido)}` : ''}`).join('. ')}.`;
            break;
          }
          texto = `${selecao}! ${quem[0]!.replace(/^./, (c) => c.toUpperCase())}, ${quem.slice(1, -1).join(', ')} e ${quem.at(-1)}.`;
          break;
        }
        const quem = lista.map((j) => `${DESTAQUE_DA_POSICAO[j.posicao]}: ${apelidoFalavel(j.apelido) ? `${apelidoFalavel(j.apelido)}, ${nomeDaPosicao(j.posicao, pos(j))}` : aPosicao(j.posicao, pos(j))} ${doTime(j.time)}`);
        texto = `${selecao}, a maior nota de cada posição! ${quem.join('. ')}.`;
        break;
      }
      case 'APOIADORES': {
        // O Narrador agradece sem falar @ nem valor: os nomes estão na tela.
        const n = d.fimDaTemporada!.apoiadores!.length;
        texto = `Valeu ${n === 1 ? 'a quem apoiou' : `aos ${n} apoiadores que bancaram`} o Varzeão nessa Temporada! Quer apoiar também? O link está na bio.`;
        break;
      }
      case 'AMISTOSOS':
      case 'PLACARES':
        texto =
          (s.cartela === 'AMISTOSOS' ? 'Nos Amistosos do dia, sem valer pontos: ' : naSerie) +
          (s.cartela === 'AMISTOSOS' ? d.amistosos ?? [] : x.placares)
            .map((p) => {
              const [a, b, ga, gb] = p.golsMandante >= p.golsVisitante ? [p.mandante, p.visitante, p.golsMandante, p.golsVisitante] : [p.visitante, p.mandante, p.golsVisitante, p.golsMandante];
              if (ga === gb) return p.penaltis ? `${curto(a)} e ${curto(b)} empataram, e a decisão foi nos pênaltis` : `${curto(a)} e ${curto(b)} empataram em ${ga} a ${gb}`;
              return `${curto(a)} venceu ${artigo(b)} ${curto(b)} por ${ga} a ${gb}`;
            })
            .join('. ') + '.';
        break;
      case 'TABELA': {
        if (!s.serie && d.grupos?.length) {
          // Com Grupos (ADR-0064): quem lidera cada um.
          texto = d.grupos
            .map((g) => {
              const g1 = g.tabela[0]!;
              const naPonta = g.tabela.filter((l) => l.pontos === g1.pontos).map((l) => curto(l.time));
              const no = NOME_DO_GRUPO[g.grupo].replace(/^Grupo d/, 'No Grupo d');
              if (naPonta.length === g.tabela.length) return `${no}, tudo igual.`;
              if (naPonta.length > 1) return `${no}, ${naPonta.slice(0, -1).join(', ')} e ${naPonta.at(-1)} dividem a ponta com ${g1.pontos} pontos.`;
              return `${no}, ${artigo(g1.time)} ${curto(g1.time)} lidera com ${g1.pontos} ${g1.pontos === 1 ? 'ponto' : 'pontos'}.`;
            })
            .join(' ');
          break;
        }
        const l1 = x.tabela[0]!;
        const ponta = x.tabela.filter((l) => l.pontos === l1.pontos).map((l) => curto(l.time));
        const lista = ponta.length > 1 ? `${ponta.slice(0, -1).join(', ')} e ${ponta[ponta.length - 1]}` : '';
        const naTabela = s.serie ? `Na tabela da Série ${s.serie}` : 'Na tabela';
        texto = d.corridos?.ultima
          ? `${naTabela}, ${artigo(l1.time)} ${curto(l1.time)} terminou na frente, com ${l1.pontos} pontos.`
          : ponta.length === x.tabela.length
            ? `${naTabela}, tudo igual: todo mundo com ${l1.pontos} ${l1.pontos === 1 ? 'ponto' : 'pontos'}.`
            : ponta.length > 1
              ? `${naTabela}, ${lista} dividem a ponta com ${l1.pontos} pontos.`
              : `${naTabela}, ${artigo(l1.time)} ${curto(l1.time)} lidera com ${l1.pontos} ${l1.pontos === 1 ? 'ponto' : 'pontos'}.`;
        break;
      }
      case 'CHANCES':
        texto = d.fimDaFaseDeLiga ? falaDoFimDaFaseDeLiga(d.chances ?? []) : falaDasChances(d.chances ?? []);
        break;
      case 'NOVOS': {
        // Os apelidos de quem está na tela (ADR-0237); os outros entram no "e mais".
        const nomes = d.novosContratados.flatMap((n) => apelidoFalavel(n.apelido) ?? []);
        if (nomes.length) {
          const resto = d.totalNovos - nomes.length;
          const todos = resto > 0 ? [...nomes, `mais ${resto}`] : nomes;
          texto = d.totalNovos === 1
            ? `Chegou um novo contratado na Liga: ${nomes[0]}. Boas-vindas!`
            : `Chegaram ${d.totalNovos} novos contratados na Liga: ${todos.slice(0, -1).join(', ')} e ${todos.at(-1)}. Sejam bem-vindos!`;
          break;
        }
        texto = d.totalNovos === 1 ? 'Chegou um novo contratado na Liga. Seja bem-vindo!' : `Chegaram ${d.totalNovos} novos contratados na Liga. Sejam bem-vindos!`;
        break;
      }
      case 'CANDIDATOS': {
        const [melhor] = x.candidatos;
        texto = `${s.serie ? `Na Série ${s.serie}, esses` : 'Esses'} são os candidatos a Craque ${d.votacao === 'TEMPORADA' ? 'da Temporada, os melhores do campeonato' : 'da Rodada'}.${melhor ? ` A maior nota foi ${apelidoFalavel(melhor.apelido) ? `de ${apelidoFalavel(melhor.apelido)}` : `d${aPosicao(melhor.posicao, ehFeminina(d, melhor.username))} ${doTime(melhor.time)}`}.` : ''}`;
        break;
      }
      case 'CHAMADA':
        texto = d.mundial?.campeao
          ? 'Amanhã a Supercopa abre a Temporada. Quer jogar? Comente ENTRO, o time e a posição!'
          : d.mundial
          ? 'Amanhã tem mais Mundial da Mata. Quer jogar? Comente ENTRO, o time e a posição!'
          : d.fimDaTemporada?.proxima
          ? `A Temporada ${d.fimDaTemporada.proxima.numero} começa ${diaFalado(d.fimDaTemporada.proxima.inicio)}. Quer jogar? Comente ENTRO, o time e a posição!`
          : d.candidatos.length
          ? `Vote no seu Craque${d.votacao === 'TEMPORADA' ? ' da Temporada' : ''} ${d.tabelaB ? 'de cada série comentando a letra e o número, como A3 ou B3' : 'comentando só o número dele'}, ou pelo site.${d.votacao === 'TEMPORADA' ? ' O resultado sai amanhã às sete da noite!' : ''}`
          : 'A próxima Temporada vem aí. Quer jogar? Comente ENTRO, o time e a posição!';
        break;
      case 'COMPARTILHE':
        texto = 'Curtiu? Compartilha com a galera e chama mais gente pro Varzeão! Pra entrar, é só comentar ENTRO, o time e a posição.';
        break;
    }
    falas.push({ id: `resumo-${i}`, texto, inicio: s.inicio + 0.35, limite: s.fim, tom: s.cartela === 'ABERTURA' ? 'animado' : 'normal', segmento: i, parte: 'antes' });
  });
  return falas;
}

/** Nome de um bloco das Chances na fala: "No Grupo do Barro", "Na Série A", ou nada. */
function noBloco(b: NonNullable<DadosDoResumo['chances']>[number], varios: boolean): string {
  if (b.grupo) return NOME_DO_GRUPO[b.grupo].replace(/^Grupo d/, 'No Grupo d');
  return varios && b.serie ? `Na Série ${b.serie}` : '';
}

/** "67", "menos de 1", "mais de 99" (o "por cento" vai só no último número da lista). */
function numeroFalado(p: number): string {
  const x = porcentagem(p);
  return x === '<1%' ? 'menos de 1' : x === '>99%' ? 'mais de 99' : x.slice(0, -1);
}

/** "a Arara", "o Lobo-guará, com 67" ... "e a Sucuri, com 53 por cento". */
function listaComChances(itens: { time: TimeId; certo: string | null; p: number }[]): string {
  const ultimoNumero = itens.map((i) => i.certo === null).lastIndexOf(true);
  const partes = itens.map((i, k) => `${artigo(i.time)} ${curto(i.time)}, ${i.certo ?? `com ${numeroFalado(i.p)}${k === ultimoNumero ? ' por cento' : ''}`}`);
  return partes.length <= 1 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')}, e ${partes.at(-1)}`;
}

/**
 * Fala da cartela das Chances (ADR-0099): só o que está na tela. Em cada bloco, todos os Times
 * com mais chance de Semifinal (tantos quantas são as vagas) e todos com mais risco de cair
 * (tantos quantos caem), com a porcentagem ou o selo, quando já é certo.
 */
export function falaDasChances(blocos: NonNullable<DadosDoResumo['chances']>): string {
  if (blocos.some((b) => b.corridos)) return falaDasChancesNosCorridos(blocos);
  const partes = ['Hora da matemática! Simulamos os jogos que faltam.'];
  const garantido = (t: TimeId) => (FALA_DO_TIME[t].artigo === 'a' ? 'já garantida' : 'já garantido');
  for (const b of blocos) {
    const no = noBloco(b, blocos.length > 1);
    const frase: string[] = [];
    const semi = b.times
      .filter((c) => c.certezaSemifinal !== 'ELIMINADO')
      .sort((x, y) => y.semifinal - x.semifinal)
      .slice(0, b.classificam)
      .map((c) => ({ time: c.time, p: c.semifinal, certo: c.certezaSemifinal === 'GARANTIDO' ? garantido(c.time) : null }));
    if (semi.length) frase.push(`com mais chances de semifinal, ${listaComChances(semi)}`);
    if (b.caem > 0) {
      const cair = b.times
        .filter((c) => c.certezaQueda !== 'SALVO')
        .sort((x, y) => y.queda - x.queda)
        .slice(0, b.caem)
        .map((c) => ({ time: c.time, p: c.queda, certo: c.certezaQueda === 'CAIU' ? 'que já caiu' : null }));
      if (cair.length) frase.push(`com mais risco de cair, ${listaComChances(cair)}`);
    }
    if (!frase.length) continue;
    const texto = frase.join('. E ');
    partes.push(no ? `${no}, ${texto}.` : `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`);
  }
  return partes.join(' ');
}

/**
 * Pontos corridos (ADR-0187): em cada Série, até 3 Times com mais chance de título (ou o campeão,
 * se já é certo) e quem mais deve subir (B) ou cair (A), tantos quantas são as vagas.
 */
function falaDasChancesNosCorridos(blocos: NonNullable<DadosDoResumo['chances']>): string {
  const partes = ['Hora da matemática! Simulamos os jogos que faltam.'];
  for (const b of blocos) {
    const no = noBloco(b, blocos.length > 1);
    const frase: string[] = [];
    const campeao = b.times.find((c) => c.certezaSemifinal === 'GARANTIDO');
    const titulo = b.times.filter((c) => c.certezaSemifinal === null && c.semifinal >= 0.01).sort((x, y) => y.semifinal - x.semifinal).slice(0, 3);
    if (campeao) frase.push(`${artigo(campeao.time)} ${curto(campeao.time)} já é campeão`);
    else if (titulo.length) frase.push(`com mais chances de título, ${listaComChances(titulo.map((c) => ({ time: c.time, p: c.semifinal, certo: null })))}`);
    const sobe = b.times.filter((c) => c.acesso !== undefined && c.certezaAcesso !== 'ELIMINADO').sort((x, y) => y.acesso! - x.acesso!).slice(0, b.classificam);
    if (sobe.length) frase.push(`com mais chances de subir, ${listaComChances(sobe.map((c) => ({ time: c.time, p: c.acesso!, certo: c.certezaAcesso === 'GARANTIDO' ? 'que já subiu' : null })))}`);
    const cai = b.caem > 0 ? b.times.filter((c) => c.certezaQueda !== 'SALVO').sort((x, y) => y.queda - x.queda).slice(0, b.caem) : [];
    if (cai.length) frase.push(`com mais risco de cair, ${listaComChances(cai.map((c) => ({ time: c.time, p: c.queda, certo: c.certezaQueda === 'CAIU' ? 'que já caiu' : null })))}`);
    if (!frase.length) continue;
    const texto = frase.join('. E ');
    partes.push(no ? `${no}, ${texto}.` : `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`);
  }
  return partes.join(' ');
}

/** "o Lobo-guará e a Capivara", "o Tamanduá, o Leão, a Sucuri e o Tatu". */
function comArtigos(ts: readonly TimeId[]): string {
  const nomes = ts.map((t) => `${artigo(t)} ${curto(t)}`);
  return nomes.length <= 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`;
}

/**
 * Fala da cartela "Fim da Fase de Liga" (ADR-0099), no Resumo da última Rodada: em cada bloco,
 * quem foi à Semifinal e quem caiu, na ordem da tabela.
 */
export function falaDoFimDaFaseDeLiga(blocos: NonNullable<DadosDoResumo['chances']>): string {
  const partes = ['Fim da Fase de Liga! A conta fechou.'];
  for (const b of blocos) {
    const no = noBloco(b, blocos.length > 1);
    const frase: string[] = [];
    const semi = b.times.filter((c) => c.certezaSemifinal === 'GARANTIDO').map((c) => c.time);
    const caem = b.times.filter((c) => c.certezaQueda === 'CAIU').map((c) => c.time);
    if (semi.length) frase.push(`na semifinal, ${comArtigos(semi)}`);
    if (caem.length) frase.push(`${caem.length > 1 ? 'caem' : 'cai'} para a Série B ${comArtigos(caem)}`);
    if (!frase.length) continue;
    const texto = frase.join('. E ');
    partes.push(no ? `${no}, ${texto}.` : `${texto.charAt(0).toUpperCase()}${texto.slice(1)}.`);
  }
  return partes.join(' ');
}

const POR_EXTENSO_NO_FEMININO: Readonly<Record<number, string>> = { 2: 'duas', 3: 'três', 4: 'quatro', 5: 'cinco' };

/** Quem sobe da B e quem cai da A no fim dos pontos corridos, na ordem da tabela. */
export function acessoEQueda(d: Pick<DadosDoResumo, 'tabela' | 'tabelaB' | 'caem' | 'corridos'>): { sobem: TimeId[]; caem: TimeId[] } {
  return { sobem: (d.tabelaB ?? []).slice(0, d.corridos?.sobem ?? 0).map((l) => l.time), caem: d.caem ? d.tabela.slice(-d.caem).map((l) => l.time) : [] };
}

const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** "no domingo, dia 8" / "na segunda, dia 16". */
function diaFalado(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number) as [number, number, number];
  const dia = DIAS_DA_SEMANA[new Date(Date.UTC(a, m - 1, d, 12)).getUTCDay()]!;
  return `${dia === 'sábado' || dia === 'domingo' ? 'no' : 'na'} ${dia}, dia ${d}`;
}

/** "08/11". */
function diaCurto(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

/** "a" / "o" (ou "A" / "O" no começo da frase). */
function artigo(t: TimeId, maiuscula = false): string {
  const a = FALA_DO_TIME[t].artigo;
  return maiuscula ? a.toUpperCase() : a;
}

// ---------------------------------------------------------------- desenho

export interface OpcoesResumo {
  fonteDisplay?: string;
  fonteTexto?: string;
  escudo?: CanvasImageSource;
}

const suave = (f: number) => f * f * (3 - 2 * f);
const entre = (f: number, a: number, b: number) => suave(Math.min(1, Math.max(0, (f - a) / (b - a))));

export function desenharQuadroResumo(ctx: CanvasRenderingContext2D, roteiro: RoteiroResumo, tVideo: number, o: OpcoesResumo = {}): void {
  const pin = new Pincel(ctx);
  const display = o.fonteDisplay ?? FONTE_DISPLAY;
  const texto = o.fonteTexto ?? FONTE_TEXTO;
  const q = roteiro.em(tVideo);
  const d = roteiro.dados;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(cenario(), 0, 0, COLUNAS * pin.px, LINHAS * pin.px);
  veu(pin, 0.84);

  // Entrada escalonada dos itens: o item k aparece em `aparece(k)` segundos.
  const aparece = (k: number, passo = 0.35, atraso = 0.5) => entre(q.tempo, atraso + k * passo, atraso + k * passo + 0.35);
  const serie = q.segmento.serie;
  const ds = dadosDaSerie(d, serie, q.segmento.etapa);
  const titulo = (t: string) => {
    pin.tabua(COLUNAS / 2 - 90, 34, 180, 34);
    pin.texto(t, COLUNAS / 2, 51, pin.caber(t, 160, 24, display), display, COR.amarelo, { contorno: COR.contorno });
    // Plaquinha da Série pendurada embaixo do título (ADR-0017).
    if (serie) {
      pin.placa(COLUNAS / 2 - 34, 64, 68, 20, { fundo: serie === 'A' ? COR.amarelo : COR.placa, sombra: COR.contorno, degrau: 2 });
      pin.texto(`Série ${serie}`, COLUNAS / 2, 74, 15, display, COR.tinta);
    }
  };

  switch (q.segmento.cartela) {
    case 'ABERTURA': {
      if (o.escudo) desenharEscudoDaLiga(pin, o.escudo, COLUNAS / 2, 150 - (1 - entre(q.tempo, 0, 0.6)) * 12, 120);
      pin.ctx.globalAlpha = entre(q.tempo, 0.3, 0.8);
      const [linha1, linha2] = d.fimDaTemporada ? ['Resumo da', `Temporada ${d.temporada}`] : d.craqueDaTemporada ? ['O Craque da', 'Temporada'] : d.mundial ? ['Mundial da Mata', d.mundial.fase === 'Semifinal' ? 'Semifinais' : d.mundial.fase] : ['Resumo da', nomeDaRodada(d.fase, d.rodada, d.copaDeVinte)];
      pin.texto(linha1, COLUNAS / 2, 245, 26, display, COR.placa, { contorno: COR.mata });
      pin.texto(linha2, COLUNAS / 2, 280, pin.caber(linha2, 230, 48, display), display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
      if (!d.fimDaTemporada) pin.texto(d.mundial ? `${d.mundial.edicao}ª edição` : `Temporada ${d.temporada}`, COLUNAS / 2, 314, 10, texto, COR.placa, { peso: 600 });
      pin.ctx.globalAlpha = 1;
      break;
    }
    case 'AMISTOSOS':
    case 'PLACARES': {
      const amistosos = q.segmento.cartela === 'AMISTOSOS';
      titulo(amistosos ? 'Amistosos' : q.segmento.etapa === 'MUNDIAL' && d.mundial ? `${d.mundial.fase === 'Semifinal' ? 'Semis' : d.mundial.fase} do Mundial` : q.segmento.etapa ? tituloDaEtapa(q.segmento.etapa) : 'Placares');
      const lista = amistosos ? (d.amistosos ?? []) : ds.placares;
      // Até 4 jogos, um por placa grande; com 8 (a Série A com 16 Times, ADR-0058), placas compactas.
      const compacto = lista.length > 4;
      // Com 10 (a Fase do Clássico com 20 Times, ADR-0093), elas encolhem para caber até o rodapé.
      const { topo, alto } = gradeDosPlacares(lista.length);
      const sobe = compacto ? Math.ceil((44 - alto) / 2) : 0;
      lista.forEach((p, k) => {
        const a = aparece(k, compacto ? 0.22 : 0.35);
        if (a <= 0) return;
        const y = topo + k * alto;
        const dx = (1 - a) * -COLUNAS;
        pin.ctx.save();
        pin.ctx.translate(dx * pin.px, 0);
        if (compacto) {
          pin.tabua(14, y, 242, alto - 4);
          pin.ctx.translate(0, -sobe * pin.px);
          pin.texto(`${p.hora}h`, 30, y + 20, 8, texto, COR.placaSombra, { peso: 600 });
          desenharEscudo(pin, p.mandante, 44, y + 7, 1.1);
          desenharEscudo(pin, p.visitante, 204, y + 7, 1.1);
          pin.texto(IDENTIDADE[p.mandante].sigla, 92, y + 21, 15, display, COR.placa);
          pin.texto(IDENTIDADE[p.visitante].sigla, 178, y + 21, 15, display, COR.placa);
          // Placas do placar simétricas em torno do centro, com o "x" no meio delas.
          const altoDoPlacar = sobe && p.penaltis ? 20 : 24; // nas placas menores, abre espaço para os pênaltis
          plaquinha(pin, COLUNAS / 2 - 18, y + 8, 18, altoDoPlacar, String(p.golsMandante), display);
          plaquinha(pin, COLUNAS / 2 + 18, y + 8, 18, altoDoPlacar, String(p.golsVisitante), display);
          pin.texto('x', COLUNAS / 2, y + 20, 10, display, COR.placa);
          if (p.penaltis) pin.texto(`pên. ${p.penaltis.mandante} x ${p.penaltis.visitante}`, COLUNAS / 2, y + (sobe ? 33 : 36), 6, texto, COR.amarelo, { peso: 600 });
          pin.ctx.restore();
          return;
        }
        pin.tabua(16, y, 238, 70);
        pin.texto(`${p.hora}h`, COLUNAS / 2, y + 12, 8, texto, COR.placaSombra, { peso: 600 });
        desenharEscudo(pin, p.mandante, 24, y + 20, 1.6);
        desenharEscudo(pin, p.visitante, 214, y + 20, 1.6);
        pin.texto(IDENTIDADE[p.mandante].sigla, 78, y + 40, 18, display, COR.placa);
        pin.texto(IDENTIDADE[p.visitante].sigla, 192, y + 40, 18, display, COR.placa);
        plaquinha(pin, 113, y + 24, 22, 28, String(p.golsMandante), display);
        plaquinha(pin, 157, y + 24, 22, 28, String(p.golsVisitante), display);
        pin.texto('x', COLUNAS / 2, y + 39, 12, display, COR.placa);
        if (p.penaltis) pin.texto(`pênaltis ${p.penaltis.mandante} x ${p.penaltis.visitante}`, COLUNAS / 2, y + 62, 7, texto, COR.amarelo, { peso: 600 });
        pin.ctx.restore();
      });
      break;
    }
    case 'TABELA': {
      titulo('Tabela');
      const x = 14;
      const w = 242;
      pin.tabua(x, 84, w, 360);
      if (!serie && d.grupos?.length) {
        // Dois Grupos de 8 (ADR-0064): um bloco por Grupo, com o nome e o cabeçalho.
        const caemNoGrupo = d.caem ?? 0;
        d.grupos.forEach((g, n) => {
          const topo = 92 + n * 176;
          pin.texto(NOME_DO_GRUPO[g.grupo], x + 12, topo + 8, 13, display, COR.amarelo, { alinhar: 'left', contorno: COR.contorno });
          for (const [rotulo, cx] of [['P', 180], ['J', 204], ['V', 224], ['SG', 244]] as const) pin.texto(rotulo, cx, topo + 8, 9, texto, COR.placaSombra, { peso: 700 });
          g.tabela.forEach((l, k) => {
            const a = aparece(n * g.tabela.length + k, 0.09, 0.4);
            if (a <= 0) return;
            const y = topo + 26 + k * 19;
            pin.ctx.globalAlpha = a;
            const lider = k === 0;
            const caindo = caemNoGrupo > 0 && k >= g.tabela.length - caemNoGrupo;
            const classifica = k < CLASSIFICAM_POR_GRUPO;
            pin.placa(x + 6, y - 6, w - 12, 17, { fundo: lider ? COR.amarelo : caindo ? '#7A2A22' : classifica ? '#3E5A2E' : COR.madeiraEscura, sombra: lider ? '#C99500' : COR.contorno, degrau: 1 });
            const cor = lider ? COR.tinta : COR.placa;
            pin.texto(`${k + 1}`, x + 17, y + 3, 10, display, cor);
            desenharEscudo(pin, l.time, x + 28, y - 4, 0.56);
            pin.texto(curto(l.time), x + 46, y + 3, pin.caber(curto(l.time), 110, 10, display), display, cor, { alinhar: 'left' });
            pin.texto(String(l.pontos), 180, y + 3, 11, display, cor);
            pin.texto(String(l.jogos), 204, y + 3, 9, display, cor);
            pin.texto(String(l.vitorias), 224, y + 3, 9, display, cor);
            pin.texto(l.saldo > 0 ? `+${l.saldo}` : String(l.saldo), 244, y + 3, 9, display, cor);
            pin.ctx.globalAlpha = 1;
          });
        });
        pin.ctx.globalAlpha = aparece(2 * 8, 0.09, 0.4);
        const regra = `2 primeiros: semifinal · ${caemNoGrupo} últimos: Série B`;
        pin.texto(regra, COLUNAS / 2, 458, pin.caber(regra, 236, 10, texto, 600), texto, COR.placa, { peso: 600 });
        pin.ctx.globalAlpha = 1;
        break;
      }
      const cab = 100;
      for (const [rotulo, cx] of [['P', 180], ['J', 204], ['V', 224], ['SG', 244]] as const) pin.texto(rotulo, cx, cab, 9, texto, COR.placaSombra, { peso: 700 });
      // Até 8 Times, uma placa de 40 por linha; com 16 (Série A, ADR-0058), linhas de 21.
      const compacta = ds.tabela.length > 10;
      // Séries de 10 (ADR-0093): a placa encolhe um pouco, e as 10 linhas enchem a tábua.
      const deDez = ds.tabela.length > 8;
      // Zona de queda: os 2 últimos da A com Série B (ADR-0017).
      const caem = serie === 'B' ? 0 : (d.caem ?? (serie === 'A' ? TIMES_QUE_TROCAM_DE_SERIE : 0));
      // Verde: os 4 do Mata-mata; nos pontos corridos (ADR-0187), só quem sobe da B.
      const verde = (k: number) => (d.corridos ? serie === 'B' && k < d.corridos.sobem : k < 4);
      const linha = compacta ? 21 : deDez ? 33 : 40;
      const meio = deDez ? 15 : 18;
      ds.tabela.forEach((l, k) => {
        const a = aparece(k, compacta ? 0.09 : 0.18, 0.4);
        if (a <= 0) return;
        const y = 112 + k * linha;
        if (compacta) {
          pin.ctx.globalAlpha = a;
          const lider = k === 0;
          const caindo = caem > 0 && k >= ds.tabela.length - caem;
          const classifica = verde(k);
          pin.placa(x + 6, y - 6, w - 12, 19, { fundo: lider ? COR.amarelo : caindo ? '#7A2A22' : classifica ? '#3E5A2E' : COR.madeiraEscura, sombra: lider ? '#C99500' : COR.contorno, degrau: 1 });
          const cor = lider ? COR.tinta : COR.placa;
          pin.texto(`${k + 1}`, x + 17, y + 4, 11, display, cor);
          desenharEscudo(pin, l.time, x + 28, y - 4, 0.62);
          pin.texto(curto(l.time), x + 46, y + 4, pin.caber(curto(l.time), 110, 11, display), display, cor, { alinhar: 'left' });
          pin.texto(String(l.pontos), 180, y + 4, 12, display, cor);
          pin.texto(String(l.jogos), 204, y + 4, 10, display, cor);
          pin.texto(String(l.vitorias), 224, y + 4, 10, display, cor);
          pin.texto(l.saldo > 0 ? `+${l.saldo}` : String(l.saldo), 244, y + 4, 10, display, cor);
          pin.ctx.globalAlpha = 1;
          return;
        }
        pin.ctx.globalAlpha = a;
        const lider = k === 0;
        const caindo = caem > 0 && k >= ds.tabela.length - caem;
        const classifica = (deDez || !!d.corridos) && verde(k);
        pin.placa(x + 6, y, w - 12, linha - 6 + (deDez ? 2 : 0), { fundo: lider ? COR.amarelo : caindo ? '#7A2A22' : classifica ? '#3E5A2E' : COR.madeiraEscura, sombra: lider ? '#C99500' : COR.contorno, degrau: 2 });
        const cor = lider ? COR.tinta : COR.placa;
        pin.texto(`${k + 1}`, x + 18, y + meio, 16, display, cor);
        desenharEscudo(pin, l.time, x + 30, y + meio - 13, 1);
        pin.texto(curto(l.time), x + 56, y + meio, pin.caber(curto(l.time), 100, 16, display), display, cor, { alinhar: 'left' });
        pin.texto(String(l.pontos), 180, y + meio, 18, display, cor);
        pin.texto(String(l.jogos), 204, y + meio, 14, display, cor);
        pin.texto(String(l.vitorias), 224, y + meio, 14, display, cor);
        pin.texto(l.saldo > 0 ? `+${l.saldo}` : String(l.saldo), 242, y + meio, 12, display, cor);
        pin.ctx.globalAlpha = 1;
      });
      if (serie) {
        pin.ctx.globalAlpha = aparece(ds.tabela.length, compacta ? 0.09 : 0.18, 0.4);
        const regra = d.corridos ? (serie === 'A' ? `Os ${d.caem ?? 0} últimos caem para a Série B` : `Os ${d.corridos.sobem} primeiros sobem para a Série A`) : serie === 'A' ? 'Os 2 últimos caem para a Série B' : 'Os 2 finalistas do mata-mata sobem';
        pin.texto(regra, COLUNAS / 2, 458, pin.caber(regra, 236, 10, texto, 600), texto, COR.placa, { peso: 600 });
        pin.ctx.globalAlpha = 1;
      }
      break;
    }
    case 'CHANCES': {
      titulo(d.fimDaFaseDeLiga ? 'Fim da Fase de Liga' : 'Chances');
      const blocos = d.chances ?? [];
      const x = 14;
      const w = 242;
      pin.tabua(x, 84, w, 360);
      const linhasPorBloco = Math.max(...blocos.map((b) => b.times.length), 1);
      // 2 blocos de 8 (os Grupos da T2, ou A e B): 19 por linha; de 10 (ADR-0093), 15; um bloco só, linhas maiores.
      const apertado = linhasPorBloco > 8 && blocos.length > 1;
      const passo = passoDasChances(blocos.length, linhasPorBloco);
      const temQueda = blocos.some((b) => b.caem > 0);
      const colSemi = temQueda ? 184 : 222;
      const colQueda = 226;
      let item = 0;
      blocos.forEach((b, n) => {
        const topo = 92 + n * 176;
        const nome = b.grupo ? NOME_DO_GRUPO[b.grupo] : b.serie ? `Série ${b.serie}` : 'Tabela';
        pin.texto(nome, x + 12, topo + 8, 13, display, COR.amarelo, { alinhar: 'left', contorno: COR.contorno });
        pin.texto(b.corridos ? 'Título' : 'Semi', colSemi, topo + 8, 9, texto, COR.placaSombra, { peso: 700 });
        if (b.corridos && !b.caem) pin.texto('Sobe', colQueda, topo + 8, 9, texto, COR.placaSombra, { peso: 700 });
        if (b.caem > 0) pin.texto('Cai', colQueda, topo + 8, 9, texto, COR.placaSombra, { peso: 700 });
        b.times.forEach((c, k) => {
          const a = aparece(item++, 0.09, 0.4);
          if (a <= 0) return;
          const y = topo + 26 + k * passo;
          pin.ctx.globalAlpha = a;
          pin.placa(x + 6, y - (apertado ? 4 : 6), w - 12, passo - (apertado ? 1 : 2), { fundo: COR.madeiraEscura, sombra: COR.contorno, degrau: 1 });
          pin.texto(`${k + 1}`, x + 17, y + 3, 10, display, COR.placa);
          desenharEscudo(pin, c.time, x + 28, y - (apertado ? 3 : 4), apertado ? 0.5 : 0.56);
          pin.texto(curto(c.time), x + 46, y + 3, pin.caber(curto(c.time), 100, 10, display), display, COR.placa, { alinhar: 'left' });
          celulaDaChance(pin, colSemi, y, b.corridos ? textoDoTitulo(c) : textoDaSemifinal(c), c.semifinal, c.certezaSemifinal === 'GARANTIDO' ? 'bom' : c.certezaSemifinal === 'ELIMINADO' ? 'apagado' : null, b.corridos ? '#B98A00' : '#4E8A3A', display, apertado ? 11 : 13);
          if (b.corridos && !b.caem) celulaDaChance(pin, colQueda, y, textoDoAcesso(c), c.acesso ?? 0, c.certezaAcesso === 'GARANTIDO' ? 'bom' : c.certezaAcesso === 'ELIMINADO' ? 'apagado' : null, '#4E8A3A', display, apertado ? 11 : 13);
          if (b.caem > 0) celulaDaChance(pin, colQueda, y, textoDaQueda(c), c.queda, c.certezaQueda === 'CAIU' ? 'ruim' : c.certezaQueda === 'SALVO' ? 'bom' : null, '#A33A2C', display, apertado ? 11 : 13);
          pin.ctx.globalAlpha = 1;
        });
      });
      pin.ctx.globalAlpha = aparece(item, 0.09, 0.4);
      const vagas = blocos[0]?.classificam ?? 0;
      const caemNoBloco = blocos.find((b) => b.caem > 0)?.caem ?? 0;
      const regra = d.fimDaFaseDeLiga
        ? `${vagas} primeiros: semifinal${caemNoBloco ? ` · ${caemNoBloco} últimos: Série B` : ''}`
        : 'Jogos que faltam simulados 20 mil vezes, todos com chances iguais';
      pin.texto(regra, COLUNAS / 2, 458, pin.caber(regra, 236, 9, texto, 600), texto, COR.placa, { peso: 600 });
      pin.ctx.globalAlpha = 1;
      break;
    }
    case 'NOVOS': {
      titulo('Novos Contratados');
      pin.texto(d.totalNovos === 1 ? '1 jogador chegou à Liga' : `${d.totalNovos} jogadores chegaram à Liga`, COLUNAS / 2, 84, 10, texto, COR.placa, { peso: 600 });
      d.novosContratados.forEach((n, k) => {
        const a = aparece(k, 0.12, 0.4);
        if (a <= 0) return;
        const col = k % 2;
        const lin = Math.floor(k / 2);
        const x = 14 + col * 124;
        const y = 100 + lin * 46;
        pin.ctx.globalAlpha = a;
        pin.placa(x, y, 118, 38, { fundo: COR.madeira, luz: COR.madeiraLuz, sombra: COR.madeiraEscura, degrau: 2 });
        desenharEscudo(pin, n.time, x + 5, y + 7, 1);
        const nome = nomeVisivel(n);
        pin.texto(nome, x + 30, y + 14, pin.caber(nome, 84, 8, texto, 700), texto, '#FFFFFF', { alinhar: 'left', peso: 700 });
        pin.texto(`${nomeDaPosicao(n.posicao, ehFeminina(d, n.username))}, ${curto(n.time)}`, x + 30, y + 27, 6.5, texto, COR.placaSombra, { alinhar: 'left', peso: 500 });
        pin.ctx.globalAlpha = 1;
      });
      if (d.totalNovos > d.novosContratados.length) {
        pin.texto(`e mais ${d.totalNovos - d.novosContratados.length}!`, COLUNAS / 2, 100 + Math.ceil(d.novosContratados.length / 2) * 46 + 10, 16, display, COR.amarelo, { contorno: COR.contorno });
      }
      break;
    }
    case 'CANDIDATOS': {
      titulo(d.votacao === 'TEMPORADA' ? 'Craque da Temporada?' : 'Candidatos a Craque');
      const fase = Math.floor(tVideo * 3);
      ds.candidatos.forEach((c, k) => {
        const a = aparece(k, 0.45, 0.5);
        if (a <= 0) return;
        const y = 84 + k * 72;
        const dx = (1 - a) * COLUNAS;
        const id = IDENTIDADE[c.time];
        pin.ctx.save();
        pin.ctx.translate(dx * pin.px, 0);
        pin.tabua(12, y, 246, 64);
        // Figurinha: fundo claro, boneco do Jogador, escudo no canto.
        pin.placa(18, y + 6, 46, 52, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
        pin.r(21, y + 42, 40, 13, '#7FB069');
        const goleiro = c.posicao === 'GOL';
        const visual = {
          camisa: goleiro ? id.secundaria : id.primaria,
          detalhe: goleiro ? id.primaria : id.secundaria,
          calcao: goleiro ? '#2B2B2B' : id.secundaria,
          meiao: goleiro ? id.secundaria : id.primaria,
          ...aparencia(`@${c.username}`),
          ...itensDe(`@${c.username}`, goleiro),
        };
        const pose = k === 0 && fase % 2 === 0 ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO';
        pin.ctx.drawImage(sprite(pose, visual), 23 * pin.px, (y + 8) * pin.px, 36 * pin.px, 48 * pin.px);
        desenharEscudo(pin, c.time, 50, y + 4, 0.7);
        const nome = c.apelido || `@${c.username}`;
        pin.texto(nome, 72, y + 20, pin.caber(nome, 128, 11, texto, 700), texto, '#FFFFFF', { alinhar: 'left', peso: 700 });
        const info = `${posicaoNaCartela(c, ehFeminina(d, c.username))}, ${curto(c.time)}${c.gols ? `, ${c.gols} gol${c.gols > 1 ? 's' : ''}` : ''}`;
        pin.texto(info, 72, y + 38, pin.caber(info, 128, 7.5, texto, 500), texto, COR.placaSombra, { alinhar: 'left', peso: 500 });
        plaquinha(pin, 228, y + 14, 34, 30, c.nota.toFixed(1), display);
        // Número do voto, grande, no canto da figurinha: é o que se comenta ("3", ou "A3"/"B3").
        const voto = c.rotulo ?? String(c.numero ?? k + 1);
        const larguraVoto = voto.length > 1 ? 34 : 24;
        pin.placa(8, y - 2, larguraVoto, 26, { fundo: COR.amarelo, luz: '#FFE07A', sombra: '#B88600' });
        pin.texto(voto, 8 + larguraVoto / 2, y + 12, pin.caber(voto, larguraVoto - 6, 22, display), display, COR.tinta);
        if (d.votacao === 'TEMPORADA' && k === 0) pin.texto('média', 245, y + 52, 6, texto, COR.placaSombra, { peso: 600 });
        pin.ctx.restore();
        // a cor do Time numa faixinha embaixo do card
        pin.r(12 + dx + 4, y + 61, 238, 2, contraste(id.primaria) === '#FFFFFF' ? id.primaria : id.secundaria);
      });
      break;
    }
    case 'DESTINOS': {
      // Ranking da Copa (ADR-0182): os 6 que vão direto às Quartas e os jogos da Repescagem.
      titulo('Quem vai pra onde');
      const { direto, repescagem } = d.destinosDaCopa!;
      const faixa = (y: number, t: string, fundo: string) => {
        pin.placa(COLUNAS / 2 - 72, y, 144, 22, { fundo, sombra: COR.contorno, degrau: 2 });
        pin.texto(t, COLUNAS / 2, y + 11, pin.caber(t, 132, 15, display), display, COR.tinta);
      };
      pin.tabua(14, 92, 242, 178);
      faixa(84, 'Direto às Quartas', COR.amarelo);
      direto.forEach((t, k) => {
        const a = aparece(k, 0.3);
        if (a <= 0) return;
        const x = 24 + (k % 2) * 116;
        const y = 114 + Math.floor(k / 2) * 50;
        pin.ctx.save();
        pin.ctx.globalAlpha = a;
        pin.texto(`${k + 1}º`, x + 8, y + 22, 13, texto, COR.amarelo, { peso: 700 });
        desenharEscudo(pin, t, x + 20, y + 4 - (1 - a) * 8, 1.5);
        pin.texto(curto(t), x + 54, y + 22, pin.caber(curto(t), 52, 14, display), display, COR.placa, { alinhar: 'left' });
        pin.ctx.restore();
      });
      const aR = aparece(direto.length, 0.3);
      if (aR > 0) {
        pin.ctx.save();
        pin.ctx.globalAlpha = aR;
        pin.tabua(14, 294, 242, 132);
        faixa(286, 'Repescagem amanhã', COR.placa);
        pin.ctx.restore();
      }
      repescagem.forEach((j, k) => {
        const a = aparece(direto.length + 1 + k, 0.3);
        if (a <= 0) return;
        const y = 314 + k * 54;
        pin.ctx.save();
        pin.ctx.globalAlpha = a;
        desenharEscudo(pin, j.mandante, 24, y + 6, 1.5);
        desenharEscudo(pin, j.visitante, 216, y + 6, 1.5);
        pin.texto(curto(j.mandante), 58, y + 24, pin.caber(curto(j.mandante), 54, 14, display), display, COR.placa, { alinhar: 'left' });
        pin.texto(curto(j.visitante), 212, y + 24, pin.caber(curto(j.visitante), 54, 14, display), display, COR.placa, { alinhar: 'right' });
        pin.texto('x', COLUNAS / 2, y + 20, 14, display, COR.amarelo);
        pin.texto(`${j.hora}h`, COLUNAS / 2, y + 36, 9, texto, COR.amarelo, { peso: 700 });
        pin.ctx.restore();
      });
      pin.texto(rankingPorSaldoNaCopa(d.temporada) ? 'Ordem: saldo de gols no Clássico' : `Ordem: Fase de Liga da Temporada ${d.temporada - 1}`, COLUNAS / 2, 444, 9, texto, COR.placa, { peso: 600 });
      break;
    }
    case 'FINALISTAS': {
      // A Final de cada Série: os dois escudos frente a frente e o horário (ADR-0048).
      const jogos = d.final ?? [];
      titulo(d.mundial?.proxima ? (d.mundial.proxima === 'Final' ? 'Final do Mundial' : d.mundial.proxima === 'Semifinal' ? 'Semis do Mundial' : `${d.mundial.proxima} do Mundial`) : d.proximaEtapa === 'SEMIFINAL' ? 'Semis da Copa' : d.proximaEtapa ? 'Final da Copa' : 'A Final');
      // Mundial com 16 (ADR-0211): as Quartas de amanhã são 4 jogos, em tábuas menores.
      if (jogos.length > 2) {
        jogos.forEach((j, k) => {
          const a = aparece(k, 0.4, 0.4);
          if (a <= 0) return;
          const y = 88 + k * 84;
          pin.ctx.save();
          pin.ctx.globalAlpha = a;
          pin.tabua(16, y, 238, 76);
          desenharEscudo(pin, j.mandante, 30, y + 8, 2);
          desenharEscudo(pin, j.visitante, 200, y + 8, 2);
          pin.texto('x', COLUNAS / 2, y + 30, 22, display, COR.amarelo, { contorno: COR.contorno });
          pin.texto(curto(j.mandante), 92, y + 26, pin.caber(curto(j.mandante), 70, 14, display), display, COR.placa);
          pin.texto(curto(j.visitante), 178, y + 26, pin.caber(curto(j.visitante), 70, 14, display), display, COR.placa);
          pin.texto(`Amanhã, ${j.hora}h`, COLUNAS / 2, y + 62, 10, texto, COR.amarelo, { peso: 700 });
          pin.ctx.restore();
        });
        break;
      }
      const alto = jogos.length > 1 ? 150 : 190;
      jogos.forEach((j, k) => {
        const a = aparece(k, 0.6, 0.4);
        if (a <= 0) return;
        const y = (jogos.length > 1 ? 96 : 120) + k * (alto + 16);
        pin.ctx.save();
        pin.ctx.globalAlpha = a;
        pin.tabua(16, y, 238, alto);
        if (j.serie && jogos.length > 1) {
          pin.placa(COLUNAS / 2 - 30, y + 6, 60, 18, { fundo: j.serie === 'A' ? COR.amarelo : COR.placa, sombra: COR.contorno, degrau: 2 });
          pin.texto(`Série ${j.serie}`, COLUNAS / 2, y + 15, 13, display, COR.tinta);
        }
        const escala = jogos.length > 1 ? 3 : 4;
        const topo = y + (jogos.length > 1 ? 32 : 26) - (1 - a) * 12;
        const larg = 20 * escala;
        desenharEscudo(pin, j.mandante, 70 - larg / 2, topo, escala);
        desenharEscudo(pin, j.visitante, 200 - larg / 2, topo, escala);
        pin.texto('x', COLUNAS / 2, topo + 12 * escala, 26, display, COR.amarelo, { contorno: COR.contorno });
        const yNome = topo + 24 * escala + 14;
        pin.texto(curto(j.mandante), 70, yNome, pin.caber(curto(j.mandante), 110, 18, display), display, COR.placa);
        pin.texto(curto(j.visitante), 200, yNome, pin.caber(curto(j.visitante), 110, 18, display), display, COR.placa);
        pin.texto(`Amanhã, ${j.hora}h`, COLUNAS / 2, y + alto - 12, 10, texto, COR.amarelo, { peso: 700 });
        pin.ctx.restore();
      });
      break;
    }
    case 'ACESSO': {
      // Pontos corridos (ADR-0187): quem sobe e quem cai, em duas tábuas.
      titulo('Sobe e desce');
      const { sobem, caem } = acessoEQueda(d);
      let item = 0;
      const tabua = (y: number, rotulo: string, times: TimeId[], fundo: string, sinal: string) => {
        pin.tabua(14, y, 242, 34 + times.length * 46);
        pin.texto(rotulo, COLUNAS / 2, y + 18, 18, display, COR.amarelo, { contorno: COR.contorno });
        times.forEach((t) => {
          const a = aparece(item++, 0.45, 0.4);
          const yy = y + 32 + (times.indexOf(t) * 46);
          if (a <= 0) return;
          pin.ctx.save();
          pin.ctx.globalAlpha = a;
          pin.ctx.translate(0, (1 - a) * (sinal === 'sobe' ? 10 : -10) * pin.px);
          pin.placa(22, yy, 226, 40, { fundo, sombra: COR.contorno, degrau: 2 });
          desenharEscudo(pin, t, 32, yy + 2, 1.5);
          pin.texto(curto(t), 72, yy + 20, pin.caber(curto(t), 130, 22, display), display, COR.placa, { alinhar: 'left' });
          // Seta de pixel: para cima no acesso, para baixo na queda.
          for (let k = 0; k < 5; k++) pin.r(228 - k, yy + (sinal === 'sobe' ? 10 + k * 2 : 28 - k * 2), 1 + k * 2, 2, COR.placa);
          pin.r(226, yy + (sinal === 'sobe' ? 20 : 10), 5, 10, COR.placa);
          pin.ctx.restore();
        });
      };
      tabua(86, 'Sobem para a Série A', sobem, '#3E5A2E', 'sobe');
      tabua(270, 'Caem para a Série B', caem, '#7A2A22', 'desce');
      break;
    }
    case 'JA_CAMPEAO': {
      // Título garantido antes do fim (ADR-0187): sem a taça, que é da última Rodada.
      const j = d.jaCampeao!.find((y) => y.serie === serie) ?? d.jaCampeao![0]!;
      const id = IDENTIDADE[j.time];
      const a = entre(q.tempo, 0.2, 0.9);
      for (let k = 0; k < 60; k++) {
        const x = (k * 97) % COLUNAS;
        const y = ((k * 53 + q.tempo * (30 + (k % 5) * 8)) % (LINHAS + 20)) - 10;
        pin.r(x, y, 3, 3, k % 3 === 0 ? COR.amarelo : k % 3 === 1 ? id.primaria : id.secundaria);
      }
      pin.ctx.globalAlpha = a;
      if (serie) pin.texto(`Série ${serie}`, COLUNAS / 2, 60, 16, display, COR.placa, { contorno: COR.contorno });
      pin.texto('Já é campeão!', COLUNAS / 2, 96, pin.caber('Já é campeão!', 240, 44, display), display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
      desenharEscudo(pin, j.time, COLUNAS / 2 - 50, 130 - (1 - a) * 20, 5, { estrelas: false });
      pin.texto(curto(j.time), COLUNAS / 2, 280, pin.caber(curto(j.time), 220, 40, display), display, COR.placa, { contorno: COR.contorno });
      const pontos = (serie === 'B' ? d.tabelaB : d.tabela)?.find((l) => l.time === j.time)?.pontos;
      pin.texto(`${pontos === undefined ? '' : `${pontos} pontos, `}${j.faltam === 1 ? 'com 1 Rodada por jogar' : `com ${j.faltam} Rodadas por jogar`}`, COLUNAS / 2, 312, 11, texto, COR.placa, { peso: 600 });
      pin.ctx.globalAlpha = entre(q.tempo, 1.2, 1.8);
      pin.tabua(30, 340, 210, 44);
      pin.texto('A taça vem na última Rodada', COLUNAS / 2, 362, pin.caber('A taça vem na última Rodada', 190, 12, texto, 600), texto, COR.placa, { peso: 600 });
      pin.ctx.globalAlpha = 1;
      break;
    }
    case 'CAMPEAO': {
      const daCopa = !d.campeao && !!d.campeaoCopa;
      const daSupercopa = !d.campeao && !d.campeaoCopa && !!d.campeaoSupercopa;
      const doMundial = !!d.mundial?.campeao;
      const t = serie === 'B' ? d.campeaoB! : (d.mundial?.campeao ?? d.campeao ?? d.campeaoCopa ?? d.campeaoSupercopa!);
      const id = IDENTIDADE[t];
      const a = entre(q.tempo, 0.2, 0.9);
      // Confete nas cores do Time, caindo devagar (determinístico pelo tempo).
      for (let k = 0; k < 60; k++) {
        const x = (k * 97) % COLUNAS;
        const y = ((k * 53 + q.tempo * (30 + (k % 5) * 8)) % (LINHAS + 20)) - 10;
        pin.r(x, y, 3, 3, k % 3 === 0 ? COR.amarelo : k % 3 === 1 ? id.primaria : id.secundaria);
      }
      pin.ctx.globalAlpha = a;
      pin.texto('Campeão!', COLUNAS / 2, 96, 44, display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
      if (serie || daCopa || daSupercopa || doMundial) pin.texto(doMundial ? 'Mundial da Mata' : daSupercopa ? 'Supercopa' : daCopa ? 'Copa' : `Série ${serie}`, COLUNAS / 2, 60, 16, display, COR.placa, { contorno: COR.contorno });
      // Mundial da Mata (ADR-0211): a estrela branca, a mais rara, brilhando ao lado do escudo.
      if (doMundial) {
        const brilho = 0.6 + 0.4 * Math.sin(tVideo * 5);
        pin.ctx.save();
        pin.ctx.globalAlpha = a * brilho;
        desenharEstrelaSolta(ctx, 'mundial', 52 * pin.px, 150 * pin.px, 3 * pin.px);
        desenharEstrelaSolta(ctx, 'mundial', 198 * pin.px, 150 * pin.px, 3 * pin.px);
        pin.ctx.restore();
        pin.ctx.globalAlpha = a;
      }
      desenharEscudo(pin, t, COLUNAS / 2 - 50, 130 - (1 - a) * 20, 5, { estrelas: false }); // o título fica logo acima
      pin.texto(curto(t), COLUNAS / 2, 280, pin.caber(curto(t), 220, 40, display), display, COR.placa, { contorno: COR.contorno });
      pin.texto(doMundial ? `${d.mundial!.edicao}ª edição` : `Temporada ${d.temporada}`, COLUNAS / 2, 312, 11, texto, COR.placa, { peso: 600 });
      pin.ctx.globalAlpha = entre(q.tempo, 1.2, 1.8);
      pin.tabua(30, 340, 210, 44);
      pin.texto(`“${FALA_DO_TIME[t].bordao}”`, COLUNAS / 2, 362, pin.caber(`“${FALA_DO_TIME[t].bordao}”`, 190, 12, texto, 600), texto, COR.placa, { peso: 600 });
      pin.ctx.globalAlpha = 1;
      break;
    }
    case 'PREMIOS': {
      // Mundial da Mata (ADR-0211): Chuteira, Garçom, Muralha e Luva de Ouro, um por tábua.
      titulo('Prêmios do Mundial');
      const lista = d.mundial?.premios ?? [];
      const alto = Math.min(84, Math.floor(340 / Math.max(1, lista.length)));
      lista.forEach((p, k) => {
        const a = aparece(k, 0.7, 0.4);
        if (a <= 0) return;
        const y = 82 + k * alto;
        const id = IDENTIDADE[p.time];
        pin.ctx.save();
        pin.ctx.globalAlpha = a;
        pin.ctx.translate((1 - a) * -20 * pin.px, 0);
        pin.tabua(12, y, 246, alto - 6);
        const goleiro = p.posicao === 'GOL';
        const visual = {
          camisa: goleiro ? id.secundaria : id.primaria,
          detalhe: goleiro ? id.primaria : id.secundaria,
          calcao: goleiro ? '#2B2B2B' : id.secundaria,
          meiao: goleiro ? id.secundaria : id.primaria,
          ...aparencia(`@${p.username}`),
          ...itensDe(`@${p.username}`, goleiro),
        };
        const lado = alto - 14;
        pin.placa(20, y + 4, lado * 0.75, lado, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
        const pose = Math.floor(tVideo * 3 + k) % 2 === 0 ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO';
        pin.ctx.drawImage(sprite(pose, visual), 22 * pin.px, (y + 6) * pin.px, (lado * 0.75 - 4) * pin.px, (lado - 4) * pin.px);
        const x0 = 28 + lado * 0.75;
        pin.texto(NOME_DO_PREMIO_DO_MUNDIAL[p.premio], x0, y + 14, pin.caber(NOME_DO_PREMIO_DO_MUNDIAL[p.premio], 150, 15, display), display, COR.amarelo, { contorno: COR.contorno, alinhar: 'left' });
        const nome = p.apelido || `@${p.username}`;
        pin.texto(nome, x0, y + 34, pin.caber(nome, 150, 13, display), display, '#FFFFFF', { contorno: COR.contorno, alinhar: 'left' });
        pin.texto(`${nomeDaPosicao(p.posicao, ehFeminina(d, p.username))}, ${curto(p.time)}`, x0, y + 48, 8, texto, COR.placaSombra, { peso: 600, alinhar: 'left' });
        pin.texto(p.legenda, x0, y + 62, pin.caber(p.legenda, 170, 9, texto, 700), texto, COR.placa, { peso: 700, alinhar: 'left' });
        desenharEscudo(pin, p.time, 226, y + 8, 1);
        pin.ctx.restore();
      });
      break;
    }
    case 'CRAQUE': {
      const t = serie === 'B' ? d.craqueDaTemporadaB : d.craqueDaTemporada;
      const r = serie === 'B' ? d.craqueDaRodadaB : d.craqueDaRodada;
      const c = (t ?? r)!;
      const id = IDENTIDADE[c.time];
      const a = entre(q.tempo, 0.3, 1.1);
      // Figurinha grande do eleito sobre a grama.
      pin.ctx.globalAlpha = a;
      pin.placa(55, 70, 160, 196, { fundo: id.primaria, sombra: COR.contorno });
      pin.placa(63, 92, 144, 120, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
      pin.r(66, 176, 138, 33, '#7FB069');
      const visual = {
        camisa: c.posicao === 'GOL' ? id.secundaria : id.primaria,
        detalhe: c.posicao === 'GOL' ? id.primaria : id.secundaria,
        calcao: c.posicao === 'GOL' ? '#2B2B2B' : id.secundaria,
        meiao: c.posicao === 'GOL' ? id.secundaria : id.primaria,
        ...aparencia(`@${c.username}`),
        ...itensDe(`@${c.username}`, c.posicao === 'GOL'),
      };
      const pose = Math.floor(tVideo * 3) % 2 === 0 ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO';
      pin.ctx.drawImage(sprite(pose, visual), 105 * pin.px, (100 - (1 - a) * 10) * pin.px, 60 * pin.px, 80 * pin.px);
      desenharEscudo(pin, c.time, 182, 74, 1);
      const cor = contraste(id.primaria);
      pin.texto(t ? 'Craque da Temporada' : `Craque ${daRodada(r!, d.copaDeVinte)}`, COLUNAS / 2, 82, 9, texto, cor, { peso: 700 });
      if (serie) pin.texto(`Série ${serie}`, COLUNAS / 2, 58, 16, display, COR.placa, { contorno: COR.contorno });
      const nome = c.apelido || `@${c.username}`;
      pin.texto(nome, COLUNAS / 2, 232, pin.caber(nome, 150, 18, display), display, cor);
      pin.texto(`${posicaoNaCartela(c, ehFeminina(d, c.username))}, ${curto(c.time)}`, COLUNAS / 2, 252, 8, texto, cor, { peso: 600 });
      pin.ctx.globalAlpha = entre(q.tempo, 1.4, 2.0);
      const numeros: [string, string][] = t
        ? [
            ['jogos', String(t.jogos)],
            ['gols', String(t.gols)],
            ['média', t.notaMedia.toFixed(1)],
            ['votos', String(t.votos)],
          ]
        : [
            ['gols', String(r!.gols)],
            ['nota', r!.nota.toFixed(1)],
            ['votos', String(r!.votos)],
          ];
      const x0 = (COLUNAS - (numeros.length * 58 - 6)) / 2;
      numeros.forEach(([rotulo, valor], k) => {
        const x = x0 + k * 58;
        pin.tabua(x, 290, 52, 56);
        pin.texto(valor, x + 26, 314, 20, display, COR.amarelo, { contorno: COR.contorno });
        pin.texto(rotulo, x + 26, 336, 7, texto, COR.placa, { peso: 600 });
      });
      pin.ctx.globalAlpha = 1;
      break;
    }
    case 'DESTAQUES': {
      titulo('Destaques');
      const f = d.fimDaTemporada!;
      const cartao = (k: number, rotulo: string, j: { username: string; apelido?: string | null; time: TimeId; posicao: Posicao }, valor: string, legenda: string) => {
        const a = aparece(k, 0.8, 0.4);
        if (a <= 0) return;
        const y = 92 + k * 170;
        const id = IDENTIDADE[j.time];
        pin.ctx.save();
        pin.ctx.globalAlpha = a;
        pin.ctx.translate(0, (1 - a) * 12 * pin.px);
        pin.tabua(14, y, 242, 156);
        pin.texto(rotulo, COLUNAS / 2, y + 16, 18, display, COR.amarelo, { contorno: COR.contorno });
        pin.placa(26, y + 30, 92, 112, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
        pin.r(29, y + 112, 86, 27, '#7FB069');
        const goleiro = j.posicao === 'GOL';
        const visual = {
          camisa: goleiro ? id.secundaria : id.primaria,
          detalhe: goleiro ? id.primaria : id.secundaria,
          calcao: goleiro ? '#2B2B2B' : id.secundaria,
          meiao: goleiro ? id.secundaria : id.primaria,
          ...aparencia(`@${j.username}`),
          ...itensDe(`@${j.username}`, goleiro),
        };
        const pose = Math.floor(tVideo * 3) % 2 === 0 ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO';
        pin.ctx.drawImage(sprite(pose, visual), 48 * pin.px, (y + 38) * pin.px, 48 * pin.px, 64 * pin.px);
        desenharEscudo(pin, j.time, 98, y + 32, 0.8);
        const nome = nomeVisivel(j);
        pin.texto(nome, 186, y + 58, pin.caber(nome, 124, 14, display), display, '#FFFFFF', { contorno: COR.contorno });
        pin.texto(`${nomeDaPosicao(j.posicao, ehFeminina(d, j.username))}, ${curto(j.time)}`, 186, y + 76, 8, texto, COR.placaSombra, { peso: 600 });
        pin.texto(valor, 186, y + 108, 34, display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
        pin.texto(legenda, 186, y + 132, 8, texto, COR.placa, { peso: 600 });
        pin.ctx.restore();
      };
      let k = 0;
      if (f.artilheiro) cartao(k++, 'Artilheiro', f.artilheiro, String(f.artilheiro.gols), f.artilheiro.gols === 1 ? 'gol' : 'gols');
      if (f.goleiro) cartao(k++, 'Melhor goleiro', { ...f.goleiro, posicao: 'GOL' }, f.goleiro.notaMedia.toFixed(1).replace('.', ','), 'nota média');
      break;
    }
    case 'APOIADORES': {
      // Créditos (ADR-0108): os @ em duas colunas, como os créditos de um filme, sem valor.
      titulo('Apoiadores');
      const nomes = d.fimDaTemporada!.apoiadores!;
      const porColuna = Math.ceil(Math.min(nomes.length, 36) / (nomes.length > 12 ? 2 : 1));
      const colunas = nomes.length > 12 ? [COLUNAS / 2 - 62, COLUNAS / 2 + 62] : [COLUNAS / 2];
      const largura = nomes.length > 12 ? 118 : 220;
      const passo = Math.min(22, 300 / Math.max(porColuna, 1));
      // A tábua cresce com a lista e fica centrada entre o título e o rodapé.
      const altura = 46 + porColuna * passo;
      const topo = Math.round(92 + (330 - altura) / 2);
      pin.tabua(14, topo, 242, altura);
      pin.texto('Obrigado por bancar a Liga!', COLUNAS / 2, topo + 18, 9, texto, COR.placa, { peso: 600 });
      nomes.slice(0, 36).forEach((u, k) => {
        const a = aparece(k, 0.08, 0.4);
        if (a <= 0) return;
        const x = colunas[Math.floor(k / porColuna)]!;
        const y = topo + 42 + (k % porColuna) * passo;
        pin.ctx.globalAlpha = a;
        const nome = `@${u}`;
        pin.texto(nome, x, y, pin.caber(nome, largura, 11, display), display, '#FFFFFF', { contorno: COR.contorno });
      });
      pin.ctx.globalAlpha = 1;
      if (nomes.length > 36) pin.texto(`e mais ${nomes.length - 36}`, COLUNAS / 2, topo + altura - 8, 9, texto, COR.amarelo, { peso: 600 });
      pin.texto('Apoie também: link na bio', COLUNAS / 2, 440, 11, display, COR.amarelo, { contorno: COR.contorno });
      break;
    }
    case 'POSICOES': {
      titulo(d.fimDaTemporada ? 'Seleção da Temporada' : 'Seleção da Rodada');
      const fase = Math.floor(tVideo * 3);
      const baixo = (ds.destaques?.length ?? 0) > 4;
      const jogosDe = (j: { jogos?: number }) => (d.fimDaTemporada && j.jogos ? `, ${j.jogos} ${j.jogos === 1 ? 'jogo' : 'jogos'}` : '');
      const grade = gradeDaSelecao(ds.destaques?.length ?? 0);
      (ds.destaques ?? []).forEach((j, k) => {
        const a = aparece(k, baixo ? 0.35 : 0.5, 0.5);
        if (a <= 0) return;
        const y = grade.topo + k * grade.alto;
        const dx = (1 - a) * COLUNAS;
        const id = IDENTIDADE[j.time];
        pin.ctx.save();
        pin.ctx.translate(dx * pin.px, 0);
        const goleiro = j.posicao === 'GOL';
        const visual = {
          camisa: goleiro ? id.secundaria : id.primaria,
          detalhe: goleiro ? id.primaria : id.secundaria,
          calcao: goleiro ? '#2B2B2B' : id.secundaria,
          meiao: goleiro ? id.secundaria : id.primaria,
          ...aparencia(`@${j.username}`),
          ...itensDe(`@${j.username}`, goleiro),
        };
        const pose = (fase + k) % 2 === 0 ? 'FRENTE_COMEMORA' : 'FRENTE_PARADO';
        if (baixo) {
          pin.tabua(12, y, 246, 50);
          pin.placa(17, y + 4, 34, 42, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
          pin.r(20, y + 34, 28, 9, '#7FB069');
          pin.ctx.drawImage(sprite(pose, visual), 20.5 * pin.px, (y + 6) * pin.px, 27 * pin.px, 36 * pin.px);
          desenharEscudo(pin, j.time, 40, y + 3, 0.55);
          pin.placa(58, y + 4, 84, 14, { fundo: COR.amarelo, luz: '#FFE07A', sombra: '#B88600', degrau: 1 });
          pin.texto(DESTAQUE_DA_POSICAO[j.posicao], 100, y + 11, pin.caber(DESTAQUE_DA_POSICAO[j.posicao], 78, 12, display), display, COR.tinta);
          const nome = nomeVisivel(j);
          pin.texto(nome, 58, y + 27, pin.caber(nome, 128, 10.5, texto, 700), texto, '#FFFFFF', { alinhar: 'left', peso: 700 });
          const linha = `${posicaoNaCartela(j, ehFeminina(d, j.username))}, ${curto(j.time)}${jogosDe(j)}`;
          pin.texto(linha, 58, y + 39, pin.caber(linha, 128, 7.5, texto, 500), texto, COR.placaSombra, { alinhar: 'left', peso: 500 });
          const valor = j.nota.toFixed(1).replace('.', ',');
          pin.texto(`nota ${valor}${d.fimDaTemporada ? ' média' : ''}`, 148, y + 11, 7.5, texto, COR.placa, { alinhar: 'left', peso: 600 });
          pin.texto(String(j.numero.valor), 222, y + 20, 24, display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
          // "participações em gol" (o ponta) não cabe em uma linha legível: vai em duas.
          const [l1, l2] = j.numero.legenda.length > 14 ? [j.numero.legenda.replace(/ em gol$/, ''), 'em gol'] : [j.numero.legenda, ''];
          pin.texto(l1!, 222, y + (l2 ? 35 : 38), pin.caber(l1!, 62, 7.5, texto, 600), texto, COR.placa, { peso: 600 });
          if (l2) pin.texto(l2, 222, y + 43, 7.5, texto, COR.placa, { peso: 600 });
          pin.ctx.restore();
          return;
        }
        pin.tabua(12, y, 246, 78);
        // Nome do Destaque em cima, como uma faixa.
        pin.placa(18, y - 6, 92, 20, { fundo: COR.amarelo, luz: '#FFE07A', sombra: '#B88600' });
        pin.texto(DESTAQUE_DA_POSICAO[j.posicao], 64, y + 4, pin.caber(DESTAQUE_DA_POSICAO[j.posicao], 84, 15, display), display, COR.tinta);
        pin.placa(18, y + 16, 46, 56, { fundo: COR.placa, luz: '#FFF8E6', sombra: COR.placaSombra });
        pin.r(21, y + 56, 40, 13, '#7FB069');
        pin.ctx.drawImage(sprite(pose, visual), 23 * pin.px, (y + 19) * pin.px, 36 * pin.px, 48 * pin.px);
        desenharEscudo(pin, j.time, 50, y + 14, 0.7);
        const nome = nomeVisivel(j);
        pin.texto(nome, 72, y + 31, pin.caber(nome, 112, 11, texto, 700), texto, '#FFFFFF', { alinhar: 'left', peso: 700 });
        const info = `${posicaoNaCartela(j, ehFeminina(d, j.username))}, ${curto(j.time)}${jogosDe(j)}`;
        pin.texto(info, 72, y + 46, pin.caber(info, 112, 7.5, texto, 500), texto, COR.placaSombra, { alinhar: 'left', peso: 500 });
        const nota = `nota ${j.nota.toFixed(1).replace('.', ',')}${d.fimDaTemporada ? ' média' : ''}`;
        pin.texto(nota, 72, y + 61, 7.5, texto, COR.placa, { alinhar: 'left', peso: 600 });
        // O número da Posição, grande, à direita.
        pin.texto(String(j.numero.valor), 222, y + 37, 30, display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
        pin.texto(j.numero.legenda, 222, y + 60, pin.caber(j.numero.legenda, 66, 8, texto, 600), texto, COR.placa, { peso: 600 });
        pin.ctx.restore();
        pin.r(12 + dx + 4, y + 75, 238, 2, contraste(id.primaria) === '#FFFFFF' ? id.primaria : id.secundaria);
      });
      break;
    }
    case 'COMPARTILHE':
      desenharCompartilhe(pin, q.tempo, tVideo, o);
      break;
    case 'CHAMADA': {
      const proxima = d.fimDaTemporada?.proxima;
      if (proxima) {
        pin.ctx.globalAlpha = entre(q.tempo, 0.1, 0.5);
        pin.tabua(22, 110, 226, 116);
        pin.texto(`Temporada ${proxima.numero}`, COLUNAS / 2, 134, 24, display, COR.placa, { contorno: COR.contorno });
        pin.texto('começa', COLUNAS / 2, 160, 10, texto, COR.placa, { peso: 600 });
        pin.texto(diaCurto(proxima.inicio), COLUNAS / 2, 196, 40, display, COR.amarelo, { contorno: COR.contorno, espessura: 1.5 });
        pin.ctx.globalAlpha = entre(q.tempo, 0.6, 1.0);
        pin.tabua(22, 240, 226, 96);
        pin.texto('Quer jogar? Comente', COLUNAS / 2, 260, 10, texto, COR.placa, { peso: 600 });
        pin.texto('ENTRO + time + posição', COLUNAS / 2, 286, pin.caber('ENTRO + time + posição', 200, 26, display), display, COR.amarelo, { contorno: COR.contorno });
        pin.texto('Ex.: ENTRO CAPIVARA ATA', COLUNAS / 2, 312, 7, texto, COR.placaSombra, { peso: 500 });
        if (o.escudo) desenharEscudoDaLiga(pin, o.escudo, COLUNAS / 2, 400, 70);
        pin.ctx.globalAlpha = 1;
        break;
      }
      if (!d.candidatos.length) {
        pin.ctx.globalAlpha = entre(q.tempo, 0.1, 0.5);
        pin.tabua(22, 150, 226, 120);
        pin.texto('A próxima Temporada', COLUNAS / 2, 172, 14, display, COR.placa, { contorno: COR.contorno });
        pin.texto('vem aí. Quer jogar?', COLUNAS / 2, 192, 14, display, COR.placa, { contorno: COR.contorno });
        pin.texto('ENTRO + time + posição', COLUNAS / 2, 228, pin.caber('ENTRO + time + posição', 200, 26, display), display, COR.amarelo, { contorno: COR.contorno });
        pin.texto('Ex.: ENTRO CAPIVARA ATA', COLUNAS / 2, 254, 7, texto, COR.placaSombra, { peso: 500 });
        if (o.escudo) desenharEscudoDaLiga(pin, o.escudo, COLUNAS / 2, 360, 80);
        pin.ctx.globalAlpha = 1;
        break;
      }
      pin.ctx.globalAlpha = entre(q.tempo, 0.1, 0.5);
      // Só o voto: entrar na Liga e compartilhar ficam na tela seguinte (COMPARTILHE).
      pin.tabua(22, 160, 226, 120);
      const chamada = d.votacao === 'TEMPORADA' ? 'Craque da Temporada' : 'Vote no Craque';
      pin.texto(chamada, COLUNAS / 2, 184, pin.caber(chamada, 200, 22, display), display, COR.amarelo, { contorno: COR.contorno });
      const porSerie = !!d.tabelaB;
      pin.texto(porSerie ? 'comente a letra e o número' : 'comente só o número', COLUNAS / 2, 208, 10, texto, COR.placa, { peso: 600 });
      const da = (s: Serie) => d.candidatos.filter((c) => (c.serie ?? 'A') === s).length;
      const exemplo = porSerie ? [da('A') ? `A1 a A${da('A')}` : '', da('B') ? `B1 a B${da('B')}` : ''].filter(Boolean).join(' · ') : `1 a ${d.candidatos.length}`;
      pin.texto(exemplo, COLUNAS / 2, 240, pin.caber(exemplo, 200, 34, display), display, '#FFFFFF', { contorno: COR.contorno });
      pin.texto('ou vote no site, link na bio', COLUNAS / 2, 266, 8, texto, COR.placaSombra, { peso: 500 });
      pin.ctx.globalAlpha = 1;
      break;
    }
  }

  escurecerTela(ctx, q.escurecer);
}

const SELO: Record<'bom' | 'ruim' | 'apagado', { fundo: string; tinta: string }> = {
  bom: { fundo: '#3E5A2E', tinta: COR.placa },
  ruim: { fundo: '#7A2A22', tinta: COR.placa },
  apagado: { fundo: '#3A2A1E', tinta: COR.placaSombra },
};

/**
 * Uma célula da cartela das Chances: o selo, quando é certo, ou a porcentagem sobre uma
 * barrinha da cor da coluna (verde na Semifinal, vermelha na Queda), do tamanho da chance.
 */
function celulaDaChance(pin: Pincel, cx: number, y: number, rotulo: string, p: number, selo: 'bom' | 'ruim' | 'apagado' | null, cor: string, display: string, altura = 13): void {
  const largura = 38;
  const topo = y + 3 - Math.ceil(altura / 2);
  if (selo) {
    pin.placa(cx - largura / 2, topo, largura, altura, { fundo: SELO[selo].fundo, sombra: COR.contorno, degrau: 1 });
    pin.texto(rotulo, cx, y + 3, pin.caber(rotulo, largura - 4, 9, display), display, SELO[selo].tinta);
    return;
  }
  pin.ctx.fillStyle = COR.contorno;
  pin.ctx.fillRect((cx - largura / 2) * pin.px, topo * pin.px, largura * pin.px, altura * pin.px);
  pin.ctx.fillStyle = cor;
  pin.ctx.fillRect((cx - largura / 2) * pin.px, topo * pin.px, Math.max(1, Math.round(largura * p)) * pin.px, altura * pin.px);
  pin.texto(rotulo, cx, y + 3, 10, display, COR.placa, { contorno: COR.contorno });
}
