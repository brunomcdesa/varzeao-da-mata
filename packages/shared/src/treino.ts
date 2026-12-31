/**
 * Treino jogável (ADR-0159): QTE de timing no site/App. Regras puras: a sessão sai de uma semente
 * do servidor, a nota é recalculada pelos toques e o ganho segue a curva da Partida.
 *
 * O marcador anda numa barra de 0 a 1 e volta (onda triangular), começando em 0 a cada toque.
 * O Jogador manda, para cada toque, quantos milissegundos se passaram desde o começo dele.
 */
import { HABILIDADE_MAX } from './habilidades.js';
import { HABILIDADES_T4, onzeEmCampo, type HabilidadeT4 } from './onze.js';

/** A primeira Temporada com o Treino jogável (a mesma do Onze). */
export const treinoJogavel = (temporada: number): boolean => onzeEmCampo(temporada);
export const HABILIDADES_DO_TREINO: readonly HabilidadeT4[] = HABILIDADES_T4;

export const TOQUES_POR_SESSAO = 6;
export type ResultadoDoToque = 'PERFEITO' | 'BOM' | 'ERRO';
export const PONTOS_DO_TOQUE: Readonly<Record<ResultadoDoToque, number>> = { PERFEITO: 2, BOM: 1, ERRO: 0 };

export const NOTAS_DO_TREINO = ['COMPLETOU', 'BRONZE', 'PRATA', 'OURO'] as const;
export type NotaDoTreino = (typeof NOTAS_DO_TREINO)[number];
export const NOME_DA_NOTA: Readonly<Record<NotaDoTreino, string>> = { COMPLETOU: 'Completou', BRONZE: 'Bronze', PRATA: 'Prata', OURO: 'Ouro' };
/** Parte do ganho cheio que cada Nota dá. */
export const PARTE_DO_GANHO: Readonly<Record<NotaDoTreino, number>> = { COMPLETOU: 0.4, BRONZE: 0.6, PRATA: 0.8, OURO: 1 };
/** Ganho cheio de uma sessão que vale, antes da curva. */
export const GANHO_CHEIO_DO_TREINO = 1;
/** Dias seguidos com Ouro para a Conquista "Treino de ouro"; do Ouro seguinte em diante vale o Bônus de Ouro (ADR-0195). */
export const DIAS_DO_TREINO_DE_OURO = 7;
export const BONUS_DE_OURO = 1.5;
/** `sequenciaDeOuro` conta o dia da própria sessão: um treino abaixo de Ouro zera. */
export const temBonusDeOuro = (sequenciaDeOuro: number): boolean => sequenciaDeOuro > DIAS_DO_TREINO_DE_OURO;
/** Onde o ganho começa a encolher (a mesma referência da Partida desde a T2, ADR-0056). */
export const REFERENCIA_DO_GANHO = 70;

/** Toque mais rápido que um humano faz (ms desde o começo do toque). */
export const TOQUE_MINIMO_MS = 150;
/** Depois de 3 idas e voltas sem tocar, o toque conta como Erro. */
export const VOLTAS_ATE_O_ERRO = 3;

export interface SessaoDoTreino {
  habilidade: HabilidadeT4;
  semente: number;
  /** Milissegundos para o marcador ir de 0 a 1 (a volta leva o mesmo). */
  travessiaMs: number[];
  /** Largura da zona Perfeito (fração da barra), centrada em 0,5. A zona Bom é 3,6× maior. */
  zona: number;
}

