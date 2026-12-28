/**
 * Linha do tempo de uma Partida: transforma os lances da sim em posições de bola e
 * Jogadores para qualquer instante t (segundos de jogo, 0–5400).
 *
 * Tudo aqui é função pura de t. Por isso o mesmo código serve ao vídeo (quadro a quadro)
 * e ao site (Ao Vivo e Replay), e qualquer instante pode ser desenhado sem "tocar" o anterior.
 *
 * A coreografia de cada lance (quem passa para quem, de onde sai o chute) fica em jogada.ts.
 */
import { CABE, FICA, PLANTA, REGUA, bolaDoDrible, desvioDoDono, desvioDoMarcador, escolherDrible, soltaABola, temTempo, viagem, type Drible, type Encontro, type TipoDeDrible } from './dribles.js';
import { comBolaBuscada, comConstrucao, comEspalmada, pontoDaSobra, reboteRapido, duracaoDesejada, fracaoDaConstrucao, fracaoDaResolucao, noTempoQueTem, passoNoInstante, passosNoTempo, primeiroComBola } from './construcao.js';
import type { Escalacao, JogadaT5, PerfilDoJuiz, Posicao, PosicaoT4 } from '@liga/shared';
import { familiaDaPosicao, formacaoDasPosicoesT4, lugaresPorPosicaoT4 } from '@liga/shared';
import { criarRng, type Lado, type Lance, type PassoT5, type ResultadoPartida, type SlotRef } from '@liga/sim';
import {
  FISICA,
  FISICA_DE_GENTE,
  F_RESOLUCAO_CHUTE,
  F_RESOLUCAO_DESARME,
  MEIO,
  golAlvo,
  montarPlano,
  COBRANCAS_DE_FALTA,
  pontoDaFalta,
  cobradorDaBolaParada,
  pontoDoCobrador,
  pontoDoEscanteio,
  pontoDoLateral,
  pontoDoRebote,
  sentido,
  type AcaoJogador,
  type Alvo,
  type EstiloJogada,
  type Plano,
  type Ponto,
  type QuadroAtor,
  type TrechoBola,
} from './jogada.js';

export type { Ponto, AcaoJogador, EstiloJogada } from './jogada.js';
import { climaDaPartida, ehT2, quemUsaSegundoUniforme, type Clima } from './clima.js';
import { JUIZ_NO_APITO_INICIAL, RITMO_DO_JUIZ, acaoNaFalta, alvoDoJuiz, type JuizNoQuadro, type MomentoDoJuiz } from './juiz.js';
import { DURACAO_TROCA, trocasDaPartida, type Troca } from './substituicao.js';
import { F_RESOLUCAO_PENALTI, estadoDaDisputa, instanteDaCobranca, montarDisputa, quadroDaDisputa, resultadoDaCobranca, type Disputa, type EstadoPenaltis } from './penaltis.js';
export type { Disputa, EstadoPenaltis, MarcaDePenalti } from './penaltis.js';

export const DURACAO_JOGO = 90 * 60;
/**
 * Partida longa (T4, ADR-0161): os 90 minutos ocupam 9000 s de Timeline, 7 min 30 s de Ao Vivo
 * a 20×. A jogada, os passes e as comemorações continuam com a mesma duração na tela; só o minuto
 * do relógio anda mais devagar. Os lances por minuto de tela ficam como na T3.
 */
export const DURACAO_JOGO_LONGA = 150 * 60;
export const duracaoDoJogo = (r: Pick<ResultadoPartida, 'longa' | 'intervalo' | 'prorrogacao'>): number => temposDoJogo(r).tempos.at(-1)!.fim;
/** T6 (ADR-0210): quanto o jogo para em cada pausa (s de Timeline, a 20×): 30 s, 10 s e 5 s de Ao Vivo. */
export const DURACAO_DA_PAUSA = { INTERVALO: 600, PRORROGACAO: 200, VIRADA: 100 } as const;
/** INTERVALO: entre os dois tempos; PRORROGACAO: antes dela; VIRADA: entre os dois tempos dela. */
export type TipoDePausa = keyof typeof DURACAO_DA_PAUSA;

/** Um tempo de jogo na Timeline (até a T5, só um, com os 90 minutos). */
export interface TempoDeJogo {
  inicio: number;
  fim: number;
  minutoDe: number;
  minutoAte: number;
  /** Os Times trocaram de lado: o mandante ataca para baixo na tela. */
  trocado: boolean;
}

/** Uma parada do jogo. Os Times trocam de lado em `virada`. */
export interface Pausa {
  tipo: TipoDePausa;
  inicio: number;
  fim: number;
  virada: number;
}

export function temposDoJogo(r: Pick<ResultadoPartida, 'longa' | 'intervalo' | 'prorrogacao'>): { tempos: TempoDeJogo[]; pausas: Pausa[] } {
  const total = r.longa ? DURACAO_JOGO_LONGA : DURACAO_JOGO;
  if (!r.intervalo) return { tempos: [{ inicio: 0, fim: total, minutoDe: 0, minutoAte: 90, trocado: false }], pausas: [] };
  const tempos: TempoDeJogo[] = [];
  const pausas: Pausa[] = [];
  let cursor = 0;
  const tempo = (minutoDe: number, minutoAte: number) => {
    const inicio = cursor;
    cursor += ((minutoAte - minutoDe) * total) / 90;
    tempos.push({ inicio, fim: cursor, minutoDe, minutoAte, trocado: tempos.length % 2 === 1 });
  };
  const pausa = (tipo: TipoDePausa) => {
    const inicio = cursor;
    cursor += DURACAO_DA_PAUSA[tipo];
    pausas.push({ tipo, inicio, fim: cursor, virada: (inicio + cursor) / 2 });
  };
  tempo(0, 45);
  pausa('INTERVALO');
  tempo(45, 90);
  if (r.prorrogacao) {
    pausa('PRORROGACAO');
    tempo(90, 105);
    pausa('VIRADA');
    tempo(105, 120);
  }
  return { tempos, pausas };
}

/** T3: quanto tempo (s de jogo) a placa dos Acréscimos fica levantada. */
export const DURACAO_PLACA_DOS_ACRESCIMOS = 25;
/** T3: quanto tempo (s de jogo) o Perfil do Juiz aparece no começo da Partida. */
export const DURACAO_PLACA_DO_JUIZ = 60;
/** Velocidade do Ao Vivo: 90 minutos de jogo em 4 min 30 s (ADR-0005; era 15×, 6 min). */
export const VELOCIDADE_AO_VIVO = 20;

/** O chute (ou cabeceio) a gol que está na tela. */
export interface ChuteNoAr {
  de: SlotRef;
  gol: boolean;
}
/** Quanto o rastro ainda aparece depois que o chute chega (s de jogo): o rabo dele tem 0,2 s de Ao Vivo. */
const RABO_DO_CHUTE = 0.2 * VELOCIDADE_AO_VIVO;

/**
 * Ritmo novo (ADR-0045, VERSAO_SIM 12+): a jogada tem duração fixa, no ritmo do Reels, e o resto
 * do tempo entre os lances (e até o apito) é toque de bola. Partidas antigas ficam como eram.
 */
export const ritmoNovo = (r: Pick<ResultadoPartida, 'versaoSim'>): boolean => r.versaoSim >= 12;
/**
 * Movimento de quem está fora do lance: só nas Partidas de onze da T5. A T4 e a T5 sobem de versão
 * juntas, a T4 em número par e a T5 em ímpar (28/29, 30/31, 32/33, 34/35...), e a T5 começa na 29.
 */
export const temMovimentoDaT5 = (r: Pick<ResultadoPartida, 'versaoSim'>, escalacoes: Record<Lado, Escalacao>): boolean =>
  r.versaoSim >= 29 && r.versaoSim % 2 === 1 && escalacoes.mandante.jogadores.length === 11 && escalacoes.visitante.jogadores.length === 11;
/**
 * Visual da T5 (ADR-0213): corrida no ritmo da velocidade, chute em 3 tempos, bola girando e
 * sombras que mudam com a altura. Mesma paridade do motor (T5 em versão ímpar a partir da 29),
 * com 7 ou com 11 em campo. Só visual: o resultado do jogo não muda.
 */
export const temVisualDaT5 = (r: Pick<ResultadoPartida, 'versaoSim'>): boolean => r.versaoSim >= 29 && r.versaoSim % 2 === 1;
/** Altura do quique, em relação à altura do voo (a bola perde energia ao bater no chão). */
const ALTURA_DO_QUIQUE = 0.12;
/**
 * Física da bola da T5 (ADR-0213): parte do voo em que a bola alta cai antes do quique. Na queda
 * livre o tempo de voo vai com a raiz da altura, então o quique dura √0,12 ≈ 0,35 do voo principal.
 */
export const QUIQUE_EM = 1 / (1 + Math.sqrt(ALTURA_DO_QUIQUE));
/** Quanto o passe rasteiro sai mais rápido do que chega (atrito com o gramado). */
const ATRITO_DO_PASSE = 0.5;

/**
 * Física da bola da T5 (ADR-0213), em `s` de 0 a 1 do voo. Origem e destino não mudam (a bola
 * chega no mesmo lugar e na mesma hora); muda só o caminho:
 * - chute: freia no ar, e o ponto mais alto fica no meio do caminho, não perto do fim;
 * - bola alta (passe longo, lançamento): cai em `QUIQUE_EM` e dá um quique baixo antes de chegar;
 * - passe rasteiro: sai forte e chega mais devagar.
 */
export function vooDaT5(trecho: { altura: number; chute?: boolean; chegaNaCabeca?: true }, s: number): { andamento: number; altura: number } {
  const h = trecho.altura;
  if (trecho.chute) {
    const andamento = 1 - (1 - s) * (1 - s);
    return { andamento, altura: h * 4 * andamento * (1 - andamento) };
  }
  if (h <= 0) return { andamento: s + ATRITO_DO_PASSE * s * (1 - s), altura: 0 };
  if (h < 0.15 || trecho.chegaNaCabeca || s < QUIQUE_EM) {
    const u = h < 0.15 || trecho.chegaNaCabeca ? s : s / QUIQUE_EM;
    return { andamento: s, altura: h * 4 * u * (1 - u) };
  }
  const u = (s - QUIQUE_EM) / (1 - QUIQUE_EM);
  return { andamento: s, altura: h * ALTURA_DO_QUIQUE * 4 * u * (1 - u) };
}
/** Duração de uma jogada no ritmo novo (s de jogo): ~7,5 s no Ao Vivo, como no Reels. */
export const DURACAO_JOGADA = 150;
/** Depois de gol (e no Apito Inicial), tempo mínimo para a comemoração e a saída de bola. */
const RESERVA_SAIDA = 70;
/**
 * T5 (ADR-0228): a festa do gol, em s de jogo depois de a bola entrar. Quem marcou comemora de `de` a
 * `ate`, parado no lugar, e a saída de bola espera até `saida`. A Partida não fica mais longa: o tempo
 * sai do toque de bola.
 */
export const FESTA_DO_GOL = { de: 12, ate: 74, saida: 90, letreiro: 92, reserva: 120 } as const;
/** T5: toque de bola mais curto que isso (s de jogo) não dá tempo de buscar a bola solta: ela espera parada. */
const TOQUE_CURTO = 20;
/** Velocidade da bola no toque de bola (campo por s de jogo) e limites de cada passe (s). */
const VEL_PASSE = 0.025;
/** Tempo (s de jogo) que a bola parada leva para encostar no pé de quem a pega. */
const PEGANDO = 5;

/** T5: a que distância quem busca a bola solta já a domina (campo). */
const PEGA_A_BOLA = 0.04;
const PASSE_MIN = 3;
const PASSE_MAX = 12;

/** T5: a comemoração do gol em andamento. `f` vai de 0 a 1 dentro dela (negativo antes); `peso`, de 0 a 1, é o destaque na tela. */
export interface FestaDoGol {
  slot: SlotRef;
  f: number;
  peso: number;
  /** O gol foi no alto da tela (a faixa fica embaixo). */
  golEmCima: boolean;
}

export type TipoDestaque = 'GOL' | 'DEFESA' | 'BLOQUEIO' | 'DESARME' | 'FORA' | 'FALTA';

export interface Destaque {
  tipo: TipoDestaque;
  lado: Lado;
  /** Quem protagonizou: autor do gol, goleiro da defesa, zagueiro do desarme, finalizador do chute fora. */
  protagonista: SlotRef;
  /** 0 → 1 enquanto o destaque está na tela. */
  progresso: number;
  /** Letreiro de cobrança de pênalti (menor que o de gol de jogo). */
  penalti?: boolean;
  /** T2: cartão na falta (o letreiro vira "Cartão amarelo!" ou "Expulso!"). */
  cartao?: 'AMARELO' | 'VERMELHO';
  /** Substituição (ADR-0061): quem ocupava o lugar do protagonista (titulares + Banco). */
  ocupante?: number;
  /** T2: o lance era uma cobrança de falta ou pênalti (muda o letreiro). */
  bolaParada?: Lance['bolaParada'];
  /** T3 (ADR-0094): Trave, Gol de placa, Rebote e Chute de longe mudam o letreiro. */
  trave?: true;
  golDePlaca?: true;
  rebote?: true;
  chuteDeLonge?: true;
  /** Gol: a bola entrou no gol do alto da tela. A faixa do gol fica do outro lado, longe da comemoração. */
  golEmCima?: boolean;
}

/** T3 (ADR-0094): a Partida tem as novidades de campo da Temporada 3. */
export const ehT3 = (r: Pick<ResultadoPartida, 'versaoSim' | 'juiz'>): boolean => r.juiz !== undefined;

export interface JogadorNoQuadro {
  slot: SlotRef;
  posicao: PosicaoT4;
  pos: Ponto;
  /** Deslocamento por segundo de jogo (para escolher o sprite e a direção). */
  vel: Ponto;
  /** Para onde o Jogador olha quando está parado (normalmente a bola). */
  olhar: Ponto;
  acao: AcaoJogador;
  /** Visual da T5 (ADR-0213): de 0 a 1 dentro da ação especial (chute, passe...), para os 3 tempos. */
  progressoAcao?: number;
  /** Substituição (ADR-0061): quem está no lugar (índice em titulares + Banco); sem ele, o titular. */
  ocupante?: number;
  /** Quem acabou de ser substituído, caminhando para fora do campo (não está mais no lugar). */
  saindo?: true;
}

export interface EstadoQuadro {
  t: number;
  minuto: number;
  placar: Record<Lado, number>;
  bola: Ponto;
  /** Altura da bola, 0 (no chão) a 1 (bem alta). */
  bolaAltura: number;
  /** Cabeceio: de 0 (no pé) a 1 (na altura da cabeça de quem cabeceia). */
  bolaNaCabeca?: number;
  /** Visual da T5 (ADR-0213): corrida, chute, bola e sombras novas. */
  t5?: true;
  /** Visual da T5 (ADR-0213): deslocamento da bola por s de jogo (giro e rastro). Ausente antes da T5. */
  bolaVel?: Ponto;
  jogadores: JogadorNoQuadro[];
  destaque: Destaque | null;
  /** T5 (ADR-0228): quem está comemorando o gol. */
  festa?: FestaDoGol;
  /** Lance em andamento (índice em `lances`), ou -1. */
  lanceAtual: number;
  /** O chute que está no ar (ou acabou de chegar): quem chutou e se vira gol (para o Rastro de fogo, ADR-0224). */
  chute?: ChuteNoAr;
  /** Estilo da jogada em andamento, se houver. */
  estilo: EstiloJogada | null;
  encerrada: boolean;
  /** Durante e depois da disputa de pênaltis (só quando ela existe e já começou). */
  penaltis: EstadoPenaltis | null;
  /** Temporada 2: Clima, segundo uniforme e Arquibancada (null nas Partidas da T1). */
  t2: InfoT2 | null;
  /** Temporada 2 (ADR-0054): o juiz em campo, só visual (null nas Partidas da T1). */
  juiz: JuizNoQuadro | null;
  /** Substituição na tela (ADR-0061): as trocas em andamento e 0 → 1 do letreiro. */
  trocas?: { lista: Troca[]; progresso: number } | null;
  /** T2 (ADR-0074): os cartões que o juiz já mostrou até aqui, para o placar e o @. */
  cartoes?: CartaoNoJogo[];
  /** T3: nos Acréscimos, o minuto a mais (o relógio mostra 90+n). */
  acrescimo?: number;
  /** T3: a placa dos Acréscimos levantada (total de minutos e 0 → 1 enquanto aparece). */
  placaDosAcrescimos?: { minutos: number; progresso: number };
  /** T3: o Time que está na Pressão final no lance em andamento. */
  pressao?: Lado[];
  /** A Jogada da Formação no lance (T5, ADR-0212): o nome aparece embaixo do placar, do lado de quem fez. */
  jogada?: { tipo: JogadaT5; lado: Lado };
  /** T3 (ADR-0094): o Perfil do Juiz, mostrado no começo da Partida (0 → 1 enquanto aparece). */
  placaDoJuiz?: { perfil: PerfilDoJuiz; progresso: number };
  /** T6 (ADR-0210): o jogo está parado (Intervalo ou Prorrogação), com a cartela (0 → 1). */
  pausa?: { tipo: TipoDePausa; progresso: number };
  /** T6: os Times trocaram de lado (o mandante ataca para baixo). */
  trocado?: true;
}

