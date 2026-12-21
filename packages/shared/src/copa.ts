/**
 * Copa A+B (ADR-0088): Mata-mata com os 16 Times das duas Séries, nos 3 últimos dias da
 * Pré-temporada, a partir da T3 (com 20 Times, 5 dias). As oitavas são os 8 segundos Clássicos (Oitavas de Clássico).
 *
 * No banco, a Copa usa Rodadas do Mata-mata com números próprios (101 a 107), para não se
 * misturar com a Fase de Liga (1 a 7) nem com as Semifinais (8) e a Final (9) das Séries. A
 * etapa de cada Partida fica nela mesma (`partida.copa_etapa`), porque Quartas e Semifinais
 * caem no mesmo dia.
 */
import type { TimeId } from './index.js';
import { PRIMEIRA_TEMPORADA_COM_REGRAS_T3 } from './temporada3.js';

export const PRIMEIRA_TEMPORADA_COM_COPA = PRIMEIRA_TEMPORADA_COM_REGRAS_T3;
export function temCopa(numeroDaTemporada: number): boolean {
  return numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_COPA;
}

export const ETAPAS_DA_COPA = ['OITAVAS', 'QUARTAS', 'SEMIFINAL', 'FINAL', 'CLASSICO', 'REPESCAGEM'] as const;
export type EtapaDaCopa = (typeof ETAPAS_DA_COPA)[number];

/** As Rodadas da Copa: dia 1 as Oitavas, dia 2 Quartas e Semifinais, dia 3 a Final. */
export const RODADA_DA_COPA = { OITAVAS: 101, QUARTAS_E_SEMIS: 102, FINAL: 103 } as const;
export const RODADA_DA_ETAPA: Record<EtapaDaCopa, number> = {
  OITAVAS: RODADA_DA_COPA.OITAVAS,
  QUARTAS: RODADA_DA_COPA.QUARTAS_E_SEMIS,
  SEMIFINAL: RODADA_DA_COPA.QUARTAS_E_SEMIS,
  FINAL: RODADA_DA_COPA.FINAL,
  CLASSICO: RODADA_DA_COPA.OITAVAS,
  REPESCAGEM: RODADA_DA_COPA.QUARTAS_E_SEMIS,
};

/**
 * Copa com 20 Times, depois da Expansão (ADR-0093), em 5 dias, uma etapa por dia (ADR-0178): Fase
 * do Clássico (10 jogos), Repescagem (os 4 vencedores com pior campanha na Temporada anterior),
 * Quartas, Semifinais e Final. O 1º dia é a Rodada 101, como na de 16; os outros têm números
 * próprios (104 a 107), para o nome do dia não depender do formato.
 */
export const RODADA_DA_ETAPA_DE_20: Record<EtapaDaCopa, number> = {
  ...RODADA_DA_ETAPA,
  REPESCAGEM: 104,
  QUARTAS: 105,
  SEMIFINAL: 106,
  FINAL: 107,
};
/** A Rodada da Final da Copa, nos dois formatos. */
export const ehRodadaDaFinalDaCopa = (numero: number): boolean => numero === RODADA_DA_COPA.FINAL || numero === RODADA_DA_ETAPA_DE_20.FINAL;
export const HORARIOS_DA_COPA_DE_20: Record<EtapaDaCopa, readonly number[]> = {
  CLASSICO: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
  REPESCAGEM: [17, 18],
  QUARTAS: [15, 16, 17, 18],
  SEMIFINAL: [17, 18],
  FINAL: [18],
  OITAVAS: [],
};
/** A ordem das etapas em cada formato, e quais caem no mesmo dia da anterior. */
export const ETAPAS_DA_COPA_DE_16: readonly EtapaDaCopa[] = ['OITAVAS', 'QUARTAS', 'SEMIFINAL', 'FINAL'];
export const ETAPAS_DA_COPA_DE_20: readonly EtapaDaCopa[] = ['CLASSICO', 'REPESCAGEM', 'QUARTAS', 'SEMIFINAL', 'FINAL'];
export const MESMO_DIA_DA_ANTERIOR: Record<16 | 20, ReadonlySet<EtapaDaCopa>> = {
  16: new Set<EtapaDaCopa>(['SEMIFINAL']),
  20: new Set<EtapaDaCopa>(),
};