/** Gerador determinístico (mulberry32). */
function sorteador(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dificuldade sobe com a Habilidade: zona menor e marcador mais rápido. */
export function dificuldade(valor: number): { zona: number; travessiaMs: number } {
  const v = Math.min(HABILIDADE_MAX, Math.max(1, valor));
  return {
    zona: Math.min(0.16, Math.max(0.06, 0.16 - (v - 40) * 0.002)),
    travessiaMs: Math.round(Math.min(1500, Math.max(750, 1400 - (v - 40) * 10))),
  };
}

/** A sessão inteira sai da semente e do valor atual da Habilidade. */
export function montarSessao(habilidade: HabilidadeT4, valor: number, semente: number): SessaoDoTreino {
  const d = dificuldade(valor);
  const r = sorteador(semente);
  // Cada toque com ritmo próprio (±15%), para não decorar o tempo.
  const travessiaMs = Array.from({ length: TOQUES_POR_SESSAO }, () => Math.round(d.travessiaMs * (0.85 + r() * 0.3)));
  return { habilidade, semente, travessiaMs, zona: d.zona };
}

/** Posição do marcador (0 a 1) depois de `ms` no toque `i`. */
export function posicaoDoMarcador(s: SessaoDoTreino, i: number, ms: number): number {
  const p = s.travessiaMs[i]!;
  const f = (ms / p) % 2;
  return f <= 1 ? f : 2 - f;
}

export function avaliarToque(s: SessaoDoTreino, i: number, ms: number): ResultadoDoToque {
  if (!Number.isFinite(ms) || ms < TOQUE_MINIMO_MS || ms > VOLTAS_ATE_O_ERRO * 2 * s.travessiaMs[i]!) return 'ERRO';
  const d = Math.abs(posicaoDoMarcador(s, i, ms) - 0.5);
  if (d <= s.zona / 2) return 'PERFEITO';
  if (d <= (s.zona * 3.6) / 2) return 'BOM';
  return 'ERRO';
}

/** Ouro só com todos Perfeitos; Prata a partir de 60% dos pontos; Bronze a partir de 35%. */
export function notaDosToques(toques: readonly ResultadoDoToque[]): NotaDoTreino {
  const max = toques.length * PONTOS_DO_TOQUE.PERFEITO;
  const pontos = toques.reduce((s, t) => s + PONTOS_DO_TOQUE[t], 0);
  const f = max ? pontos / max : 0;
  if (toques.length > 0 && f >= 1) return 'OURO';
  if (f >= 0.6) return 'PRATA';
  if (f >= 0.35) return 'BRONZE';
  return 'COMPLETOU';
}

/** Ganho da sessão que vale, com a curva da Partida, em uma casa (mínimo 0,1; nunca passa de 99). */
export function ganhoDoTreino(nota: NotaDoTreino, valor: number, bonus = false): number {
  const fator = Math.max(0.1, Math.min(1, (HABILIDADE_MAX - valor) / (HABILIDADE_MAX - REFERENCIA_DO_GANHO)));
  const g = Math.max(0.1, Math.round(GANHO_CHEIO_DO_TREINO * PARTE_DO_GANHO[nota] * fator * (bonus ? BONUS_DE_OURO : 1) * 10) / 10);
  return Math.max(0, Math.round((Math.min(HABILIDADE_MAX, valor + g) - valor) * 10) / 10);
}

export type ErroDosToques = 'QUANTIDADE' | 'RAPIDO_DEMAIS';

/**
 * Plausibilidade: tem que ter um tempo por toque, e a sessão não pode ter terminado antes do
 * tempo que os toques somam (o relógio é do servidor, entre começar e concluir).
 */
export function conferirToques(s: SessaoDoTreino, tempos: readonly number[], duracaoNoServidorMs: number): ErroDosToques | null {
  if (tempos.length !== s.travessiaMs.length || tempos.some((t) => typeof t !== 'number' || !Number.isFinite(t) || t < 0)) return 'QUANTIDADE';
  const soma = tempos.reduce((a, t) => a + t, 0);
  // Folga de 1 s para o relógio e a rede.
  if (duracaoNoServidorMs + 1000 < soma) return 'RAPIDO_DEMAIS';
  return null;
}

export function avaliarSessao(s: SessaoDoTreino, tempos: readonly number[]): { toques: ResultadoDoToque[]; nota: NotaDoTreino } {
  const toques = tempos.map((ms, i) => avaliarToque(s, i, ms));
  return { toques, nota: notaDosToques(toques) };
}

/** Dia do Treino: vira à meia-noite de Brasília (UTC−3). */
export const diaDoTreino = (d: Date): string => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);

/**
 * Dias em que o Treino ficou fora do ar por falha nossa (ADR-0235): quem não treinou neles não
 * perde a sequência, mas o dia também não soma.
 */
export const DIAS_SEM_TREINO: ReadonlySet<string> = new Set(['2026-12-30']);

/**
 * Dias seguidos (até `hoje`) a partir de uma lista de dias com Treino valendo. Na sequência de
 * Ouro, `treinados` traz os dias com qualquer Nota: abaixo de Ouro quebra até num dia de falha.
 */
export function sequenciaDeDias(dias: readonly string[], hoje: string, treinados: readonly string[] = dias): number {
  const set = new Set(dias);
  const comTreino = new Set(treinados);
  let n = 0;
  const d = new Date(`${hoje}T12:00:00Z`);
  // Hoje ainda sem Treino não quebra a sequência de ontem.
  if (!set.has(hoje)) d.setUTCDate(d.getUTCDate() - 1);
  for (;;) {
    const dia = d.toISOString().slice(0, 10);
    if (set.has(dia)) n++;
    else if (!DIAS_SEM_TREINO.has(dia) || comTreino.has(dia)) return n;
    d.setUTCDate(d.getUTCDate() - 1);
  }
}