/** Um cartão mostrado na Partida (ADR-0074): de que Time, quem levou (ocupante da vaga) e a cor. */
export interface CartaoNoJogo {
  lado: Lado;
  ocupante: number;
  cartao: 'AMARELO' | 'VERMELHO';
  /** s de jogo em que o juiz levanta o cartão. */
  t: number;
}

/** Fração do letreiro da falta em que o cartão já está no ar (o juiz levanta entre 0,06 e 0,2). */
export const CARTAO_NO_AR = 0.2;

/** Uma ação especial da Timeline, em s de jogo (Visão 3D). */
export interface AcaoNoTempo {
  slot: SlotRef;
  acao: AcaoJogador;
  inicio: number;
  fim: number;
  /** Quando a bola sai de quem faz a ação (chute, passe, cabeceio, arremesso). */
  sai?: number;
}

const mesmoSlot = (a: SlotRef, b: SlotRef): boolean => a.lado === b.lado && a.indice === b.indice;

/** Um Jogador na tela, com a Posição da vaga dele. */
export interface JogadorNoToque {
  slot: SlotRef;
  posicao: PosicaoT4;
}

/**
 * A bola no toque de bola entre os lances (ADR-0045): com quem está, o passe em andamento ou
 * parada (saída de bola). `lado` é o Time com a bola; `bola`, a posição dela no campo.
 */
export type BolaNoToque =
  | { tipo: 'POSSE'; lado: Lado; com: JogadorNoToque; bola: Ponto }
  | { tipo: 'PASSE'; lado: Lado; de: JogadorNoToque | null; para: JogadorNoToque | null; bola: Ponto }
  | { tipo: 'PARADA'; lado: Lado; bola: Ponto };

/** Temporada 2 (ADR-0019): o que só aparece nas Partidas com as regras da T2. */
export interface InfoT2 {
  clima: Clima;
  /** Lado que joga com o segundo uniforme (as camisas se confundiam), ou null. */
  segundoUniforme: Lado | null;
  /** Tamanho de cada torcida na Arquibancada (cresce com o Elenco). */
  torcida: Record<Lado, number>;
}

interface Janela {
  lance: Lance;
  inicio: number;
  fim: number;
  /** Instante em que a jogada se resolve (chute ou desarme). */
  resolucao: number;
  /** T5 (ADR-0214): onde acaba a construção (os passos) e começa a jogada de sempre. */
  inicioDaJogada?: number;
}

/**
 * Trecho contínuo da Timeline com um Plano: a jogada de um lance ou um intervalo de toque de bola
 * (só no ritmo novo). Nas partidas antigas, as faixas são as próprias janelas dos lances.
 */
const entre = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y);

interface VooLongo {
  inicio: number;
  /** Quando devia chegar, e quando chega. */
  marcado: number;
  fim: number;
  trecho: Extract<TrechoBola, { tipo: 'VOO' }>;
  de: Ponto;
  para: Alvo;
}

/** O mais rápido que um passe anda no chão ou no alto (unidades da régua por s de jogo): uns 40 por s de Ao Vivo. */
const BOLA_MAXIMA = 2;

/** T5, em unidades da régua: a que distância da bola fica quem cobre, e o espaço que quem não está no lance deixa. */
const COBRE = 6;
const ESPACO_DO_LANCE = 8.5;
/** O ponto a `d` unidades da régua de `a`, na direção de `b`. */
const aPassos = (a: Ponto, b: Ponto, d: number): Ponto => {
  const n = Math.hypot((b.x - a.x) * REGUA.x, (b.y - a.y) * REGUA.y) || 1;
  return lerpP(a, b, d / n);
};

/** Um toque na bola (ou decisão) marcado: `firme` = o lugar não pode mudar. */
interface Compromisso {
  t: number;
  p: Ponto;
  firme: boolean;
}

interface Faixa {
  inicio: number;
  fim: number;
  plano: Plano;
  trilhas: Map<string, QuadroAtor[]>;
  /** Índice do lance (em `lances`), ou -1 no toque de bola. */
  indiceLance: number;
  lance?: Lance;
  proximo?: Lance;
  /** Toque de bola: quem está com a bola (o Time que ataca no lance seguinte). */
  toque?: { posse: Lado };
  /** T6: o jogo parado, com os Times indo para a beira do campo e voltando do outro lado. */
  pausa?: Pausa;
}

/** Intervalo de toque de bola antes do lance `antes` (ou depois do último, se `antes` = nº de lances). */
interface Intervalo {
  inicio: number;
  fim: number;
  antes: number;
  /** Começo de um tempo: saída de bola do meio. */
  abreTempo?: boolean;
  /** Até o apito do fim de um tempo: não há lance seguinte. */
  fechaTempo?: boolean;
}

/** Por quantos segundos de jogo um destaque fica na tela. */
const DURACAO_DESTAQUE: Record<TipoDestaque, number> = { GOL: 75, DEFESA: 40, BLOQUEIO: 35, DESARME: 25, FORA: 30, FALTA: 45 };
const duracaoDoDestaque = (tipo: TipoDestaque, t5: boolean): number => (t5 && tipo === 'GOL' ? FESTA_DO_GOL.letreiro : DURACAO_DESTAQUE[tipo]);
/** Intervalo (s de jogo) usado para medir a velocidade de cada Jogador. */
const DT_VEL = 0.6;

/** Posições-base (lado mandante, que ataca para y = 0). O visitante é espelhado. */
const BASE_POR_POSICAO: Record<Posicao, Ponto[]> = {
  GOL: [{ x: 0.5, y: 0.93 }],
  ZAG: [{ x: 0.32, y: 0.79 }, { x: 0.68, y: 0.79 }],
  MEI: [{ x: 0.36, y: 0.62 }, { x: 0.64, y: 0.62 }],
  ATA: [{ x: 0.4, y: 0.44 }, { x: 0.6, y: 0.44 }],
  // T4: lugares provisórios até o desenho de 11 em campo (posicoesBase usa a família por enquanto).
  LAT: [{ x: 0.12, y: 0.74 }, { x: 0.88, y: 0.74 }],
  VOL: [{ x: 0.4, y: 0.7 }, { x: 0.6, y: 0.7 }],
  PON: [{ x: 0.12, y: 0.47 }, { x: 0.88, y: 0.47 }],
};
/**
 * Formação (ADR-0044): com um ou três numa linha, o desenho muda. Um fica no meio; três abrem,
 * e o do meio fica um pouco atrás (o zagueiro da sobra, o volante do 2-3-1).
 */
const BASE_POR_QUANTIDADE: Partial<Record<Posicao, Record<number, Ponto[]>>> = {
  ZAG: { 3: [{ x: 0.24, y: 0.78 }, { x: 0.5, y: 0.82 }, { x: 0.76, y: 0.78 }] },
  MEI: { 1: [{ x: 0.5, y: 0.62 }], 3: [{ x: 0.24, y: 0.6 }, { x: 0.5, y: 0.65 }, { x: 0.76, y: 0.6 }] },
  ATA: { 1: [{ x: 0.5, y: 0.42 }] },
};

const espelhar = (p: Ponto, lado: Lado): Ponto => (lado === 'mandante' ? p : { x: 1 - p.x, y: 1 - p.y });
const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;
const lerpP = (a: Ponto, b: Ponto, f: number): Ponto => ({ x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) });
const suave = (f: number): number => f * f * (3 - 2 * f);
const limitar = (x: number, min = 0, max = 1): number => Math.min(max, Math.max(min, x));
/** 0 fora de [a, d]; sobe de a até b; 1 de b até c; desce de c até d. */
const trapezio = (f: number, a: number, b: number, c: number, d: number): number =>
  f <= a || f >= d ? 0 : f < b ? suave((f - a) / (b - a)) : f <= c ? 1 : suave((d - f) / (d - c));
/** Onde o juiz fica na disputa de pênaltis: ao lado da área, fora da roda. */
const JUIZ_NOS_PENALTIS: Ponto = { x: 0.74, y: 0.2 };
const chave = (s: SlotRef) => `${s.lado}:${s.indice}`;


export class Timeline {
  readonly janelas: Janela[];
  readonly planos: Plano[];
  /** Disputa de pênaltis depois dos 90 minutos, se houve. */
  readonly disputa: Disputa | null;
  private readonly bases: Record<Lado, Ponto[]>;
  private readonly trilhas: Map<string, QuadroAtor[]>[];
  /** Jogadas e intervalos de toque de bola, em ordem (ADR-0045). */
  private readonly faixas: Faixa[];
  /** Ritmo novo (ADR-0045): jogada de duração fixa e toque de bola entre os lances. */
  readonly novo: boolean;
  /** Movimento de quem está fora do lance (pressão, apoio, cobertura): só no motor de onze da T5. */
  private readonly movimentoDaT5: boolean;
  private readonly fisica: typeof FISICA;
  /** Ritmo novo: quando e onde cada Jogador toca na bola ou decide o lance, em ordem. */
  private readonly compromissos: Map<string, Compromisso[]>;
  /** Posições depois da física, a cada FISICA.dt (x, y intercalados), por slot. */
  private readonly ordens = new Map<Faixa, Map<string, number>>();
  private corridas: Map<string, Float32Array>;
  /** Dribles desenhados (ADR-0221), em ordem. */
  readonly dribles: readonly Drible[] = [];
  /** Passes e chutões sem tempo de chegar no trecho deles: a bola segue viajando no trecho seguinte. */
  private readonly voos: readonly VooLongo[];

  /** Temporada 2: Clima, uniformes e Arquibancada; null nas Partidas da T1. */
  readonly t2: InfoT2 | null;
  /** Visual da T5 (ADR-0213). */
  readonly visualT5: boolean;
  /** Temporada 2: instante (s de jogo) em que cada expulso deixa o campo. */
  private readonly saidas: Map<string, number>;
  /** Os cartões da Partida, na ordem (ADR-0074). */
  readonly cartoes: CartaoNoJogo[];
  /** Temporada 2: corrida do juiz (x, y intercalados a cada FISICA.dt); null na T1. */
  private readonly corridaDoJuiz: Float32Array | null;
  /** Substituições do intervalo (ADR-0061), com o instante em que aparecem. */
  readonly trocas: Troca[];
  /** T3: instante (s de jogo) em que começam os Acréscimos; null antes da T3. */
  readonly inicioDosAcrescimos: number | null;
  /** Fim dos 90 minutos na Timeline: 5400 s, ou 9000 na Partida longa (ADR-0161). */
  readonly duracaoDoJogo: number;
  /** Segundos de Timeline por minuto do relógio: 60, ou 100 na Partida longa. */
  readonly segundosPorMinuto: number;
  private readonly fimDaPlacaDosAcrescimos: number;
  /** Os tempos do jogo e as paradas entre eles (T6, ADR-0210). */
  readonly tempos: TempoDeJogo[];
  readonly pausas: Pausa[];