/**
 * A Fase do Clássico (ADR-0093): as Oitavas de Clássico mais os 2 primeiros Clássicos dos
 * Times da Expansão.
 */
export const FASE_DO_CLASSICO: ReadonlyArray<readonly [TimeId, TimeId]> = [
  ['ONC', 'LEA'],
  ['CAP', 'SUC'],
  ['TAT', 'JAC'],
  ['TAM', 'LOB'],
  ['PRE', 'TAR'],
  ['ARA', 'BOT'],
  ['SAG', 'BES'],
  ['TUC', 'COR'],
  ['GAT', 'RAT'],
  ['ESC', 'ARN'],
];

/**
 * Os Clássicos originais dos mesmos 20 Times (ADR-0176), na ordem dos horários: os 8 primeiros de
 * CLASSICOS e Gato × Escorpião e Rato × Aranha.
 */
export const FASE_DO_CLASSICO_ORIGINAL: ReadonlyArray<readonly [TimeId, TimeId]> = [
  ['CAP', 'ONC'],
  ['TAT', 'TAM'],
  ['PRE', 'SAG'],
  ['TUC', 'ARA'],
  ['JAC', 'SUC'],
  ['LOB', 'LEA'],
  ['BOT', 'TAR'],
  ['COR', 'BES'],
  ['GAT', 'ESC'],
  ['RAT', 'ARN'],
];

/** A primeira Temporada com Rodízio do Clássico (ADR-0176): a Copa da T4 fica como está. */
export const PRIMEIRA_TEMPORADA_COM_RODIZIO_DO_CLASSICO = 5;

/**
 * Rodízio do Clássico (ADR-0176): da T5 em diante, a Copa alterna os Clássicos. Temporada ímpar
 * joga os originais (Capivara × Onça…); par, os segundos (Onça × Leão…). Até a T4, sempre os segundos.
 */
export function faseDoClassico(numeroDaTemporada: number): ReadonlyArray<readonly [TimeId, TimeId]> {
  return numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_RODIZIO_DO_CLASSICO && numeroDaTemporada % 2 === 1 ? FASE_DO_CLASSICO_ORIGINAL : FASE_DO_CLASSICO;
}

/**
 * Da Fase do Clássico às Quartas (ADR-0093). `vencedores` vem ordenado da melhor para a pior
 * campanha na Temporada anterior (Time novo conta como o pior). Os 4 piores fazem a Repescagem
 * (7º × 10º e 8º × 9º); as Quartas cruzam 1º × vencedor de 7º×10º, 4º × 5º, 2º × vencedor de
 * 8º×9º e 3º × 6º, e as Semifinais seguem a chave (1º jogo × 2º, 3º × 4º).
 */
export function repescagemDaCopa(vencedores: readonly TimeId[]): (readonly [TimeId, TimeId])[] {
  if (vencedores.length !== 10) throw new Error(`A Repescagem precisa dos 10 vencedores (veio ${vencedores.length})`);
  const v = vencedores;
  return [
    [v[6]!, v[9]!],
    [v[7]!, v[8]!],
  ];
}
export function quartasComRepescagem(melhoresSeis: readonly TimeId[], daRepescagem: readonly [TimeId, TimeId]): (readonly [TimeId, TimeId])[] {
  const s = melhoresSeis;
  return [
    [s[0]!, daRepescagem[0]],
    [s[3]!, s[4]!],
    [s[1]!, daRepescagem[1]],
    [s[2]!, s[5]!],
  ];
}
export const ehRodadaDaCopa = (numero: number): boolean => numero >= RODADA_DA_COPA.OITAVAS;

/**
 * Supercopa (ADR-0118): jogo único entre o campeão da Série A e o campeão da Copa da Temporada
 * anterior (mesmo Time nos dois: entra o vice da Série A), abrindo a Temporada. Mora na Rodada
 * 100 do Mata-mata, com `partida.copa_etapa = 'SUPERCOPA'`; não é jogo da Copa nem da Série.
 */
export const RODADA_DA_SUPERCOPA = 100;
export const ETAPA_SUPERCOPA = 'SUPERCOPA' as const;
/**
 * Supercopa de 4 (ADR-0202): da T6 em diante, Semifinais na Rodada 99 (o sábado, dia seguinte ao
 * nascimento da Temporada) e a Final na 100 (o domingo). Os três jogos têm `copa_etapa = 'SUPERCOPA'`.
 */