  constructor(
    readonly resultado: ResultadoPartida,
    readonly escalacoes: Record<Lado, Escalacao>,
    extras: { torcida?: Record<Lado, number> } = {},
  ) {
    this.bases = {
      mandante: posicoesBase(escalacoes.mandante, 'mandante'),
      visitante: posicoesBase(escalacoes.visitante, 'visitante'),
    };
    this.novo = ritmoNovo(resultado);
    this.visualT5 = temVisualDaT5(resultado);
    this.movimentoDaT5 = temMovimentoDaT5(resultado, escalacoes);
    const { tempos, pausas } = temposDoJogo(resultado);
    this.tempos = tempos;
    this.pausas = pausas;
    this.duracaoDoJogo = tempos.at(-1)!.fim;
    this.segundosPorMinuto = (tempos[0]!.fim - tempos[0]!.inicio) / tempos[0]!.minutoAte;
    let lances: readonly Lance[] = resultado.lances;
    const encaixe = { janelas: [] as Janela[], intervalos: [] as Intervalo[] };
    /** Índices do último lance de cada tempo: depois dele não há lance seguinte na mesma jogada. */
    const ultimosDoTempo = new Set<number>();
    for (const tempo of tempos) {
      const base = encaixe.janelas.length;
      const dele = tempos.length === 1 ? lances : lances.filter((l) => l.minuto > tempo.minutoDe && l.minuto <= tempo.minutoAte);
      const cheias = montarJanelas(dele, tempo, this.visualT5);
      const e = this.novo ? encaixarJogadas(cheias, dele, tempo, this.visualT5) : { janelas: cheias, intervalos: [] };
      encaixe.janelas.push(...e.janelas);
      encaixe.intervalos.push(...e.intervalos.map((x) => ({ ...x, antes: x.antes + base })));
      if (dele.length) ultimosDoTempo.add(base + dele.length - 1);
    }
    this.fisica = this.novo ? FISICA_DE_GENTE : FISICA;
    // T5: num lance apertado, a construção perde os primeiros passos (`noTempoQueTem`).
    lances = encaixe.janelas.map((j) => j.lance);
    const seguinte = (i: number): Lance | undefined => (ultimosDoTempo.has(i) ? undefined : lances[i + 1]);
    this.janelas = encaixe.janelas;
    // O expulso sai do campo depois que o cartão aparece.
    this.saidas = new Map(
      this.janelas.flatMap((j) => (j.lance.falta?.cartao === 'VERMELHO' ? [[chave(j.lance.falta.autor), j.resolucao + DURACAO_DESTAQUE.FALTA * 0.7] as [string, number]] : [])),
    );
        /** Antes destes lances há toque de bola (ritmo novo): a jogada começa com a bola no criador. */
    // T5: um toque de bola curto demais para alguém buscar a bola solta deixa a bola parada; o lance
    // seguinte começa com quem vai jogar correndo até ela (a bola não voa sozinha para o pé dele).
    const curto = (x: Intervalo) => this.visualT5 && x.fim - x.inicio < TOQUE_CURTO && !x.abreTempo && lances[x.antes - 1]?.tipo !== 'GOL';
    const comToqueAntes = new Set(encaixe.intervalos.filter((x) => !x.fechaTempo && !curto(x)).map((x) => x.antes));
    // Jogo contínuo: a bola só volta ao meio depois de gol. Nos outros lances ela termina
    // com quem começa o próximo ataque (passe ou chutão recuperado) e o próximo sai dali.
    // Bola parada: antes de um escanteio a bola sai pela linha de fundo; antes de um lateral,
    // pela linha lateral, onde o próximo lance é cobrado.
    const saida = (i: number): Ponto => {
      const proximo = seguinte(i);
      if (!proximo || lances[i]!.tipo === 'GOL') return MEIO;
      if (proximo.bolaParada === 'ESCANTEIO') return pontoDoEscanteio(proximo);
      if (proximo.bolaParada === 'LATERAL') return pontoDoLateral(proximo, this.bases);
      if (proximo.bolaParada && COBRANCAS_DE_FALTA.has(proximo.bolaParada)) return pontoDaFalta(proximo, lances[i], this.bases);
      // T3: antes do Rebote, a bola fica solta na frente do gol.
      if (proximo.rebote) return this.visualT5 ? pontoDaSobra(proximo, this.bases) : pontoDoRebote(proximo);
      // T5: a bola termina com quem começa a construção do próximo lance.
      const quem = this.visualT5 ? primeiroComBola(proximo) : proximo.criador;
      const base = this.bases[quem.lado][quem.indice]!;
      if (!this.novo) return base;
      // Quem está longe demais do gol para chegar lá correndo recebe mais à frente.
      const j = this.janelas[i + 1]!;
      const gol = golAlvo(quem.lado);
      const longe = Math.min(Math.abs(base.y - gol), Math.max(0.42, 0.22 + this.fisica.sprint * 0.5 * (j.resolucao - j.inicio)));
      return { x: base.x, y: gol + Math.sign(base.y - gol) * longe };
    };
    const t3 = ehT3(resultado);
    this.planos = lances.map((l, i) => {
      const proximo = seguinte(i);
      const base = montarPlano(l, this.bases, escalacoes, resultado.seed, {
        duracao: this.janelas[i]!.fim - this.janelas[i]!.inicio,
        entrada: i === 0 || ultimosDoTempo.has(i - 1) ? MEIO : saida(i - 1),
        saida: saida(i),
        sprint: this.fisica.sprint,
        ...(this.movimentoDaT5 ? { movimentoDaT5: true } : {}),
        ...(proximo?.bolaParada === 'ESCANTEIO' ? { escanteio: pontoDoEscanteio(proximo) } : {}),
        ...(proximo?.bolaParada && l.tipo !== 'GOL'
          ? { cobrancaSeguinte: { slot: cobradorDaBolaParada(proximo, this.bases, escalacoes), ponto: pontoDoCobrador(proximo, this.bases, l) } }
          : {}),
        // Ritmo novo: depois do gol a bola fica na rede; quem sofreu vai buscá-la no toque de bola.
        ...(this.novo && l.tipo === 'GOL' ? { golFicaNaRede: true } : {}),
        ...(t3 ? { t3: true } : {}),
        ...(proximo?.rebote && l.tipo === 'DEFESA' ? { rebote: pontoDoRebote(proximo) } : {}),
      });
      // Rebote no onze (ADR-0225): o goleiro espalma e os dois da disputa já vão na bola.
      const plano = !this.visualT5
        ? base
        : l.rebote
          ? reboteRapido(base, l)
          : proximo?.rebote
            ? comEspalmada(base, proximo, pontoDaSobra(proximo, this.bases))
            : base;
      // T5 (ADR-0214): a construção (os passos da sim) vem antes da jogada.
      const comPassos = this.visualT5 ? comConstrucao(l, plano, this.bases, i === 0 || ultimosDoTempo.has(i - 1) ? MEIO : saida(i - 1), saida(i), DURACAO_JOGADA) : plano;
      // Ritmo novo: depois do toque de bola, a jogada começa com a bola já no pé do criador (ou de quem começa a construção).
      const pronto = this.novo && comToqueAntes.has(i) ? comecaNoCriador(comPassos, this.visualT5 ? primeiroComBola(l) : l.criador) : comPassos;
      // T5: bola solta não voa sozinha até o pé de ninguém; quem vai jogar corre até ela.
      return pronto;
    });
    // T5: bola solta não voa sozinha até o pé de ninguém; quem vai jogar corre até ela.
    if (this.visualT5) {
      this.planos = this.planos.map((p, i) => {
        const jn = this.janelas[i]!;
        return comBolaBuscada(p, jn.fim - jn.inicio, (s, f) => this.estimativaDe(s, jn.inicio + f * (jn.fim - jn.inicio), i - 1, jn.lance, f));
      });
    }
    this.trilhas = this.planos.map((p) => new Map(p.atores.map((a) => [chave(a.slot), a.quadros])));
    const faixasDosLances: Faixa[] = this.janelas.map((j, i) => ({
      inicio: j.inicio,
      fim: j.fim,
      plano: this.planos[i]!,
      trilhas: this.trilhas[i]!,
      indiceLance: i,
      lance: j.lance,
      ...(seguinte(i) ? { proximo: seguinte(i)! } : {}),
    }));
    const faixasDoToque: Faixa[] = encaixe.intervalos.map((iv) => {
      const bruto = this.planoDoToque(iv, lances, resultado.seed);
      const plano = this.visualT5 ? comBolaBuscada(bruto, iv.fim - iv.inicio, (s, f) => this.estimativaDe(s, iv.inicio + f * (iv.fim - iv.inicio), iv.antes - 1)) : bruto;
      return {
        inicio: iv.inicio,
        fim: iv.fim,
        plano,
        trilhas: new Map(plano.atores.map((a) => [chave(a.slot), a.quadros])),
        indiceLance: -1,
        toque: { posse: this.posseNoToque(iv, lances) },
      };
    });
    const faixasDasPausas: Faixa[] = pausas.map((pausa) => ({
      inicio: pausa.inicio,
      fim: pausa.fim,
      plano: { estilo: 'TABELA', atores: [], bola: [{ de: 0, ate: 1, tipo: 'PARADA', ponto: MEIO }], acoes: [] },
      trilhas: new Map(),
      indiceLance: -1,
      pausa,
    }));
    this.faixas = [...faixasDosLances, ...faixasDoToque, ...faixasDasPausas].sort((x, y) => x.inicio - y.inicio);
    this.disputa = montarDisputa(resultado, this.duracaoDoJogo);
    this.compromissos = this.novo ? this.acharCompromissos() : new Map();
    this.corridas = this.simularCorridas();
    this.dribles = this.novo ? this.acharDribles(resultado.seed) : [];
    // De novo, só para os marcadores, que agora vão para o lugar em que são driblados.
    if (this.dribles.length) for (const [k, c] of this.simularCorridas(this.dribles.map((d) => d.marcador))) this.corridas.set(k, c);
    this.comFintas();
    this.voos = this.novo ? this.acharVoosLongos() : [];
    const torcidaPadrao = (lado: Lado) => 4 + 2 * escalacoes[lado].jogadores.filter((j) => j.jogadorId !== null).length;
    this.t2 = ehT2(resultado)
      ? {
          clima: climaDaPartida(resultado.seed),
          segundoUniforme: quemUsaSegundoUniforme(resultado.times),
          torcida: extras.torcida ?? { mandante: torcidaPadrao('mandante'), visitante: torcidaPadrao('visitante') },
        }
      : null;
    this.corridaDoJuiz = this.t2 ? this.simularJuiz() : null;
    this.trocas = trocasDaPartida(resultado, escalacoes, this.janelas, (minuto) => this.instanteDoMinuto(minuto) - (minuto === 45 && pausas.length ? DURACAO_TROCA : 0));
    // T3: os Acréscimos começam com o primeiro lance deles (o relógio chega aos 90 ali).
    const primeiroAcrescimo = this.janelas.findIndex((j) => j.lance.acrescimo);
    this.inicioDosAcrescimos = t3 && primeiroAcrescimo > 0 ? this.janelas[primeiroAcrescimo]!.inicio : null;
    // A placa fica levantada durante o primeiro lance dos Acréscimos (no Reels, ela aparece junto).
    this.fimDaPlacaDosAcrescimos = this.inicioDosAcrescimos === null ? 0 : Math.max(this.inicioDosAcrescimos + DURACAO_PLACA_DOS_ACRESCIMOS, this.janelas[primeiroAcrescimo]!.fim);
    // Cartões (ADR-0074): contam no placar e no @ a partir de quando o juiz levanta.
    this.cartoes = this.janelas.flatMap((j) => {
      const f = j.lance.falta;
      if (!f?.cartao) return [];
      return [{ lado: f.autor.lado, ocupante: this.ocupanteEm(f.autor, j.resolucao), cartao: f.cartao, t: j.resolucao + DURACAO_DESTAQUE.FALTA * CARTAO_NO_AR }];
    });
  }

  /** Quem ocupa o lugar em t (índice em titulares + Banco). */
  ocupanteEm(slot: SlotRef, t: number): number {
    const troca = this.trocas.find((x) => x.lado === slot.lado && x.lugar === slot.indice && t >= x.t);
    return troca ? troca.ocupante : slot.indice;
  }

  /**
   * O que a bola está fazendo no toque de bola (ADR-0045) em t: com quem está, de quem para quem
   * vai o passe, ou parada (saída de bola). null durante uma jogada e nas Partidas antigas, que
   * não têm toque de bola. A narração do Ao Vivo usa isto para só falar do que está na tela.
   */
  bolaNoToque(t: number): BolaNoToque | null {
    if (t < 0 || t > this.duracaoDoJogo) return null;
    const k = this.faixaEm(t);
    const faixa = k >= 0 ? this.faixas[k]! : null;
    if (!faixa?.toque) return null;
    const f = this.fracao(k, t);
    const bolas = faixa.plano.bola;
    const trecho = bolas.find((b) => f >= b.de && f < b.ate) ?? bolas[bolas.length - 1]!;
    const bola = this.bolaEm(t, k).pos;
    const posicao = (s: SlotRef) => this.escalacoes[s.lado].jogadores[s.indice]!.posicao;
    const jogador = (s: SlotRef) => ({ slot: s, posicao: posicao(s) });
    if (trecho.tipo === 'POSSE') return { tipo: 'POSSE', lado: trecho.ator.lado, com: jogador(trecho.ator), bola };
    if (trecho.tipo === 'VOO') {
      const de = 'ator' in trecho.origem ? jogador(trecho.origem.ator) : null;
      const para = 'ator' in trecho.destino ? jogador(trecho.destino.ator) : null;
      return { tipo: 'PASSE', lado: de?.slot.lado ?? para?.slot.lado ?? faixa.toque.posse, de, para, bola };
    }
    return { tipo: 'PARADA', lado: faixa.toque.posse, bola };
  }

  /**
   * Trecho de jogo que o lance `i` pode mostrar sem aparecer outro lance: depois do fim do
   * anterior (e do letreiro dele) e antes do começo do seguinte. É o que o Reels usa para
   * mostrar mais da jogada, em vez de câmera lenta, quando a fala é longa (ADR-0071).
   */
  trechoLivre(i: number): { de: number; ate: number } {
    const antes = this.janelas[i - 1];
    const depois = this.janelas[i + 1];
    return {
      de: antes ? Math.max(antes.fim, antes.resolucao + duracaoDoDestaque(antes.lance.tipo, this.visualT5)) : 0,
      ate: Math.min(depois ? depois.inicio : Infinity, this.fimDoTempoEm(this.janelas[i]!.inicio)),
    };
  }

  /** O tempo de jogo em t (numa parada, o que acabou de terminar). */
  tempoEm(t: number): TempoDeJogo {
    return [...this.tempos].reverse().find((x) => t >= x.inicio) ?? this.tempos[0]!;
  }

  /** Quando acaba o tempo de jogo em andamento em t. */
  fimDoTempoEm(t: number): number {
    return this.tempoEm(t).fim;
  }

  /** T5: o gol que está sendo comemorado em t. */
  private golEmFesta(t: number): Janela | null {
    if (!this.visualT5) return null;
    return this.janelas.find((j) => j.lance.tipo === 'GOL' && !!j.lance.finalizador && t >= j.resolucao + 4 && t < j.resolucao + FESTA_DO_GOL.ate) ?? null;
  }

  /** T5 (ADR-0228): quem está comemorando em t, quanto da comemoração passou e quanto do destaque dela já abriu. */
  festaEm(t: number): FestaDoGol | null {
    const j = this.golEmFesta(t);
    if (!j) return null;
    const s = t - j.resolucao;
    const { de, ate } = FESTA_DO_GOL;
    return { slot: j.lance.finalizador!, f: (s - de) / (ate - de), peso: suave(limitar((s - 6) / 12)) * (1 - suave(limitar((s - ate + 12) / 12))), golEmCima: this.bolaNoInstante(j.resolucao).pos.y < 0.5 };
  }

  /** O jogo está parado em t (Intervalo ou Prorrogação, T6)? */
  pausaEm(t: number): Pausa | null {
    return this.pausas.find((p) => t >= p.inicio && t < p.fim) ?? null;
  }

  /** Quando a bola volta a rolar depois do minuto (45' na T6: o começo do 2º tempo). */
  private instanteDoMinuto(minuto: number): number {
    const x = [...this.tempos].reverse().find((y) => minuto >= y.minutoDe) ?? this.tempos[0]!;
    return x.inicio + (minuto - x.minutoDe) * this.segundosPorMinuto;
  }

  /** O minuto do relógio em t, sem os Acréscimos. */
  minutoEm(t: number): number {
    const x = this.tempoEm(t);
    return Math.min(x.minutoAte, x.minutoDe + Math.max(0, t - x.inicio) / this.segundosPorMinuto);
  }

  /** Os Times estão de lado trocado em t? (troca no meio de cada parada) */
  private trocadoEm(t: number): boolean {
    return this.pausas.filter((p) => t >= p.virada).length % 2 === 1;
  }

  /**
   * A Timeline calcula tudo com o mandante atacando para y = 0; com os lados trocados (T6), o
   * que vai para a tela é girado meia volta.
   */
  private naTela(p: Ponto, t: number): Ponto {
    return this.trocadoEm(t) ? { x: 1 - p.x, y: 1 - p.y } : p;
  }

  /** Onde a bola está em t (s de jogo, só os 90 minutos) e a altura dela. Usado pela câmera e pelo rastro do Reels. */
  bolaNoInstante(t: number): { pos: Ponto; altura: number; cabeca: number } {
    const tt = limitar(t, 0, this.duracaoDoJogo);
    const b = this.bolaEm(tt, this.faixaEm(tt));
    return { ...b, pos: this.naTela(b.pos, tt) };
  }

  /** O chute a gol que está no ar em t, qualquer que seja o fim dele (gol, defesa, trave, fora ou bloqueio). */
  chuteEm(t: number): ChuteNoAr | null {
    const { lance, plano, inicio, fim } = this.faixas[this.faixaEm(t)] ?? {};
    if (!lance || !plano) return null;
    const em = (f: number) => inicio! + f * (fim! - inicio!);
    const voo = plano.bola.find((b) => b.tipo === 'VOO' && b.chute && t >= em(b.de) && t < em(b.ate) + RABO_DO_CHUTE);
    if (voo?.tipo !== 'VOO') return null;
    // Na cobrança a bola sai do ponto, e não do pé de alguém.
    const de = 'ator' in voo.origem ? voo.origem.ator : (lance.finalizador ?? lance.criador);
    return { de, gol: lance.tipo === 'GOL' };
  }

  /** O lugar ainda tem Jogador em campo em t? (o expulso não volta) */
  emCampo(slot: SlotRef, t: number): boolean {
    return t < (this.saidas.get(chave(slot)) ?? Infinity);
  }

  /** Onde está o Jogador de um lugar em t (s de jogo, só os 90 minutos). A câmera de "Seguir" usa. */
  posicaoNoInstante(slot: SlotRef, t: number): Ponto {
    return this.naTela(this.corridaEm(slot, t), t);
  }

  /** A troca que está na tela em t, se houver (a placa do juiz). */
  trocaEm(t: number): Troca | null {
    return this.trocas.find((x) => t >= x.t && t < x.t + DURACAO_TROCA) ?? null;
  }

  /** O que o juiz está fazendo em t: acompanhando a bola, indo à falta ou voltando depois do gol. */
  private momentoDoJuiz(t: number, bola: Ponto): MomentoDoJuiz {
    for (let i = this.janelas.length - 1; i >= 0; i--) {
      const j = this.janelas[i]!;
      if (t < j.resolucao) continue;
      const tipo = j.lance.tipo;
      if (tipo === 'FALTA' && j.lance.falta && t < j.resolucao + DURACAO_DESTAQUE.FALTA) return { tipo: 'FALTA', autor: this.corridaEm(j.lance.falta.autor, t) };
      if (tipo === 'GOL' && t < j.resolucao + duracaoDoDestaque('GOL', this.visualT5)) return { tipo: 'GOL' };
      break;
    }
    return { tipo: 'JOGO', bola };
  }

  /** Integra a corrida do juiz com a mesma física dos Jogadores, um pouco mais lento. */
  private simularJuiz(): Float32Array {
    const n = Math.ceil(this.duracaoDoJogo / this.fisica.dt) + 1;
    const saida = new Float32Array(n * 2);
    const p = { ...JUIZ_NO_APITO_INICIAL };
    const v = { x: 0, y: 0 };
    for (let k = 0; k < n; k++) {
      const t = Math.min(k * this.fisica.dt, this.duracaoDoJogo);
      if (k > 0) {
        this.virarSePreciso(k, t, p, v);
        const alvo = alvoDoJuiz(this.momentoDoJuiz(t, this.bolaEm(t, this.faixaEm(t)).pos));
        const dx = alvo.pos.x - p.x;
        const dy = alvo.pos.y - p.y;
        const dist = Math.hypot(dx, dy);
        // Longe do lance, o juiz dispara para alcançar; perto, acompanha trotando.
        const teto = (alvo.naJogada || dist > 0.2 ? this.fisica.sprint : this.fisica.trote) * RITMO_DO_JUIZ;
        const rapidez = Math.min(teto, dist / this.fisica.chegada, this.fisica.freada * Math.sqrt(dist));
        const desejada = dist > 1e-6 ? { x: (dx / dist) * rapidez, y: (dy / dist) * rapidez } : { x: 0, y: 0 };
        let ax = desejada.x - v.x;
        let ay = desejada.y - v.y;
        const a = Math.hypot(ax, ay);
        const amax = this.fisica.aceleracao * this.fisica.dt;
        if (a > amax) {
          ax *= amax / a;
          ay *= amax / a;
        }
        v.x += ax;
        v.y += ay;
        p.x += v.x * this.fisica.dt;
        p.y += v.y * this.fisica.dt;
      }
      saida[k * 2] = p.x;
      saida[k * 2 + 1] = p.y;
    }
    return saida;
  }

  /**
   * No passo em que os Times trocam de lado (T6), a conta gira meia volta junto com a tela: quem
   * está na beira do campo continua no mesmo lugar e corre dali para o outro lado.
   */
  private virarSePreciso(k: number, t: number, p: Ponto, v: Ponto): void {
    if (!this.pausas.length || this.trocadoEm(t) === this.trocadoEm((k - 1) * this.fisica.dt)) return;
    p.x = 1 - p.x;
    p.y = 1 - p.y;
    v.x = -v.x;
    v.y = -v.y;
  }

  /** Passo da física em t e a fração até o seguinte; não mistura os dois lados da troca de campo. */
  private passoEm(t: number, passos: number): { k: number; r: number } {
    const u = limitar(t, 0, this.duracaoDoJogo) / this.fisica.dt;
    const k = Math.min(Math.floor(u), passos - 2);
    if (this.pausas.length && this.trocadoEm(k * this.fisica.dt) !== this.trocadoEm((k + 1) * this.fisica.dt)) return { k, r: this.trocadoEm(t) === this.trocadoEm(k * this.fisica.dt) ? 0 : 1 };
    return { k, r: u - k };
  }

  /** Um instante um pouco antes de t (para medir a velocidade), sem cruzar a troca de lado. */
  private poucoAntes(t: number): number {
    const antes = Math.max(0, t - DT_VEL);
    return this.trocadoEm(antes) === this.trocadoEm(t) ? antes : t;
  }

  /** Posição do juiz em t (interpolada entre os passos). */
  private juizEm(t: number): Ponto {
    const arr = this.corridaDoJuiz!;
    const { k, r } = this.passoEm(t, arr.length / 2);
    return { x: limitar(lerp(arr[k * 2]!, arr[k * 2 + 2]!, r), 0.03, 0.97), y: limitar(lerp(arr[k * 2 + 1]!, arr[k * 2 + 3]!, r), 0.02, 0.98) };
  }

  /** O juiz no quadro: posição, para onde corre e o gesto (apito ou cartão) na falta. */
  private juizNoQuadro(t: number, bola: Ponto, destaque: Destaque | null, jogadores: JogadorNoQuadro[]): JuizNoQuadro | null {
    if (!this.corridaDoJuiz) return null;
    const pos = this.juizEm(t);
    const antes = this.juizEm(this.poucoAntes(t));
    const vel = { x: (pos.x - antes.x) / DT_VEL, y: (pos.y - antes.y) / DT_VEL };
    const correndo = Math.hypot(vel.x, vel.y) > 0.0016;
    // Substituição (ADR-0061): o juiz levanta a placa enquanto o reserva entra.
    const troca = this.trocaEm(t);
    if (troca) return { pos, vel, seed: this.resultado.seed, olhar: this.naTela({ x: troca.lado === 'mandante' ? 0.02 : 0.98, y: 0.5 }, t), acao: 'PLACA' };
    if (destaque?.tipo === 'FALTA') {
      const autor = jogadores.find((j) => j.slot.lado === destaque.protagonista.lado && j.slot.indice === destaque.protagonista.indice);
      const dist = autor ? Math.hypot(autor.pos.x - pos.x, autor.pos.y - pos.y) : 0;
      const gesto = acaoNaFalta(destaque.progresso, destaque.cartao, dist);
      if (gesto) return { pos, vel, seed: this.resultado.seed, olhar: autor?.pos ?? bola, acao: gesto, ...(gesto === 'CARTAO' && destaque.cartao ? { cartao: destaque.cartao } : {}) };
    }
    return { pos, vel, seed: this.resultado.seed, olhar: bola, acao: correndo ? 'CORRENDO' : 'PARADO' };
  }

  /** Onde e quando cada um toca na bola ou decide o lance, com o caminho entre um e outro na velocidade de gente. */
  private acharCompromissos(): Map<string, Compromisso[]> {
    const saida = new Map<string, Compromisso[]>();
    this.faixas.forEach((faixa, indice) => {
      const dur = faixa.fim - faixa.inicio;
      const marcar = (slot: SlotRef, f: number, firme: boolean) => {
        const t = faixa.inicio + f * dur;
        // Quem só está na formação joga de onde estiver.
        const trilha = faixa.trilhas.get(chave(slot));
        const alvo = this.alvoDe(slot, t, indice, f, null);
        if (!trilha || !alvo.naJogada) return;
        const lista = saida.get(chave(slot)) ?? [];
        lista.push({ t, p: { ...alvo.pos }, firme });
        saida.set(chave(slot), lista);
      };
      const parada = (f: number) => faixa.plano.bola.some((b) => b.tipo === 'PARADA' && f > b.de && f <= b.ate + 1 / dur);
      for (const a of faixa.plano.acoes) marcar(a.slot, a.acao === 'CHUTE' || a.acao === 'CABECEIO' ? (a.de + a.ate) / 2 : a.de, a.acao !== 'PASSE' || parada(a.de));
      // Quem marca (ou se oferece) também chega ao lugar dele antes de o lance se decidir.
      for (const a of faixa.plano.atores) {
        const q = a.quadros.filter(([f, p]) => p && f > 0.3 && f <= F_RESOLUCAO_CHUTE)[0];
        if (q && faixa.lance) marcar(a.slot, q[0] - 1e-4, false);
      }
      faixa.plano.bola.forEach((b, k) => {
        if (b.tipo === 'POSSE') marcar(b.ator, b.de + 1e-4, faixa.plano.bola[k - 1]?.tipo === 'PARADA');
        if (b.tipo !== 'VOO') return;
        if ('ator' in b.origem) marcar(b.origem.ator, b.de, false);
        if ('ator' in b.destino) marcar(b.destino.ator, b.ate, false);
      });
    });
    const passo = this.fisica.sprint * 0.9;
    for (const lista of saida.values()) {
      lista.sort((a, b) => a.t - b.t);
      // De trás para a frente: um toque longe demais do seguinte acontece mais perto dele.
      for (let k = lista.length - 2; k >= 0; k--) {
        const [a, b] = [lista[k]!, lista[k + 1]!];
        const d = entre(a.p, b.p);
        const cabe = passo * Math.max(0, b.t - a.t - 1);
        if (!a.firme && d > cabe) a.p = lerpP(b.p, a.p, cabe / d);
      }
    }
    return saida;
  }

  /** Sai antes para chegar na hora: se ficar onde está vai atrasar o próximo toque dele, corre para lá já. */
  private comPressa(slot: SlotRef, t: number, p: Ponto, alvo: { pos: Ponto; naJogada: boolean }): { pos: Ponto; naJogada: boolean; teto?: number } {
    const lista = this.compromissos.get(chave(slot));
    if (!lista) return alvo;
    const c = lista.find((x) => x.t > t);
    if (!c || this.trocadoEm(t) !== this.trocadoEm(c.t) || this.pausaEm(t)) return alvo;
    const d = entre(p, c.p);
    // Arrancar e frear também levam tempo.
    const falta = Math.max(this.fisica.dt, c.t - t - 5);
    if (d < 0.02 || d < this.fisica.sprint * 0.86 * falta) return alvo;
    // Só passa da disparada quando nem saindo antes dava.
    return { pos: c.p, naJogada: true, teto: limitar((d / falta) * 1.05, this.fisica.sprint, this.fisica.sprint * 1.15) };
  }

  /** Integra as corridas do jogo todo (uma vez, na criação): alvo = coreografia, passo = física. */
  private simularCorridas(so?: readonly SlotRef[]): Map<string, Float32Array> {
    const n = Math.ceil(this.duracaoDoJogo / this.fisica.dt) + 1;
    const slots: SlotRef[] = (['mandante', 'visitante'] as const).flatMap((lado) => this.escalacoes[lado].jogadores.map((_, indice) => ({ lado, indice }))).filter((s) => !so || so.some((x) => mesmoSlot(x, s)));
    const saida = new Map(slots.map((s) => [chave(s), new Float32Array(n * 2)]));
    const pos = slots.map((s) => ({ ...this.alvoDe(s, 0, this.faixaEm(0), 0, MEIO).pos }));
    const vel = slots.map(() => ({ x: 0, y: 0 }));
    let comEla = '';
    /** T5: onde cada autor de gol ficou para comemorar. */
    const palcos = new Map<Janela, Ponto>();
    for (let k = 0; k < n; k++) {
      const t = Math.min(k * this.fisica.dt, this.duracaoDoJogo);
      const indice = this.faixaEm(t);
      const f = indice >= 0 ? this.fracao(indice, t) : 0;
      const bola = this.bolaEm(t, indice, true).pos;
      const faixa = this.faixas[indice];
      const dono = this.novo ? this.donoEm(indice, f) : null;
      const agora = this.dribles.filter((d) => t > d.t - PLANTA.antes && t < d.t + PLANTA.depois);
      const festa = this.golEmFesta(t);
      if (!dono || chave(dono.slot) !== comEla) comEla = '';
      slots.forEach((s, i) => {
        const p = pos[i]!;
        const v = vel[i]!;
        if (k > 0) {
          this.virarSePreciso(k, t, p, v);
          const plantado = agora.find((d) => mesmoSlot(d.marcador, s));
          // Quem marcou para ali perto e comemora até a festa acabar.
          const comemora = festa && mesmoSlot(festa.lance.finalizador!, s);
          if (comemora && !palcos.has(festa)) palcos.set(festa, { x: limitar(p.x + v.x * 5, 0.08, 0.92), y: limitar(p.y + v.y * 5, 0.07, 0.93) });
          const alvo = comemora ? { pos: palcos.get(festa)!, naJogada: true, teto: undefined } : plantado ? { pos: plantado.plantado, naJogada: true, teto: undefined } : this.comPressa(s, t, p, this.alvoDe(s, t, indice, f, bola));
          let dy = alvo.pos.y - p.y;
          if (dono && mesmoSlot(dono.slot, s)) {
            if (!dono.busca || entre(p, dono.busca) <= PEGA_A_BOLA) comEla = chave(s);
            // Quem tem a bola não volta de costas para recomeçar: se já passou do lugar marcado, segue dali.
            if (comEla && dy * sentido(s.lado) < 0) dy = 0;
          }
          const dx = alvo.pos.x - p.x;
          const dist = Math.hypot(dx, dy);
          // T5: longe do lugar dele (depois de uma falta ou escanteio) ou sobrando em volta da bola, sai correndo; senão, trota.
          const volta = this.movimentoDaT5 ? Math.max(suave(limitar((dist - 0.07) / 0.1)), faixa?.lance && !faixa.lance.bolaParada && Math.hypot((p.x - bola.x) * REGUA.x, (p.y - bola.y) * REGUA.y) < ESPACO_DO_LANCE ? 0.8 : 0) : 0;
          const teto = alvo.teto ?? (alvo.naJogada ? this.fisica.sprint : lerp(this.fisica.trote, this.fisica.sprint * 0.9, volta));
          const rapidez = Math.min(teto, dist / this.fisica.chegada, this.fisica.freada * Math.sqrt(dist));
          const desejada = dist > 1e-6 ? { x: (dx / dist) * rapidez, y: (dy / dist) * rapidez } : { x: 0, y: 0 };
          let ax = desejada.x - v.x;
          let ay = desejada.y - v.y;
          const a = Math.hypot(ax, ay);
          const amax = this.fisica.aceleracao * this.fisica.dt;
          if (a > amax) {
            ax *= amax / a;
            ay *= amax / a;
          }
          v.x += ax;
          v.y += ay;
          p.x += v.x * this.fisica.dt;
          p.y += v.y * this.fisica.dt;
        }
        const arr = saida.get(chave(s))!;
        arr[k * 2] = p.x;
        arr[k * 2 + 1] = p.y;
      });
    }
    return saida;
  }

  /** Quem está com a bola no pé (menos o goleiro); `busca` = a bola parada que ele ainda vai pegar. */
  private donoEm(indice: number, f: number): { slot: SlotRef; busca?: Ponto } | null {
    const bola = this.faixas[indice]?.plano.bola;
    const k = bola?.findIndex((b) => f >= b.de && f < b.ate) ?? -1;
    const b = bola?.[k];
    if (b?.tipo !== 'POSSE' || this.escalacoes[b.ator.lado].jogadores[b.ator.indice]!.posicao === 'GOL') return null;
    const antes = bola![k - 1];
    return { slot: b.ator, ...(b.buscada && antes?.tipo === 'PARADA' ? { busca: antes.ponto } : {}) };
  }

  /** O balanço do corpo nos dribles, em cima das corridas já feitas. */
  private comFintas(): void {
    const { dt } = this.fisica;
    for (const d of this.dribles)
      for (const [slot, desvio] of [[d.dono, desvioDoDono], [d.marcador, desvioDoMarcador]] as const) {
        const c = this.corridas.get(chave(slot))!;
        for (let i = Math.max(0, Math.floor((d.t - 20) / dt)); i <= Math.min(c.length / 2 - 1, Math.ceil((d.t + 20) / dt)); i++) {
          const o = desvio(d, i * dt);
          c[i * 2]! += o.x;
          c[i * 2 + 1]! += o.y;
        }
      }
  }