export const RODADA_DAS_SEMIFINAIS_DA_SUPERCOPA = 99;
export const PRIMEIRA_TEMPORADA_COM_SUPERCOPA_DE_QUATRO = 6;
export function temSupercopaDeQuatro(numeroDaTemporada: number): boolean {
  return numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_SUPERCOPA_DE_QUATRO;
}
/** Semifinais da Supercopa de 4: a Semi 2 (campeão da B × vice da Copa) às 17h e a Semi 1 (campeão da Copa × campeão da A) às 18h. */
export const HORARIOS_DAS_SEMIFINAIS_DA_SUPERCOPA = { semi1: 18, semi2: 17 } as const;
export const DIAS_DAS_SEMIFINAIS_DA_SUPERCOPA_ANTES_DA_COPA = 3;
export const ehRodadaDaSupercopa = (numero: number): boolean => numero === RODADA_DA_SUPERCOPA || numero === RODADA_DAS_SEMIFINAIS_DA_SUPERCOPA;
export const ehRodadaDasSemifinaisDaSupercopa = (numero: number): boolean => numero === RODADA_DAS_SEMIFINAIS_DA_SUPERCOPA;
/** Horário da Supercopa (Brasília) e quantos dias antes do primeiro dia da Copa ela cai (o domingo). */
export const HORA_DA_SUPERCOPA = 18;
export const DIAS_DA_SUPERCOPA_ANTES_DA_COPA = 2;
/** A primeira Temporada com Supercopa: a seguinte à primeira Copa. */
export const PRIMEIRA_TEMPORADA_COM_SUPERCOPA = PRIMEIRA_TEMPORADA_COM_COPA + 1;
export function temSupercopa(numeroDaTemporada: number): boolean {
  return numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_SUPERCOPA;
}

/** Dias da Copa de 16 e da de 20 (ADR-0178): a Fase de Liga começa no dia seguinte à Final da Copa. */
export const DIAS_DA_COPA = 3;
export const DIAS_DA_COPA_DE_20 = 5;
export const diasDaCopa = (formato: 16 | 20): number => (formato === 20 ? DIAS_DA_COPA_DE_20 : DIAS_DA_COPA);

/** Horários (Brasília) de cada etapa, na ordem da chave. */
export const HORARIOS_DA_COPA: Record<EtapaDaCopa, readonly number[]> = {
  OITAVAS: [11, 12, 13, 14, 15, 16, 17, 18],
  QUARTAS: [11, 12, 13, 14],
  SEMIFINAL: [17, 18],
  FINAL: [18],
  CLASSICO: [],
  REPESCAGEM: [],
};

/**
 * Oitavas de Clássico: os 8 segundos Clássicos (ADR-0066), na ordem da chave. Escritos aqui (e
 * conferidos contra CLASSICOS num teste) para este módulo não depender do index na carga.
 */
export const OITAVAS_DE_CLASSICO: ReadonlyArray<readonly [TimeId, TimeId]> = [
  ['ONC', 'LEA'],
  ['CAP', 'SUC'],
  ['TAT', 'JAC'],
  ['TAM', 'LOB'],
  ['PRE', 'TAR'],
  ['ARA', 'BOT'],
  ['SAG', 'BES'],
  ['TUC', 'COR'],
];

/** "Oitavas de Clássico", "Quartas de final", "Semifinal", "Final" (uma Partida da Copa). */
export const NOME_DA_ETAPA_DA_COPA: Record<EtapaDaCopa, string> = {
  CLASSICO: 'Fase do Clássico',
  REPESCAGEM: 'Repescagem',
  OITAVAS: 'Oitavas de Clássico',
  QUARTAS: 'Quartas de final',
  SEMIFINAL: 'Semifinal',
  FINAL: 'Final',
};