  /** Onde a simulação mandou passar pelo marcador, escolhe um drible, com a hora e o lugar dele. */
  private acharDribles(seed: number): Drible[] {
    const saida: Drible[] = [];
    const { dt } = this.fisica;
    this.faixas.forEach((faixa) => {
      const { lance, plano } = faixa;
      if (!lance) return;
      const dur = faixa.fim - faixa.inicio;
      const em = (f: number) => faixa.inicio + f * dur;
      // Cada bote que não ganhou a bola, contra quem estava com ela.
      for (const bote of plano.acoes.filter((a) => a.acao === 'CARRINHO')) {
        const meio = (bote.de + bote.ate) / 2;
        const k = plano.bola.findIndex((b) => b.tipo === 'POSSE' && b.ator.lado !== bote.slot.lado && meio >= b.de && meio < b.ate);
        const posse = plano.bola[k];
        if (posse?.tipo !== 'POSSE') continue;
        const dono = posse.ator;
        const dele = (b?: TrechoBola) => b?.tipo === 'POSSE' && mesmoSlot(b.ator, dono);
        let [a, z] = [k, k];
        while (dele(plano.bola[a - 1])) a--;
        while (dele(plano.bola[z + 1])) z++;
        const seguinte = plano.bola[z + 1];
        // Perdeu a bola ou sofreu a falta: não houve drible.
        if (!seguinte || seguinte.tipo !== 'VOO' || !('ator' in seguinte.origem) || !mesmoSlot(seguinte.origem.ator, dono)) continue;
        if ('ator' in seguinte.destino && seguinte.destino.ator.lado !== dono.lado) continue;
        if (plano.acoes.some((x) => x.acao === 'MERGULHO' && mesmoSlot(x.slot, dono))) continue;
        const [de, ate] = [Math.max(em(plano.bola[a]!.de) + CABE.antes, em(meio) - 16), Math.min(em(plano.bola[z]!.ate) - CABE.depois, em(meio) + 16)];
        if (de > ate || saida.some((d) => Math.abs(d.t - em(meio)) < 26 && (mesmoSlot(d.dono, dono) || mesmoSlot(d.marcador, bote.slot)))) continue;
        let [t, perto] = [0, Infinity];
        for (let x = de; x <= ate; x += dt) {
          const [p, m] = [this.corridaEm(dono, x), this.corridaEm(bote.slot, x)];
          const d = Math.hypot((p.x - m.x) * REGUA.x, (p.y - m.y) * REGUA.y);
          if (d < perto) [t, perto] = [x, d];
        }
        if (perto > 7 || this.pausaEm(t)) continue;
        const [p, p0, p1, m] = [this.corridaEm(dono, t), this.corridaEm(dono, t - 8), this.corridaEm(dono, t + 8), this.corridaEm(bote.slot, t)];
        let [hx, hy] = [(p1.x - p0.x) * REGUA.x, (p1.y - p0.y) * REGUA.y];
        const anda = Math.hypot(hx, hy);
        // Parado não se dribla ninguém.
        if (anda < 1.6) continue;
        [hx, hy] = [hx / anda, hy / anda];
        const cruza = (m.x - p.x) * REGUA.x * -hy + (m.y - p.y) * REGUA.y * hx;
        // Sai para o lado oposto ao do marcador; na beira do campo, para dentro.
        let sinal = cruza > 0 ? -1 : 1;
        if (Math.abs(p.x - 0.5) > 0.4) sinal = -hy * (0.5 - p.x) >= 0 ? 1 : -1;
        const lado = { x: -hy * sinal, y: hx * sinal };
        const sobra = [t - em(plano.bola[a]!.de), em(plano.bola[z]!.ate) - t] as const;
        // Caneta, chapéu e vaca: o marcador fica bem no caminho da bola; na finta, ao lado de quem dribla.
        const comDesvio = (e: Encontro, x: number): Ponto => {
          const [c, v] = [this.corridaEm(dono, x), desvioDoDono(e, x)];
          return { x: c.x + v.x, y: c.y + v.y };
        };
        const noCaminho = (e: Encontro): Ponto => {
          const [d0, d1] = viagem(e);
          const meio = lerpP(comDesvio(e, d0), comDesvio(e, d1), (t - d0) / (d1 - d0));
          return { x: meio.x, y: meio.y + sentido(dono.lado) * 0.014 };
        };
        // Só vale se quem dribla não encosta no marcador nem corre mais do que gente corre.
        const cabe = (tipo: TipoDeDrible): boolean => {
          if (!temTempo(tipo, sobra, anda / 16)) return false;
          const e: Encontro = { tipo, t, dono, marcador: bote.slot, lado };
          const m = noCaminho(e);
          for (let x = t - 16; x <= t + 17; x++) {
            const [a, b] = [comDesvio(e, x), comDesvio(e, x + 1)];
            if (Math.hypot(b.x - a.x, b.y - a.y) > this.fisica.sprint * 1.36) return false;
            if (x >= t - 8 && x <= t + 5 && Math.hypot((a.x - m.x) * REGUA.x, (a.y - m.y) * REGUA.y) < 0.95) return false;
          }
          return true;
        };
        const encontro: Encontro = { tipo: escolherDrible(saida.length, seed, cabe, saida.at(-1)?.tipo), t, dono, marcador: bote.slot, lado };
        const plantado = soltaABola(encontro.tipo)
          ? noCaminho(encontro)
          : { x: limitar(p.x - (lado.x * FICA) / REGUA.x, 0.02, 0.98), y: p.y - (lado.y * FICA) / REGUA.y };
        saida.push({ ...encontro, finge: -sinal, plantado });
        // O bote no chão dá lugar ao drible.
        plano.acoes.splice(plano.acoes.indexOf(bote), 1);
      }
    });
    return saida.sort((a, b) => a.t - b.t);
  }

  /** Passe ou chutão rápido demais para os olhos: usa o começo do trecho seguinte (quem recebe já espera por ele). */
  private acharVoosLongos(): VooLongo[] {
    const saida: VooLongo[] = [];
    this.faixas.forEach((faixa, i) => {
      const em = (fx: Faixa, f: number) => fx.inicio + f * (fx.fim - fx.inicio);
      faixa.plano.bola.forEach((b, k) => {
        const solta = faixa.plano.bola[k - 1];
        if (b.tipo === 'POSSE' && b.buscada && solta?.tipo === 'PARADA') {
          // Quem ia buscar a bola não chega a tempo: ela rola antes ao encontro dele, na velocidade de um passe.
          const [de, ate] = [em(faixa, b.de), em(faixa, b.ate)];
          for (let t = de; t <= ate; t += 0.5) if (entre(this.corridaEm(b.ator, t), solta.ponto) <= PEGA_A_BOLA) return;
          const p = this.corridaEm(b.ator, ate);
          const leva = Math.hypot((p.x - solta.ponto.x) * REGUA.x, (p.y - solta.ponto.y) * REGUA.y) / (BOLA_MAXIMA * 0.6);
          const inicio = Math.max(em(faixa, solta.de), Math.min(de, ate - leva));
          saida.push({ inicio, marcado: ate, fim: ate, trecho: { de: solta.ate, ate: b.ate, tipo: 'VOO', origem: { ponto: solta.ponto }, destino: { ator: b.ator }, altura: 0 }, de: solta.ponto, para: { ator: b.ator } });
          return;
        }
        if (b.tipo !== 'VOO' || b.chute) return;
        const [inicio, marcado] = [em(faixa, b.de), em(faixa, b.ate)];
        const outra = this.faixas[i + 1];
        const [fx, s] = faixa.plano.bola[k + 1] ? [faixa, faixa.plano.bola[k + 1]!] : outra && outra.inicio - faixa.fim < 0.01 && !outra.pausa ? [outra, outra.plano.bola[0]!] : [faixa, undefined];
        if (!s) return;
        const espera = s.tipo === 'PARADA' ? 'ponto' in b.destino && entre(s.ponto, b.destino.ponto) < 0.01 : s.tipo === 'POSSE' && 'ator' in b.destino && mesmoSlot(s.ator, b.destino.ator);
        if (!espera) return;
        const limite = em(fx, s.de) + (em(fx, s.ate) - em(fx, s.de)) * (s.tipo === 'PARADA' ? 0.95 : 0.6);
        const de = 'ponto' in b.origem ? b.origem.ponto : this.corridaEm(b.origem.ator, inicio);
        const chega = 'ponto' in b.destino ? b.destino.ponto : this.corridaEm(b.destino.ator, marcado);
        const fim = Math.min(limite, inicio + Math.hypot((chega.x - de.x) * REGUA.x, (chega.y - de.y) * REGUA.y) / BOLA_MAXIMA);
        if (fim > marcado + 0.25) saida.push({ inicio, marcado, fim, trecho: b, de, para: b.destino });
      });
    });
    return saida;
  }

  /** Posição depois da física (interpolada entre os passos). */
  private corridaEm(slot: SlotRef, t: number): Ponto {
    const arr = this.corridas.get(chave(slot))!;
    const { k, r } = this.passoEm(t, arr.length / 2);
    return { x: lerp(arr[k * 2]!, arr[k * 2 + 2]!, r), y: lerp(arr[k * 2 + 1]!, arr[k * 2 + 3]!, r) };
  }

  /** Fim da Partida: 90 minutos, ou o fim da disputa de pênaltis. */
  /** T5 (ADR-0214): os passos da construção que tocam em [t - folga, t + folga], com começo e fim. */
  passosPerto(t: number, folga: number): ReturnType<typeof passosNoTempo> {
    if (!this.visualT5) return [];
    return this.janelas.filter((j) => j.inicio < t + folga && j.fim > t - folga).flatMap((j) => passosNoTempo(j.lance, j, DURACAO_JOGADA)).filter((p) => p.inicio < t + folga && p.fim > t - folga);
  }

  /** T5 (ADR-0214): o passo da construção do lance `i` na tela em `t` (null fora da construção). */
  passoDaConstrucao(i: number, t: number): PassoT5 | null {
    const j = this.janelas[i];
    return j && this.visualT5 ? passoNoInstante(j.lance, j, t, DURACAO_JOGADA) : null;
  }

  get duracao(): number {
    return this.disputa?.fim ?? this.duracaoDoJogo;
  }

  /** Instante (s de jogo) em que a cobrança k se resolve. */
  instanteDaCobranca(k: number): number {
    return this.disputa ? instanteDaCobranca(this.disputa, k) : this.duracaoDoJogo;
  }

  /** Instante (segundos de jogo) em que cada lance se resolve; útil para pular direto ao lance. */
  instanteDoLance(indice: number): number {
    return this.janelas[indice]?.resolucao ?? 0;
  }

  placarEm(t: number): Record<Lado, number> {
    const placar: Record<Lado, number> = { mandante: 0, visitante: 0 };
    for (const j of this.janelas) {
      if (j.lance.tipo === 'GOL' && t >= j.resolucao) placar[j.lance.ataque]++;
    }
    return placar;
  }

  estado(tBruto: number): EstadoQuadro {
    if (this.disputa && tBruto > this.duracaoDoJogo) return this.estadoDaDisputa(Math.min(tBruto, this.disputa.fim));
    const t = limitar(tBruto, 0, this.duracaoDoJogo);
    const k = this.faixaEm(t);
    const indice = k >= 0 ? this.faixas[k]!.indiceLance : -1;
    const { pos: bola, altura, cabeca } = this.bolaEm(t, k);
    const agora = this.posicoesEm(t);
    const antes = this.posicoesEm(this.poucoAntes(t));
    const plano = k >= 0 ? this.faixas[k]!.plano : null;
    const festa = this.festaEm(t);
    const f = k >= 0 ? this.fracao(k, t) : 0;

    const jogadores: JogadorNoQuadro[] = agora
      .map((j, k) => {
        const a = antes[k]!.pos;
        const vel = { x: (j.pos.x - a.x) / DT_VEL, y: (j.pos.y - a.y) / DT_VEL };
        const especial = plano?.acoes.find((x) => x.slot.lado === j.slot.lado && x.slot.indice === j.slot.indice && f >= x.de && f < x.ate);
        const correndo = Math.hypot(vel.x, vel.y) > 0.0016;
        const progressoAcao = especial && this.visualT5 ? limitar((f - especial.de) / Math.max(1e-6, especial.ate - especial.de)) : undefined;
        return { ...j, vel, olhar: bola, acao: festa && mesmoSlot(festa.slot, j.slot) ? 'COMEMORANDO' : especial?.acao ?? (correndo ? 'CORRENDO' : 'PARADO'), ...(progressoAcao !== undefined ? { progressoAcao } : {}) };
      })
      // T2: o expulso não volta mais ao campo.
      .filter((j) => t < (this.saidas.get(chave(j.slot)) ?? Infinity));
    // Substituição (ADR-0061): o reserva entra correndo da lateral até o lugar; quem saiu
    // caminha do lugar até a lateral e some.
    for (const troca of this.trocas) {
      if (t < troca.t) continue;
      const j = jogadores.find((x) => x.slot.lado === troca.lado && x.slot.indice === troca.lugar && !x.saindo);
      if (!j) continue;
      j.ocupante = troca.ocupante;
      const f = (t - troca.t) / DURACAO_TROCA;
      if (f >= 1) continue;
      const noLugar = this.corridaEm(j.slot, troca.t);
      // Pela lateral da torcida do próprio Time (mandante à esquerda, visitante à direita).
      const lateral = this.naTela({ x: troca.lado === 'mandante' ? 0.02 : 0.98, y: 0.5 }, t);
      const entra = limitar(f / 0.75);
      j.pos = lerpP(lateral, j.pos, suave(entra));
      j.acao = entra < 1 ? 'CORRENDO' : j.acao;
      j.vel = entra < 1 ? { x: (j.pos.x - lateral.x) * 0.01, y: (j.pos.y - lateral.y) * 0.01 } : j.vel;
      const sai = limitar(f / 0.85);
      if (sai < 1) {
        const pos = lerpP(noLugar, lateral, suave(sai));
        jogadores.push({ slot: j.slot, posicao: j.posicao, pos, vel: { x: (lateral.x - noLugar.x) * 0.004, y: (lateral.y - noLugar.y) * 0.004 }, olhar: lateral, acao: 'CORRENDO', ocupante: troca.saiu, saindo: true });
      }
    }

    const destaque = this.destaqueEm(t);
    const relogio = this.relogioEm(t, indice);
    const juiz = this.juizNoQuadro(t, bola, destaque, jogadores);
    const pausa = this.pausaEm(t);
    const chute = this.chuteEm(t);
    // T6: com os lados trocados, tudo o que está em campo sai girado meia volta.
    const trocado = this.trocadoEm(t);
    const girar = (p: Ponto): Ponto => (trocado ? { x: 1 - p.x, y: 1 - p.y } : p);
    const virar = (v: Ponto): Ponto => (trocado ? { x: -v.x, y: -v.y } : v);
    return {
      t,
      ...relogio,
      placar: this.placarEm(t),
      bola: girar(bola),
      bolaAltura: altura,
      ...(cabeca > 0 ? { bolaNaCabeca: cabeca } : {}),
      ...(this.visualT5 ? { bolaVel: virar(this.velDaBola(t, bola)) } : {}),
      jogadores: trocado ? jogadores.map((j) => ({ ...j, pos: girar(j.pos), vel: virar(j.vel), olhar: girar(j.olhar) })) : jogadores,
      destaque,
      lanceAtual: indice,
      ...(() => {
        const jogada = indice >= 0 ? (this.resultado.lances[indice] as Lance & { jogada?: { tipo: JogadaT5; lado: Lado } }).jogada : undefined;
        return jogada ? { jogada } : {};
      })(),
      ...(chute ? { chute } : {}),
      ...(festa ? { festa } : {}),
      estilo: indice >= 0 ? this.planos[indice]!.estilo : null,
      encerrada: t >= this.duracaoDoJogo && !this.disputa,
      penaltis: null,
      t2: this.t2,
      ...(this.visualT5 ? { t5: true as const } : {}),
      juiz: juiz && trocado ? { ...juiz, pos: girar(juiz.pos), vel: virar(juiz.vel), olhar: girar(juiz.olhar) } : juiz,
      ...(pausa ? { pausa: { tipo: pausa.tipo, progresso: (t - pausa.inicio) / (pausa.fim - pausa.inicio) } } : {}),
      ...(trocado ? { trocado: true as const } : {}),
      ...(this.cartoes?.length ? { cartoes: this.cartoes.filter((c) => c.t <= t) } : {}),
      ...(() => {
        const troca = this.trocaEm(t);
        return troca ? { trocas: { lista: this.trocas.filter((x) => x.t === troca.t), progresso: (t - troca.t) / DURACAO_TROCA } } : {};
      })(),
    };
  }

  /**
   * O relógio: nas Partidas da T3 os 90 minutos vão até o começo dos Acréscimos, e dali em
   * diante ele mostra 90+n, com a placa levantada por um tempo.
   */
  private relogioEm(t: number, indice: number): Pick<EstadoQuadro, 'minuto' | 'acrescimo' | 'placaDosAcrescimos' | 'pressao' | 'placaDoJuiz'> {
    const juiz = this.resultado.juiz;
    const pressao = {
      ...(indice >= 0 && this.resultado.lances[indice]?.pressao ? { pressao: [this.resultado.lances[indice]!.ataque] } : {}),
      ...(juiz && t < DURACAO_PLACA_DO_JUIZ ? { placaDoJuiz: { perfil: juiz, progresso: t / DURACAO_PLACA_DO_JUIZ } } : {}),
    };
    const ini = this.inicioDosAcrescimos;
    const tempo = this.tempoEm(t);
    const fim = ini === null ? 0 : this.fimDoTempoEm(ini);
    if (this.pausaEm(t)) return { minuto: tempo.minutoAte, ...pressao };
    // Fora do tempo que tem Acréscimos (na T6, só o 2º tem), o relógio anda por igual.
    if (ini === null || tempo.fim !== fim) return { minuto: Math.min(tempo.minutoAte, Math.floor(this.minutoEm(t)) + 1), ...pressao };
    if (t < ini) return { minuto: Math.min(90, tempo.minutoDe + Math.floor(((t - tempo.inicio) / (ini - tempo.inicio)) * (tempo.minutoAte - tempo.minutoDe)) + 1), ...pressao };
    const total = this.resultado.acrescimos ?? 1;
    const acrescimo = Math.min(total, 1 + Math.floor(((t - ini) / Math.max(1, fim - ini)) * total));
    const placa = (t - ini) / Math.max(1, this.fimDaPlacaDosAcrescimos - ini);
    return { minuto: 90, acrescimo, ...(placa < 1 ? { placaDosAcrescimos: { minutos: total, progresso: placa } } : {}), ...pressao };
  }

  private estadoDaDisputa(t: number): EstadoQuadro {
    const d = this.disputa!;
    const seed = this.resultado.seed;
    const agora = quadroDaDisputa(d, t, seed, this.escalacoes);
    const antes = quadroDaDisputa(d, Math.max(this.duracaoDoJogo, t - DT_VEL), seed, this.escalacoes);
    const pen = estadoDaDisputa(d, t, seed);
    const jogadores: JogadorNoQuadro[] = agora.posicoes.map((j, k) => {
      const a = antes.posicoes[k]!.pos;
      const vel = { x: (j.pos.x - a.x) / DT_VEL, y: (j.pos.y - a.y) / DT_VEL };
      const posicao = this.escalacoes[j.slot.lado].jogadores[j.slot.indice]!.posicao;
      const correndo = Math.hypot(vel.x, vel.y) > 0.0016;
      // Quem entrou no lugar (Substituição) é quem está na disputa, com o nome e o boneco dele.
      const ocupante = this.ocupanteEm(j.slot, this.duracaoDoJogo);
      return { slot: j.slot, posicao, pos: j.pos, vel, olhar: j.olhar, acao: j.acao === 'PARADO' && correndo ? 'CORRENDO' : j.acao, ...(ocupante !== j.slot.indice ? { ocupante } : {}) };
    });
    // Letreiro de cada cobrança, logo depois da batida.
    let destaque: Destaque | null = null;
    if (pen.fase === 'COBRANCA' && pen.progresso >= F_RESOLUCAO_PENALTI) {
      const c = d.cobrancas[pen.atual]!;
      const res = resultadoDaCobranca(d, pen.atual, seed);
      const protagonista = res === 'DEFESA' ? c.goleiro : c.cobrador;
      const ocupante = this.ocupanteEm(protagonista, this.duracaoDoJogo);
      destaque = {
        tipo: res,
        lado: protagonista.lado,
        protagonista,
        ...(ocupante !== protagonista.indice ? { ocupante } : {}),
        progresso: (pen.progresso - F_RESOLUCAO_PENALTI) / (1 - F_RESOLUCAO_PENALTI),
        penalti: true,
      };
    }
    return {
      t,
      minuto: this.tempos.at(-1)!.minutoAte,
      placar: this.placarEm(this.duracaoDoJogo),
      bola: agora.bola,
      bolaAltura: agora.bolaAltura,
      jogadores,
      destaque,
      lanceAtual: -1,
      estilo: null,
      encerrada: t >= d.fim,
      penaltis: pen,
      t2: this.t2,
      ...(this.visualT5 ? { t5: true as const } : {}),
      // Na disputa de pênaltis, o juiz fica parado ao lado da área, olhando a cobrança.
      juiz: this.t2 ? { pos: JUIZ_NOS_PENALTIS, vel: { x: 0, y: 0 }, seed, olhar: agora.bola, acao: 'PARADO' } : null,
      ...(this.cartoes?.length ? { cartoes: this.cartoes } : {}),
    };
  }

  /** Visual da T5: deslocamento da bola por s de jogo, medido num passo curto para trás. */
  private velDaBola(t: number, bola: Ponto): Ponto {
    const dt = 0.25;
    const a = this.bolaEm(Math.max(0, t - dt), this.faixaEm(Math.max(0, t - dt))).pos;
    return { x: (bola.x - a.x) / dt, y: (bola.y - a.y) / dt };
  }

  /**
   * Visão 3D: as ações especiais (chute, passe, defesa...) que tocam `t` ± `folga` (s de jogo). O 3D
   * precisa saber antes, para o boneco armar o gesto e encostar na bola na hora certa. `sai` é o
   * instante em que a bola sai daquele Jogador, quando a ação é um toque nela.
   */
  acoesPerto(t: number, folga: number): AcaoNoTempo[] {
    const saida: AcaoNoTempo[] = [];
    for (const f of this.faixas) {
      if (f.fim < t - folga || f.inicio > t + folga) continue;
      const dura = f.fim - f.inicio;
      const em = (x: number) => f.inicio + x * dura;
      for (const a of f.plano.acoes) {
        const [inicio, fim] = [em(a.de), em(a.ate)];
        if (fim < t - folga || inicio > t + folga) continue;
        const trecho = f.plano.bola.find(
          (b) => b.tipo === 'VOO' && b.de >= a.de - 1e-6 && b.de <= a.ate && ('ator' in b.origem ? mesmoSlot(b.origem.ator, a.slot) : a.acao === 'CHUTE' && b.chute === true),
        );
        saida.push({ slot: a.slot, acao: a.acao, inicio, fim, ...(trecho ? { sai: em(trecho.de) } : {}) });
      }
    }
    return saida;
  }

  /** Faixa (jogada ou toque de bola) em andamento em t, ou -1 (antes do 1º lance ou depois do último, nas partidas antigas). */
  private faixaEm(t: number): number {
    const k = this.faixas.findIndex((j) => t >= j.inicio && t < j.fim);
    // Ritmo novo: no apito (t = 90 min) vale a última faixa, sem a bola pular para o meio.
    if (k < 0 && this.novo && this.faixas.length && t >= this.faixas[this.faixas.length - 1]!.fim) return this.faixas.length - 1;
    return k;
  }

  private fracao(faixa: number, t: number): number {
    const j = this.faixas[faixa]!;
    return (t - j.inicio) / (j.fim - j.inicio);
  }

  /** Quem fica com a bola no toque de bola: quem ataca no lance seguinte; no fim, quem defendeu o último. */
  private posseNoToque(iv: Intervalo, lances: readonly Lance[]): Lado {
    const proximo = iv.fechaTempo ? undefined : lances[iv.antes];
    if (proximo) return proximo.ataque;
    const ultimo = lances[iv.antes - 1];
    return ultimo ? outroLado(ultimo.ataque) : 'mandante';
  }

  /**
   * Toque de bola (ADR-0045): o Time com a bola troca passes até o lance seguinte (ou até o apito).
   * Depois de gol, e no Apito Inicial, vem antes a saída de bola: o goleiro tira a bola da rede e
   * devolve para o meio, e um Jogador do Time que sofreu corre até ela e toca; a bola só anda
   * depois desse toque. Termina com a bola no criador do lance seguinte.
   */
  /**
   * T5: onde um Jogador deve estar em `t` sem simular a corrida (que só sai depois dos planos): o
   * último ponto marcado para ele no lance `anterior`, voltando em trote para a formação desde então.
   * `lance`/`f`: no meio de um lance, a posição normal dele é a desse lance.
   */
  private estimativaDe(s: SlotRef, t: number, anterior: number, lance?: Lance, f = 1): Ponto {
    const prev = anterior >= 0 ? this.janelas[anterior] : undefined;
    const normal = lance ? this.posicaoNormal(s, t, lance, f, null) : prev ? this.posicaoNormal(s, t, prev.lance, 1, null) : this.bases[s.lado][s.indice]!;
    const plano = prev ? this.planos[anterior] : undefined;
    const q = plano?.atores.find((a) => a.slot.lado === s.lado && a.slot.indice === s.indice)?.quadros.filter(([, p]) => p) ?? [];
    const ultimo = q.at(-1);
    if (!prev || !ultimo) return normal;
    const tq = prev.inicio + ultimo[0] * (prev.fim - prev.inicio);
    const d = Math.hypot(normal.x - ultimo[1]!.x, normal.y - ultimo[1]!.y);
    return d < 1e-6 ? normal : lerpP(ultimo[1]!, normal, Math.min(1, (this.fisica.trote * Math.max(0, t - tq)) / d));
  }

  private planoDoToque(iv: Intervalo, lances: readonly Lance[], seed: number): Plano {
    const dur = iv.fim - iv.inicio;
    const rng = criarRng(((seed >>> 0) ^ Math.imul(iv.antes + 1, 0x9e3779b1) ^ (iv.fechaTempo && lances[iv.antes] ? 0x51ed270b : 0)) >>> 0);
    const anterior = iv.abreTempo ? undefined : lances[iv.antes - 1];
    const proximo = iv.fechaTempo ? undefined : lances[iv.antes];
    const posse = this.posseNoToque(iv, lances);
    const alvoFinal = proximo ? (this.visualT5 ? primeiroComBola(proximo) : proximo.criador) : null;
    const emCampo = (s: SlotRef) => (this.saidas.get(chave(s)) ?? Infinity) > iv.inicio;
    const doTime = (lado: Lado, ...posicoes: Posicao[]): SlotRef[] =>
      this.escalacoes[lado].jogadores.flatMap((j, indice) => (posicoes.includes(familiaDaPosicao(j.posicao)) && emCampo({ lado, indice }) ? [{ lado, indice }] : []));
    const base = (s: SlotRef) => this.bases[s.lado][s.indice]!;
    const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);
    const tempoDoPasse = (a: Ponto, b: Ponto) => limitar(distancia(a, b) / VEL_PASSE, PASSE_MIN, PASSE_MAX);
    const F = (seg: number) => limitar(seg / dur);
    const bola: TrechoBola[] = [];
    const atores: Plano['atores'] = [];
    const acoes: Plano['acoes'] = [];
    const mesmo = (a: SlotRef, b: SlotRef) => a.lado === b.lado && a.indice === b.indice;
    const passe = (de: number, ate: number, a: SlotRef, b: SlotRef) => {
      bola.push({ de: F(de), ate: F(ate), tipo: 'VOO', origem: { ator: a }, destino: { ator: b }, altura: distancia(base(a), base(b)) > 0.3 ? 0.25 : 0 });
      acoes.push({ slot: a, de: F(de - 0.4), ate: F(de + 0.6), acao: 'PASSE' });
    };
    const posseDe = (de: number, ate: number, s: SlotRef) => {
      if (ate > de) bola.push({ de: F(de), ate: F(ate), tipo: 'POSSE', ator: s });
    };
    const fechar = (): Plano => {
      if (!bola.length) bola.push({ de: 0, ate: 1, tipo: 'PARADA', ponto: MEIO });
      return { estilo: 'TABELA', atores, bola, acoes };
    };
    if (this.visualT5 && dur < TOQUE_CURTO && !iv.abreTempo && !iv.fechaTempo && anterior && anterior.tipo !== 'GOL') {
      bola.push({ de: 0, ate: 1, tipo: 'PARADA', ponto: fimDaBola(this.planos[iv.antes - 1]!) ?? MEIO });
      return fechar();
    }
    let tau = 0;
    let X: SlotRef;

    if (!anterior || anterior.tipo === 'GOL') {
      // Saída de bola: quem sofreu o gol (no Apito Inicial, quem ataca primeiro).
      const time: Lado = anterior ? outroLado(anterior.ataque) : posse;
      let livre = 2; // instante (s) a partir do qual a saída pode ser cobrada
      if (anterior) {
        const janela = this.janelas[iv.antes - 1]!;
        const rede = fimDaBola(this.planos[iv.antes - 1]!) ?? { x: 0.5, y: golAlvo(anterior.ataque) };
        const fimDaFesta = Math.max(4, janela.resolucao + (this.visualT5 ? FESTA_DO_GOL.saida : DURACAO_DESTAQUE.GOL * 0.8) - iv.inicio);
        // O goleiro que sofreu tira a bola da rede e manda para o meio.
        const G = anterior.defensor;
        const pegada: Ponto = { x: rede.x, y: rede.y + (rede.y < 0.5 ? 0.025 : -0.025) };
        const pega = Math.min(Math.max(3, fimDaFesta * 0.5), dur * 0.3);
        const voo = limitar(distancia(pegada, MEIO) / (VEL_PASSE * 1.6), 4, 10);
        atores.push({ slot: G, quadros: [[0, null], [F(Math.max(0, pega - 6)), null], [F(pega), pegada], [F(pega + 3), pegada], [F(pega + 12), null]] });
        bola.push({ de: 0, ate: F(pega + 1), tipo: 'PARADA', ponto: rede });
        posseDe(pega + 1, pega + 3, G);
        bola.push({ de: F(pega + 3), ate: F(pega + 3 + voo), tipo: 'VOO', origem: { ator: G }, destino: { ponto: MEIO }, altura: 0.55 });
        acoes.push({ slot: G, de: F(pega + 2.6), ate: F(pega + 3.6), acao: 'PASSE' });
        tau = pega + 3 + voo;
        livre = Math.max(tau + 2, fimDaFesta);
      }
      const atacantes = doTime(time, 'ATA');
      const candidatosK = atacantes.length ? atacantes : doTime(time, 'MEI', 'ZAG');
      const K = candidatosK.reduce((a, b) => (distancia(base(b), MEIO) < distancia(base(a), MEIO) ? b : a));
      const meias = doTime(time, 'MEI').filter((m) => !mesmo(m, K));
      const R = meias.length ? meias[Math.floor(rng.next() * meias.length)]! : (doTime(time, 'ZAG')[0] ?? K);
      const pR = tempoDoPasse(MEIO, base(R));
      // Só toca depois de chegar à bola (na velocidade da física), com folga.
      const chegada = distancia(base(K), MEIO) / (this.fisica.sprint * 0.85) + 4;
      const tk = Math.max(tau + 1, Math.min(Math.max(livre, chegada), dur - pR - 2));
      const lugar: Ponto = { x: 0.5, y: 0.5 - sentido(time) * 0.016 };
      atores.push({ slot: K, quadros: [[0, null], [F(Math.max(0, tk - chegada - 1)), null], [F(tk - 0.5), lugar], [F(tk + 0.5), lugar], [F(tk + 8), null]] });
      bola.push({ de: F(tau), ate: F(tk), tipo: 'PARADA', ponto: MEIO });
      bola.push({ de: F(tk), ate: F(tk + pR), tipo: 'VOO', origem: { ponto: MEIO }, destino: { ator: R }, altura: 0 });
      acoes.push({ slot: K, de: F(tk - 0.4), ate: F(tk + 0.6), acao: 'PASSE' });
      tau = tk + pR;
      X = R;
      if (time !== posse) {
        // Quem marcou rouba a bola logo depois da saída.
        // T5: quem marcou acabou de comemorar lá na frente e não chega a tempo; rouba outro.
        const autor = this.visualT5 ? anterior?.finalizador : undefined;
        const daVez = alvoFinal && !(autor && mesmo(alvoFinal, autor)) ? alvoFinal : null;
        const S = daVez ?? doTime(posse, 'MEI').find((s) => !autor || !mesmo(s, autor)) ?? doTime(posse, 'ZAG', 'ATA')[0]!;
        const perto = lerpP(base(R), base(S), 0.3);
        // O ladrão sai correndo quando a saída é cobrada e só rouba quando chega.
        const corrida = distancia(base(S), perto) / (this.fisica.sprint * 0.85) + 3;
        const rouba = Math.min(Math.max(tau + 3, tk + corrida), dur - 6);
        posseDe(tau, rouba, R);
        atores.push({ slot: S, quadros: [[0, null], [F(tk), null], [F(rouba), perto], [F(rouba + 2.5), perto], [F(rouba + 12), null]] });
        bola.push({ de: F(rouba), ate: F(rouba + 2.5), tipo: 'VOO', origem: { ator: R }, destino: { ator: S }, altura: 0 });
        acoes.push({ slot: S, de: F(rouba - 0.5), ate: F(rouba + 1.5), acao: 'CARRINHO' });
        tau = rouba + 2.5;
        X = S;
      }
    } else {
      // A bola chega de onde o lance anterior a deixou (o goleiro repõe, o zagueiro afasta...).
      const entrada = fimDaBola(this.planos[iv.antes - 1]!) ?? MEIO;
      const perto = doTime(posse, 'ZAG', 'MEI');
      // T5: quem busca a bola solta é o mais perto dela (de qualquer linha), com tempo de chegar correndo.
      // Onde cada um está quando o lance anterior acaba (o bloco pode ter subido ou recuado).
      const agora = (s: SlotRef) => (this.visualT5 ? this.estimativaDe(s, iv.inicio, iv.antes - 1) : base(s));
      const maisPerto = (l: SlotRef[]) => l.reduce((a, b) => (distancia(agora(b), entrada) < distancia(agora(a), entrada) ? b : a));
      const todos = doTime(posse, 'ZAG', 'MEI', 'ATA');
      X = this.visualT5 && todos.length ? maisPerto(todos) : (alvoFinal ?? (perto.length ? maisPerto(perto) : doTime(posse, 'GOL', 'ATA')[0]!));
      // Tempo de sobra: quem recebe pode estar longe da posição dele (acabou de atacar).
      const v = this.visualT5
        ? Math.min(dur * 0.6, Math.max(Math.min(3, dur * 0.5), (distancia(agora(X), entrada) + 0.08) / (this.fisica.sprint * 0.8) + 2))
        : Math.max(Math.min(3, dur * 0.5), Math.min(12, dur * 0.3));
      bola.push({ de: 0, ate: F(v), tipo: 'VOO', origem: { ponto: entrada }, destino: { ator: X }, altura: 0 });
      tau = v;
    }