/** O dia inteiro da Copa, para o calendário e o Resumo. */
export function nomeDaRodadaDaCopa(numero: number, comVinte = false): string {
  if (numero === RODADA_DA_COPA.OITAVAS) return comVinte ? 'Copa: Fase do Clássico' : 'Copa: Oitavas de Clássico';
  if (numero === RODADA_DA_ETAPA_DE_20.REPESCAGEM) return 'Copa: Repescagem';
  if (numero === RODADA_DA_ETAPA_DE_20.QUARTAS) return 'Copa: Quartas de final';
  if (numero === RODADA_DA_ETAPA_DE_20.SEMIFINAL) return 'Copa: Semifinais';
  if (numero === RODADA_DA_COPA.QUARTAS_E_SEMIS) return 'Copa: Quartas e Semifinais';
  return 'Copa: Final';
}

/**
 * Quem manda o jogo da Copa: o Time da Série A; entre Times da mesma Série, o primeiro da chave
 * (nas Oitavas, o fundador do Clássico).
 */
export function mandanteDaCopa(a: TimeId, b: TimeId, serieDe: (t: TimeId) => 'A' | 'B'): readonly [TimeId, TimeId] {
  return serieDe(b) === 'A' && serieDe(a) === 'B' ? [b, a] : [a, b];
}

/**
 * A próxima etapa a partir dos vencedores da anterior, na ordem da chave: 1º × 2º, 3º × 4º...
 * (a chave é fixa desde as Oitavas, então já dá para mostrá-la inteira).
 */
export function proximaEtapa(vencedores: readonly TimeId[]): (readonly [TimeId, TimeId])[] {
  const jogos: (readonly [TimeId, TimeId])[] = [];
  for (let i = 0; i + 1 < vencedores.length; i += 2) jogos.push([vencedores[i]!, vencedores[i + 1]!]);
  return jogos;
}

export const ETAPA_SEGUINTE: Partial<Record<EtapaDaCopa, EtapaDaCopa>> = { OITAVAS: 'QUARTAS', QUARTAS: 'SEMIFINAL', SEMIFINAL: 'FINAL', CLASSICO: 'REPESCAGEM', REPESCAGEM: 'QUARTAS' };

/** Um Time no Ranking da Copa (ADR-0180). */
export interface LinhaDoRankingDaCopa {
  time: TimeId;
  /** VENCEU ou CAIU na Fase do Clássico; JOGA enquanto o jogo dele não acabou. */
  situacao: 'VENCEU' | 'CAIU' | 'JOGA';
  /** Melhor e pior lugar possível entre os 10 vencedores (se vencer). null para quem caiu. */
  melhor: number | null;
  pior: number | null;
  /** Para onde vai quem vencer: certo só quando nenhum resultado muda isso. null para quem caiu. */
  destino: 'QUARTAS' | 'REPESCAGEM' | 'DEPENDE' | null;
}

/** Para onde vai o vencedor de um jogo da Copa de 20 (ADR-0182), pelo que já se sabe quando ele acaba. */
export type DestinoNaCopa = NonNullable<LinhaDoRankingDaCopa['destino']>;

/** Quantos vencedores da Fase do Clássico vão direto às Quartas. */
export const DIRETO_AS_QUARTAS = 6;

/**
 * Ranking da Copa (ADR-0180): os 20 Times na ordem que decide quem vai direto às Quartas. A ordem é
 * a da campanha na Temporada anterior: a tabela da Série A, depois a da B, e os Times que não
 * jogaram por último, na ordem dos jogos. Só até a T4 (ADR-0186). A mesma conta de `ordemDaTemporadaAnterior`, no worker.
 */
export function rankingDaCopa(tabelaAnterior: readonly TimeId[], jogos: readonly { times: readonly [TimeId, TimeId]; vencedor: TimeId | null }[]): LinhaDoRankingDaCopa[] {
  const daCopa = jogos.flatMap((j) => [...j.times]);
  const ordem = [...tabelaAnterior.filter((t) => daCopa.includes(t)), ...daCopa.filter((t) => !tabelaAnterior.includes(t))];
  const pos = (t: TimeId) => ordem.indexOf(t);
  return ordem.map((time) => {
    const meu = jogos.find((j) => j.times.includes(time))!;
    if (meu.vencedor && meu.vencedor !== time) return { time, situacao: 'CAIU', melhor: null, pior: null, destino: null };
    const naFrente = jogos.filter((j) => j !== meu).map((j) => (j.vencedor ? [j.vencedor] : j.times).map((t) => pos(t) < pos(time)));
    const melhor = 1 + naFrente.filter((f) => f.every(Boolean)).length;
    const pior = 1 + naFrente.filter((f) => f.some(Boolean)).length;
    return { time, situacao: meu.vencedor ? 'VENCEU' : 'JOGA', melhor, pior, destino: pior <= DIRETO_AS_QUARTAS ? 'QUARTAS' : melhor > DIRETO_AS_QUARTAS ? 'REPESCAGEM' : 'DEPENDE' };
  });
}