    // Troca de passes. Os meias e zagueiros tocam mais; o goleiro e os atacantes, às vezes.
    const peso: Record<Posicao, number> = { ZAG: 3, LAT: 3, VOL: 3, MEI: 3, PON: 1, ATA: 1, GOL: 0.5 };
    const candidatos = doTime(posse, 'ZAG', 'MEI', 'ATA', 'GOL');
    const posicaoDe = (s: SlotRef) => this.escalacoes[s.lado].jogadores[s.indice]!.posicao;
    const passeFinal = (de: SlotRef) => (alvoFinal && !mesmo(de, alvoFinal) ? tempoDoPasse(base(de), base(alvoFinal)) : 0);
    for (let guarda = 0; guarda < 300; guarda++) {
      const segura = 2 + rng.next() * 4;
      const restante = dur - tau;
      const opcoes = candidatos.filter((c) => !mesmo(c, X));
      let Y: SlotRef | null = null;
      if (opcoes.length) {
        const pesos = opcoes.map((c) => peso[familiaDaPosicao(posicaoDe(c))] / (0.06 + distancia(base(X), base(c))));
        let sorte = rng.next() * pesos.reduce((a, b) => a + b, 0);
        Y = opcoes[opcoes.length - 1]!;
        for (let k = 0; k < opcoes.length; k++) {
          sorte -= pesos[k]!;
          if (sorte <= 0) {
            Y = opcoes[k]!;
            break;
          }
        }
      }
      const pY = Y ? tempoDoPasse(base(X), base(Y)) : 0;
      if (!Y || restante < segura + pY + 2 + passeFinal(Y)) {
        const pf = passeFinal(X);
        if (pf > 0 && restante > pf + 0.5) {
          posseDe(tau, dur - pf, X);
          passe(dur - pf, dur, X, alvoFinal!);
        } else if (pf > 0) passe(tau, dur, X, alvoFinal!);
        else posseDe(tau, dur, X);
        break;
      }
      posseDe(tau, tau + segura, X);
      passe(tau + segura, tau + segura + pY, X, Y);
      tau += segura + pY;
      X = Y;
    }
    return fechar();
  }

  /** Quem só acompanha não fica em cima da bola: abre espaço para quem está no lance. */
  private abrindoEspaco(slot: SlotRef, pos: Ponto, lance: Lance, bola: Ponto): Ponto {
    if (lance.bolaParada || this.escalacoes[slot.lado].jogadores[slot.indice]!.posicao === 'GOL') return pos;
    const d = Math.hypot((pos.x - bola.x) * REGUA.x, (pos.y - bola.y) * REGUA.y);
    if (d >= ESPACO_DO_LANCE) return pos;
    // Para o lado do lugar dele na formação.
    const base = this.bases[slot.lado][slot.indice]!;
    const p = aPassos(bola, base, ESPACO_DO_LANCE);
    return { x: limitar(p.x, 0.05, 0.95), y: limitar(p.y, 0.05, 0.95) };
  }

  /**
   * Quem não está na jogada também joga (T5): na tabela, no drible, no chute de longe e no lançamento,
   * um adversário pressiona o portador, outro cobre a uns passos e o resto guarda o lugar; três companheiros se
   * oferecem para receber, um de cada lado e um na frente (ou, na bola longa, atacam a área). Quem tem trilha na coreografia não entra.
   */
  private comMovimentoSemBola(slot: SlotRef, pos: Ponto, faixa: Faixa, lance: Lance, f: number, bola: Ponto): Ponto & { noLance?: true } {
    const estilo = faixa.plano.estilo;
    if (estilo !== 'TABELA' && estilo !== 'INDIVIDUAL' && estilo !== 'CHUTE_DE_LONGE' && estilo !== 'LANCAMENTO') return pos;
    if (faixa.trilhas.has(chave(slot))) return pos;
    const jogadores = this.escalacoes[slot.lado].jogadores;
    if (jogadores[slot.indice]!.posicao === 'GOL') return pos;
    const a = trapezio(f, 0.04, 0.22, 0.85, 0.98);
    if (a <= 0) return pos;
    // Quem está mais perto de quem conduz, entre os que ficaram de fora (a base não muda: ninguém troca de lugar no meio do lance).
    const referencia = this.bases[lance.ataque][(lance.finalizador ?? lance.criador).indice] ?? bola;
    const bases = this.bases[slot.lado];
    // A ordem não muda dentro da faixa: guardada, porque é pedida a cada passo da corrida.
    const guardada = this.ordens.get(faixa) ?? new Map<string, number>();
    if (!guardada.size) this.ordens.set(faixa, guardada);
    let ordem = guardada.get(chave(slot));
    if (ordem === undefined) {
      const livres = jogadores
        .map((j, indice) => ({ indice, posicao: j.posicao }))
        .filter((x) => x.posicao !== 'GOL' && !faixa.trilhas.has(chave({ lado: slot.lado, indice: x.indice })))
        .sort((x, y) => Math.hypot(bases[x.indice]!.x - referencia.x, bases[x.indice]!.y - referencia.y) - Math.hypot(bases[y.indice]!.x - referencia.x, bases[y.indice]!.y - referencia.y));
      guardada.set(chave(slot), (ordem = livres.findIndex((x) => x.indice === slot.indice)));
    }
    if (ordem < 0 || ordem > 2) return pos;
    const base = bases[slot.indice]!;
    if (lance.ataque !== slot.lado) {
      // Defende: só um vai na bola (se a jogada já tem marcador, é ele); outro cobre a uns passos, entre ela e o gol. O resto guarda o lugar.
      const gol: Ponto = { x: 0.5, y: golAlvo(lance.ataque === 'mandante' ? 'visitante' : 'mandante') };
      const temMarcador = faixa.plano.atores.some((x) => x.slot.lado === slot.lado && jogadores[x.slot.indice]!.posicao !== 'GOL');
      const papel = temMarcador ? ordem + 1 : ordem;
      if (papel === 0) return { ...lerpP(pos, lerpP(bola, gol, 0.04), (estilo === 'INDIVIDUAL' ? 0.95 : 0.85) * a), noLance: true };
      if (papel === 1) return { ...lerpP(pos, aPassos(bola, gol, COBRE), 0.75 * a), noLance: true };
      return pos;
    }
    // Ataca: bola longa, vai à área; nas outras, oferece o passe à frente e ao lado, longe do portador.
    if (estilo === 'CHUTE_DE_LONGE' || estilo === 'LANCAMENTO') {
      const area: Ponto = { x: 0.5 + (base.x < 0.5 ? -0.09 : 0.09), y: golAlvo(slot.lado) - sentido(slot.lado) * 0.12 };
      return lerpP(pos, area, (ordem === 2 ? 0.35 : 0.6) * a);
    }
    // Um de cada lado e um na frente, longe o bastante para o lance respirar.
    const lado = base.x < bola.x ? -1 : 1;
    const opcao: Ponto =
      ordem === 2
        ? { x: limitar(lerp(base.x, 0.5, 0.3), 0.1, 0.9), y: bola.y + sentido(slot.lado) * 0.2 }
        : { x: limitar(bola.x + (ordem === 0 ? lado : -lado) * 0.27, 0.06, 0.94), y: bola.y + sentido(slot.lado) * (ordem === 0 ? 0.07 : 0.02) };
    return lerpP(pos, opcao, (ordem === 2 ? 0.5 : 0.7) * a);
  }

  /** Posição no toque de bola: quem tem a bola sobe um pouco; quem defende fecha na bola e pressiona. */
  private posicaoNoToque(slot: SlotRef, t: number, posse: Lado, bola: Ponto | null): Ponto {
    const base = this.bases[slot.lado][slot.indice]!;
    const posicao = this.escalacoes[slot.lado].jogadores[slot.indice]!.posicao;
    const balanco = Math.sin(t / 9 + slot.indice * 1.7 + (slot.lado === 'mandante' ? 0 : 3)) * 0.012;
    let pos: Ponto = { x: base.x + balanco, y: base.y + Math.cos(t / 11 + slot.indice) * 0.008 };
    if (slot.lado === posse) return posicao === 'GOL' ? pos : { x: pos.x, y: pos.y + sentido(posse) * 0.03 };
    if (!bola) return pos;
    if (posicao === 'GOL') return { x: entreAsTraves(lerp(base.x, bola.x, 0.4)), y: pos.y };
    pos = lerpP(pos, bola, posicao === 'ATA' ? 0.3 : posicao === 'MEI' ? 0.2 : 0.08);
    return pos;
  }

  /** Posição normal na formação: bloco sobe ao atacar, recua ao defender, com leve balanço. */
  private posicaoNormal(slot: SlotRef, t: number, lance: Lance | undefined, f: number, bola: Ponto | null, proximo?: Lance): Ponto {
    const base = this.bases[slot.lado][slot.indice]!;
    const posicao = this.escalacoes[slot.lado].jogadores[slot.indice]!.posicao;
    // Se o próximo lance é contra-ataque do rival, quem ataca não recua no fim: perde a bola
    // lá na frente e o bloco precisa voltar correndo no lance seguinte.
    const vemContra = Boolean(proximo?.contraAtaque && lance && proximo.ataque !== lance.ataque);
    const avanco = !lance ? 0 : vemContra ? trapezio(f, 0.05, 0.3, 2, 3) : trapezio(f, 0.05, 0.3, 0.8, 0.98);
    let deslocamento = !lance ? 0 : lance.ataque === slot.lado ? 0.1 * avanco : -0.05 * avanco;
    // No contra-ataque, o time que perdeu a bola começa adiantado e volta trotando (o buraco).
    if (lance?.contraAtaque && lance.ataque !== slot.lado && posicao !== 'GOL') {
      const adiantado = lance.contraAtaque.adiantados >= 5 ? 0.16 : 0.1;
      deslocamento = adiantado * (1 - suave(limitar(f / 0.6))) - 0.05 * trapezio(f, 0.4, 0.7, 0.8, 0.98);
    }
    const balanco = Math.sin(t / 9 + slot.indice * 1.7 + (slot.lado === 'mandante' ? 0 : 3)) * 0.012;
    let pos: Ponto = {
      x: base.x + balanco,
      y: base.y + sentido(slot.lado) * deslocamento + Math.cos(t / 11 + slot.indice) * 0.008,
    };
    if (bola && lance) {
      if (posicao === 'GOL' && lance.ataque !== slot.lado) pos = { x: entreAsTraves(lerp(base.x, bola.x, 0.55)), y: pos.y };
      // Quem defende fecha um pouco na direção da bola.
      else if (lance.ataque !== slot.lado && posicao !== 'GOL') {
        pos = lerpP(pos, bola, 0.12 * avanco);
        // Ritmo novo (ADR-0045): o zagueiro que não está no lance faz a cobertura, entre a bola
        // e o gol, do lado dele, em vez de ficar parado olhando.
        if (this.novo && posicao === 'ZAG') {
          const cobertura = lerpP(bola, { x: 0.5, y: golAlvo(lance.ataque) }, 0.55);
          pos = lerpP(pos, { x: cobertura.x + (base.x < 0.5 ? -0.05 : 0.05), y: cobertura.y }, 0.45 * avanco);
        }
      }
    }
    return pos;
  }

  /**
   * Para onde o boneco quer ir (a coreografia do lance ou a posição na formação) e se ele está
   * na jogada (corre em disparada) ou só acompanhando (trota).
   */
  private alvoDe(slot: SlotRef, t: number, indice: number, f: number, bola: Ponto | null): { pos: Ponto; naJogada: boolean } {
    const faixa = indice >= 0 ? this.faixas[indice]! : undefined;
    const lance = faixa?.lance;
    const normal = () => {
      if (faixa?.pausa) return this.posicaoNaPausa(slot, t, faixa.pausa);
      if (faixa?.toque) return this.posicaoNoToque(slot, t, faixa.toque.posse, bola);
      const p = this.posicaoNormal(slot, t, lance, f, bola, faixa?.proximo);
      if (!lance || !bola || !this.movimentoDaT5 || !faixa) return p;
      const q = this.comMovimentoSemBola(slot, p, faixa, lance, f, bola);
      return q.noLance ? { x: q.x, y: q.y } : this.abrindoEspaco(slot, q, lance, bola);
    };
    const trilha = faixa?.trilhas.get(chave(slot));
    if (!trilha) return { pos: normal(), naJogada: false };
    if (f <= trilha[0]![0] || f >= trilha[trilha.length - 1]![0]) return { pos: normal(), naJogada: false };
    for (let k = 1; k < trilha.length; k++) {
      const [fb, pb] = trilha[k]!;
      if (f <= fb) {
        const [fa, pa] = trilha[k - 1]!;
        const a = pa ?? normal();
        const b = pb ?? normal();
        // Voltando para a formação (destino null) é trote; indo para um ponto marcado, disparada.
        return { pos: lerpP(a, b, suave((f - fa) / (fb - fa))), naJogada: pb !== null };
      }
    }
    return { pos: normal(), naJogada: false };
  }

  /** T6: cada Time vai para a beira do campo do seu Técnico e, na volta, para o outro lado. */
  private posicaoNaPausa(slot: SlotRef, t: number, pausa: Pausa): Ponto {
    if (t >= pausa.virada) return this.bases[slot.lado][slot.indice]!;
    const n = this.escalacoes[slot.lado].jogadores.length;
    const beira = { x: slot.lado === 'mandante' ? 0.1 + (slot.indice % 2) * 0.06 : 0.9 - (slot.indice % 2) * 0.06, y: 0.36 + (0.28 * slot.indice) / Math.max(1, n - 1) };
    return this.naTela(beira, t);
  }

  private posicaoDe(slot: SlotRef, t: number, indice: number, f: number, bola: Ponto | null): Ponto {
    return this.alvoDe(slot, t, indice, f, bola).pos;
  }

  private posicoesEm(t: number): Omit<JogadorNoQuadro, 'vel' | 'olhar' | 'acao'>[] {
    const lista: Omit<JogadorNoQuadro, 'vel' | 'olhar' | 'acao'>[] = [];
    for (const lado of ['mandante', 'visitante'] as const) {
      this.escalacoes[lado].jogadores.forEach((jogador, i) => {
        const slot = { lado, indice: i };
        const p = this.corridaEm(slot, t);
        lista.push({ slot, posicao: jogador.posicao, pos: { x: limitar(p.x, 0.03, 0.97), y: limitar(p.y, 0.02, 0.98) } });
      });
    }
    return lista;
  }

  /** `bruta`: sem a física (só na integração das corridas, que precisa da bola antes). */
  private bolaEm(t: number, indice: number, bruta = false): { pos: Ponto; altura: number; cabeca: number } {
    if (indice < 0) return { pos: MEIO, altura: 0, cabeca: 0 };
    const longo = bruta ? undefined : this.voos?.find((v) => t >= v.inicio && t < v.fim);
    if (longo) {
      const s = (t - longo.inicio) / (longo.fim - longo.inicio);
      const { andamento, altura } = this.visualT5 ? vooDaT5(longo.trecho, s) : { andamento: s, altura: longo.trecho.altura * 4 * s * (1 - s) };
      let ate = 'ponto' in longo.para ? longo.para.ponto : this.corridaEm(longo.para.ator, longo.fim);
      if ('ator' in longo.para) ate = { x: ate.x, y: ate.y + sentido(longo.para.ator.lado) * 0.014 };
      const p = lerpP(longo.de, ate, andamento);
      return { pos: { x: limitar(p.x), y: limitar(p.y) }, altura, cabeca: longo.trecho.saiDaCabeca ? 1 - s : 0 };
    }
    const f = this.fracao(indice, t);
    const plano = this.faixas[indice]!.plano;
    // O trecho em andamento; num intervalo sem trecho, vale o último que começou.
    const trecho = plano.bola.find((b) => f >= b.de && f < b.ate) ?? [...plano.bola].reverse().find((b) => f >= b.de) ?? plano.bola[0]!;
    const janela = this.faixas[indice]!;
    // Posição de um ator num instante f' da mesma janela (sem depender da bola, para não haver ciclo).
    const ator = (s: SlotRef, fx: number) => {
      const tx = janela.inicio + fx * (janela.fim - janela.inicio);
      return bruta ? this.posicaoDe(s, tx, indice, fx, null) : this.corridaEm(s, tx);
    };
    const resolver = (a: Alvo, fx: number): Ponto => ('ponto' in a ? a.ponto : ator(a.ator, fx));
    const noChao = (p: Ponto) => ({ pos: { x: limitar(p.x), y: limitar(p.y) }, altura: 0, cabeca: 0 });

    if (trecho.tipo === 'PARADA') return noChao(trecho.ponto);
    if (trecho.tipo === 'POSSE') {
      const p = ator(trecho.ator, f);
      let pegou = trecho.de;
      // T5: logo depois da bola parada, ela espera no lugar até quem vai jogar encostar nela.
      if (this.visualT5 && !bruta) {
        const k = plano.bola.indexOf(trecho);
        const antes = plano.bola[k - 1];
        if (trecho.buscada && antes?.tipo === 'PARADA') {
          // Só enquanto ele ainda não tinha chegado (depois de dominar, a bola vai com ele).
          let chegou = false;
          const passo = 0.5 / (janela.fim - janela.inicio);
          for (let fx = trecho.de; fx <= f; fx += passo) {
            const q = ator(trecho.ator, fx);
            if (Math.hypot(q.x - antes.ponto.x, q.y - antes.ponto.y) <= PEGA_A_BOLA) {
              pegou = fx;
              chegou = true;
              break;
            }
          }
          // Não chegou: a bola espera; no fim da posse, rola ao encontro dele (sem pular para o pé).
          const u = (f - trecho.de) / Math.max(1e-6, trecho.ate - trecho.de);
          if (!chegou) return noChao(u < 0.7 ? antes.ponto : lerpP(antes.ponto, p, suave((u - 0.7) / 0.3)));
        }
      }
      // A bola vai um pouco à frente, no sentido do gol atacado por quem conduz.
      const noPe = { x: p.x, y: p.y + sentido(trecho.ator.lado) * 0.014 };
      const drible = bruta ? undefined : this.dribles?.find((d) => Math.abs(d.t - t) < 13 && mesmoSlot(d.dono, trecho.ator));
      const solta = drible && bolaDoDrible(drible, t, (x) => { const q = this.corridaEm(drible.dono, x); return { x: q.x, y: q.y + sentido(drible.dono.lado) * 0.014 }; });
      if (solta) return { ...noChao(solta.pos), altura: solta.altura };
      // Ritmo novo: sai de onde estava parada e encosta no pé dele aos poucos, sem pular.
      const parou = this.novo && !bruta ? plano.bola[plano.bola.indexOf(trecho) - 1] : undefined;
      const s = (f - pegou) * (janela.fim - janela.inicio);
      if (parou?.tipo !== 'PARADA' || s >= PEGANDO) return noChao(noPe);
      // Se ela já vinha rolando ao encontro dele, continua dali.
      const rolou = (pegou - trecho.de) / Math.max(1e-6, trecho.ate - trecho.de);
      const dali = rolou > 0.7 ? lerpP(parou.ponto, ator(trecho.ator, pegou), suave((rolou - 0.7) / 0.3)) : parou.ponto;
      return noChao(lerpP(dali, noPe, suave(s / PEGANDO)));
    }
    const s = limitar((f - trecho.de) / (trecho.ate - trecho.de));
    const { andamento, altura } = this.visualT5 ? vooDaT5(trecho, s) : { andamento: trecho.chute ? 1 - (1 - s) * (1 - s) : s, altura: trecho.altura * 4 * s * (1 - s) };
    const p = lerpP(resolver(trecho.origem, trecho.de), resolver(trecho.destino, trecho.ate), andamento);
    return { pos: { x: limitar(p.x), y: limitar(p.y) }, altura, cabeca: lerp(trecho.saiDaCabeca ? 1 : 0, trecho.chegaNaCabeca ? 1 : 0, s) };
  }

  private destaqueEm(t: number): Destaque | null {
    for (let i = this.janelas.length - 1; i >= 0; i--) {
      const j = this.janelas[i]!;
      const tipo = j.lance.tipo;
      const dur = duracaoDoDestaque(tipo, this.visualT5);
      if (t >= j.resolucao && t < j.resolucao + dur) {
        const protagonista =
          tipo === 'GOL' || tipo === 'FORA' ? (j.lance.finalizador ?? j.lance.criador) : j.lance.defensor;
        const lado = tipo === 'GOL' || tipo === 'FORA' ? j.lance.ataque : j.lance.defensor.lado;
        const cartao = j.lance.falta?.cartao;
        const bp = j.lance.bolaParada;
        const ocupante = this.ocupanteEm(protagonista, j.resolucao);
        return {
          tipo,
          lado,
          protagonista,
          ...(ocupante !== protagonista.indice ? { ocupante } : {}),
          progresso: (t - j.resolucao) / dur,
          ...(cartao ? { cartao } : {}),
          ...(bp && bp !== 'LATERAL' && bp !== 'ESCANTEIO' ? { bolaParada: bp } : {}),
          ...(j.lance.trave ? { trave: true as const } : {}),
          ...(j.lance.golDePlaca ? { golDePlaca: true as const } : {}),
          ...(j.lance.rebote ? { rebote: true as const } : {}),
          ...(j.lance.chuteDeLonge ? { chuteDeLonge: true as const } : {}),
          ...(tipo === 'GOL' ? { golEmCima: this.bolaNoInstante(j.resolucao).pos.y < 0.5 } : {}),
        };
      }
    }
    return null;
  }
}