/** Da T5 em diante (ADR-0186), o Ranking da Copa sai do saldo de gols no Clássico, não da Temporada anterior. */
export const PRIMEIRA_TEMPORADA_COM_RANKING_POR_SALDO = 5;
export const rankingPorSaldoNaCopa = (numeroDaTemporada: number): boolean => numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_RANKING_POR_SALDO;

/** Um Clássico para o Ranking por saldo: gols do tempo normal (vitória nos pênaltis = saldo zero). */
export interface ClassicoDoRanking {
  times: readonly [TimeId, TimeId];
  vencedor: TimeId | null;
  gols: readonly [number, number] | null;
}

export interface LinhaDoRankingPorSaldo extends LinhaDoRankingDaCopa {
  saldo: number | null;
  gols: number | null;
  /** O lugar saiu do sorteio: empate em saldo e em gols com outro vencedor. */
  sorteio: boolean;
}

/**
 * O sorteio do Ranking por saldo: um número por Time, tirado dos placares dos 10 Clássicos. Ninguém sabe
 * antes do último jogo, e o site e o worker chegam ao mesmo resultado sem guardar nada.
 */
function numeroDoSorteio(jogos: readonly ClassicoDoRanking[], time: TimeId): number {
  const placares = jogos.flatMap((j) => j.times.map((t, k) => `${t}${j.gols?.[k] ?? '-'}`)).sort().join('|');
  let h = 2166136261;
  for (const c of `${time}#${placares}#${time}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Ranking da Copa por saldo (ADR-0186): vencedores por saldo no Clássico, depois gols marcados e
 * sorteio; em seguida quem ainda joga e, no fim, quem caiu. Com Clássico por jogar, o destino só é
 * certo quando nenhum placar muda isso.
 */
export function rankingDaCopaPorSaldo(jogos: readonly ClassicoDoRanking[]): LinhaDoRankingPorSaldo[] {
  const faltam = jogos.filter((j) => !j.vencedor).length;
  const vencedores = jogos
    .flatMap((j) => {
      if (!j.vencedor || !j.gols) return [];
      const k = j.times.indexOf(j.vencedor);
      return [{ time: j.vencedor, saldo: j.gols[k]! - j.gols[1 - k]!, gols: j.gols[k]!, numero: numeroDoSorteio(jogos, j.vencedor) }];
    })
    .sort((a, b) => b.saldo - a.saldo || b.gols - a.gols || a.numero - b.numero);
  const linhas: LinhaDoRankingPorSaldo[] = vencedores.map((v, i) => {
    const iguais = vencedores.filter((x) => x.saldo === v.saldo && x.gols === v.gols).length;
    const naFrente = vencedores.filter((x) => x.saldo > v.saldo || (x.saldo === v.saldo && x.gols > v.gols)).length;
    const melhor = faltam ? naFrente + 1 : i + 1;
    const pior = faltam ? naFrente + iguais + faltam : i + 1;
    return { time: v.time, situacao: 'VENCEU', melhor, pior, destino: pior <= DIRETO_AS_QUARTAS ? 'QUARTAS' : melhor > DIRETO_AS_QUARTAS ? 'REPESCAGEM' : 'DEPENDE', saldo: v.saldo, gols: v.gols, sorteio: !faltam && iguais > 1 };
  });
  const sem = { saldo: null, gols: null, sorteio: false };
  const jogam = jogos.filter((j) => !j.vencedor).flatMap((j) => j.times.map((time): LinhaDoRankingPorSaldo => ({ time, situacao: 'JOGA', melhor: 1, pior: jogos.length, destino: 'DEPENDE', ...sem })));
  const cairam = jogos.filter((j) => j.vencedor).map((j): LinhaDoRankingPorSaldo => ({ time: j.times.find((t) => t !== j.vencedor)!, situacao: 'CAIU', melhor: null, pior: null, destino: null, ...sem }));
  return [...linhas, ...jogam, ...cairam];
}