const outroLado = (l: Lado): Lado => (l === 'mandante' ? 'visitante' : 'mandante');

/** Onde a bola termina num plano (ponto fixo), se termina parada ou voando para um ponto. */
function fimDaBola(plano: Plano): Ponto | null {
  const ultimo = plano.bola[plano.bola.length - 1];
  if (!ultimo) return null;
  if (ultimo.tipo === 'PARADA') return ultimo.ponto;
  if (ultimo.tipo === 'VOO' && 'ponto' in ultimo.destino) return ultimo.destino.ponto;
  return null;
}

/** Depois do toque de bola, a jogada começa com a bola já no pé do criador (e não voando de um ponto do campo). */
function comecaNoCriador(plano: Plano, criador: SlotRef): Plano {
  return {
    ...plano,
    bola: plano.bola.map((b): TrechoBola => (b.de === 0 && b.tipo === 'VOO' && 'ponto' in b.origem && 'ator' in b.destino && b.destino.ator.lado === criador.lado && b.destino.ator.indice === criador.indice ? { de: b.de, ate: b.ate, tipo: 'POSSE', ator: criador } : b)),
  };
}

/**
 * Ritmo novo (ADR-0045): dentro do tempo que a sim dá a cada lance, a jogada dura DURACAO_JOGADA e
 * fica no fim (resolve perto do minuto do lance); o que sobra antes vira toque de bola. Bola parada
 * e contra-ataque vêm colados no lance anterior (sem toque no meio): o grupo inteiro fica no fim.
 * Depois de gol (e no Apito Inicial) sobra pelo menos RESERVA_SAIDA para a saída de bola, e do
 * último lance até o apito é toque de bola.
 */
function encaixarJogadas(cheias: readonly Janela[], lances: readonly Lance[], tempo: TempoDeJogo, t5 = false): { janelas: Janela[]; intervalos: Intervalo[] } {
  const r = encaixar(cheias, lances, tempo, t5);
  if (!t5) return r;
  const cabem = r.janelas.map((j) => noTempoQueTem(j.lance, j.fim - j.inicio, DURACAO_JOGADA));
  return cabem.some((l, i) => l !== lances[i]) ? encaixarJogadas(cheias, cabem, tempo, t5) : r;
}

function encaixar(cheias: readonly Janela[], lances: readonly Lance[], tempo: TempoDeJogo, t5: boolean): { janelas: Janela[]; intervalos: Intervalo[] } {
  // T5 (ADR-0214): o lance com Jogada em passos pede mais tempo (a construção vem antes da jogada).
  const peso = (l: Lance) => (t5 ? duracaoDesejada(l, DURACAO_JOGADA) / DURACAO_JOGADA : 1);
  // O Rebote (T3) vem colado na defesa, sem toque de bola no meio.
  const imediato = (l: Lance) => Boolean(l.bolaParada || l.contraAtaque || l.rebote);
  const janelas: Janela[] = [];
  const intervalos: Intervalo[] = [];
  let g0 = 0;
  while (g0 < lances.length) {
    let g1 = g0;
    while (g1 + 1 < lances.length && imediato(lances[g1 + 1]!)) g1++;
    const inicio = cheias[g0]!.inicio;
    const espaco = cheias[g1]!.fim - inicio;
    const reserva = g0 === 0 || lances[g0 - 1]!.tipo === 'GOL' ? (t5 && g0 > 0 ? FESTA_DO_GOL.reserva : RESERVA_SAIDA) : 0;
    let n = 0;
    for (let i = g0; i <= g1; i++) n += peso(lances[i]!);
    // T5: sem espaço, a construção encolhe (a jogada volta ao tamanho de sempre) antes de comer a
    // reserva da saída de bola depois do gol.
    const semExtra = t5 && reserva > 0 && (espaco - reserva) / n < 60;
    if (semExtra) n = g1 - g0 + 1;
    const pesoDe = (l: Lance) => (semExtra ? 1 : peso(l));
    let dur = Math.min(DURACAO_JOGADA, Math.max((espaco - reserva) / n, Math.min(60, espaco / n)));
    let toque = espaco - n * dur;
    if (toque < 1) {
      toque = 0;
      dur = espaco / n;
    }
    if (toque > 0) intervalos.push({ inicio, fim: inicio + toque, antes: g0, ...(g0 === 0 ? { abreTempo: true } : {}) });
    let cursor = inicio + toque;
    for (let i = g0; i <= g1; i++) {
      const lance = lances[i]!;
      const fJogada = lance.tipo === 'DESARME' || lance.tipo === 'FALTA' ? F_RESOLUCAO_DESARME : F_RESOLUCAO_CHUTE;
      const fRes = t5 ? fracaoDaResolucao(lance, DURACAO_JOGADA, fJogada) : fJogada;
      const d = dur * pesoDe(lance);
      const k = t5 ? fracaoDaConstrucao(lance, DURACAO_JOGADA) : 0;
      janelas.push({ lance, inicio: cursor, fim: cursor + d, resolucao: cursor + d * fRes, ...(k > 0 ? { inicioDaJogada: cursor + d * Math.min(k, fRes) } : {}) });
      cursor += d;
    }
    g0 = g1 + 1;
  }
  const fim = janelas[janelas.length - 1]?.fim ?? tempo.inicio;
  if (fim < tempo.fim - 1) intervalos.push({ inicio: fim, fim: tempo.fim, antes: lances.length, fechaTempo: true, ...(lances.length ? {} : { abreTempo: true }) });
  return { janelas, intervalos };
}

/**
 * Onze em campo (T4, ADR-0148): lugares de cada Posição pela quantidade dela na Formação. O
 * primeiro lateral (e o primeiro ponta) é o da esquerda de quem ataca, como na simulação.
 */
const BASE_ONZE: Record<Posicao, Record<number, Ponto[]>> = {
  GOL: { 1: [{ x: 0.5, y: 0.94 }] },
  ZAG: { 2: [{ x: 0.38, y: 0.83 }, { x: 0.62, y: 0.83 }], 3: [{ x: 0.3, y: 0.82 }, { x: 0.5, y: 0.85 }, { x: 0.7, y: 0.82 }] },
  LAT: { 1: [{ x: 0.12, y: 0.75 }], 2: [{ x: 0.12, y: 0.75 }, { x: 0.88, y: 0.75 }] },
  VOL: { 1: [{ x: 0.5, y: 0.71 }], 2: [{ x: 0.4, y: 0.71 }, { x: 0.6, y: 0.71 }] },
  MEI: { 1: [{ x: 0.5, y: 0.58 }], 2: [{ x: 0.3, y: 0.59 }, { x: 0.7, y: 0.59 }], 3: [{ x: 0.26, y: 0.6 }, { x: 0.5, y: 0.55 }, { x: 0.74, y: 0.6 }] },
  PON: { 1: [{ x: 0.14, y: 0.45 }], 2: [{ x: 0.14, y: 0.45 }, { x: 0.86, y: 0.45 }] },
  ATA: { 1: [{ x: 0.5, y: 0.4 }], 2: [{ x: 0.4, y: 0.4 }, { x: 0.6, y: 0.4 }] },
};

/** Altura (0 a 1, de cima) da linha da frente e da de trás de um Time no campo de 11; o goleiro fica em 0,94. */
let FRENTE_DO_ONZE = 0.46;
let DEFESA_DO_ONZE = 0.86;
/** Só para prévias: testar outras alturas das linhas do onze (a Timeline lê ao ser criada). */
export const definirLinhasDoOnze = (frente: number, defesa: number): void => {
  FRENTE_DO_ONZE = frente;
  DEFESA_DO_ONZE = defesa;
};

/** O goleiro acompanha a bola de lado sem largar o gol (as traves ficam em 0,41 e 0,59). */
const entreAsTraves = (x: number): number => Math.min(0.58, Math.max(0.42, x));

export function posicoesBase(escalacao: Escalacao, lado: Lado): Ponto[] {
  const usados: Record<Posicao, number> = { GOL: 0, ZAG: 0, LAT: 0, VOL: 0, MEI: 0, PON: 0, ATA: 0 };
  // Onze em campo (T4): cada Posição no lugar dela.
  if (escalacao.jogadores.length === 11) {
    // Numa Formação da T4 conhecida, o desenho é o dela: linhas pelos números (4-4-2 com 4 no meio, 3-5-2 com as alas no meio).
    const formacao = formacaoDasPosicoesT4(escalacao.jogadores.map((j) => j.posicao));
    if (formacao) {
      const lugares = lugaresPorPosicaoT4(formacao);
      return escalacao.jogadores.map((j) => {
        const v = j.posicao === 'GOL' ? null : lugares[j.posicao as PosicaoT4]?.[usados[j.posicao]++];
        return espelhar(v ? { x: v.x, y: FRENTE_DO_ONZE + (DEFESA_DO_ONZE - FRENTE_DO_ONZE) * v.y } : BASE_ONZE.GOL[1]![0]!, lado);
      });
    }
    const quantos = (p: Posicao) => escalacao.jogadores.filter((j) => j.posicao === p).length;
    return escalacao.jogadores.map((j) => {
      const linha = BASE_ONZE[j.posicao]?.[quantos(j.posicao)] ?? BASE_POR_POSICAO[j.posicao];
      const ponto = linha[usados[j.posicao]++] ?? linha[0]!;
      return espelhar(ponto, lado);
    });
  }
  // Até a T3 (7 em campo), as Posições novas ocupam o lugar da família.
  const quantos = (p: Posicao) => escalacao.jogadores.filter((j) => familiaDaPosicao(j.posicao) === p).length;
  return escalacao.jogadores.map((j) => {
    const f = familiaDaPosicao(j.posicao);
    const linha = BASE_POR_QUANTIDADE[f]?.[quantos(f)] ?? BASE_POR_POSICAO[f];
    const ponto = linha[usados[f]++] ?? linha[0]!;
    return espelhar(ponto, lado);
  });
}

/**
 * Cada lance ocupa o intervalo desde o fim do anterior até um pouco depois do seu minuto,
 * com duração mínima para a jogada caber na tela.
 */
function montarJanelas(lances: readonly Lance[], tempo: TempoDeJogo, t5 = false): Janela[] {
  const MINIMO = 120;
  // T5 (ADR-0228): o lance depois de um gol, e o apito depois do último, esperam a comemoração (se couber).
  const espera = lances.map((_, i): number => (t5 && lances[i - 1]?.tipo === 'GOL' ? 60 : 0));
  const noApito = t5 && lances.at(-1)?.tipo === 'GOL' ? 75 : 0;
  const cabe = lances.length * MINIMO + espera.reduce((a, b) => a + b, 0) + noApito <= tempo.fim - tempo.inicio;
  const minimoDe = (i: number) => MINIMO + (cabe ? espera[i]! : 0);
  /** Tempo que os lances depois do `i` ainda precisam. */
  const depois = lances.map((_, i) => lances.slice(i + 1).reduce((a, _l, k) => a + minimoDe(i + 1 + k), cabe ? noApito : 0));
  const janelas: Janela[] = [];
  let cursor = tempo.inicio;
  lances.forEach((lance, i) => {
    const alvoFim = Math.max(tempo.inicio + ((lance.minuto - tempo.minutoDe) * (tempo.fim - tempo.inicio)) / (tempo.minutoAte - tempo.minutoDe) + 20, cursor + minimoDe(i));
    const fim = Math.min(alvoFim, tempo.fim - depois[i]!);
    const inicio = cursor;
    const fResolucao = lance.tipo === 'DESARME' || lance.tipo === 'FALTA' ? F_RESOLUCAO_DESARME : F_RESOLUCAO_CHUTE;
    janelas.push({ lance, inicio, fim, resolucao: inicio + (fim - inicio) * fResolucao });
    cursor = fim;
  });
  return janelas;
}

export { FISICA };
