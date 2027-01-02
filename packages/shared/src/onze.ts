/**
 * Onze em campo na T4 (ADR-0148): Posições, Habilidades, pesos do OVR, Formações e Limite por
 * Posição. Regras puras. Até a T3 nada aqui vale: elas ficam ao lado das regras de 7 em campo
 * até a simulação e a Escalação da T4 passarem a usá-las.
 */
import { HABILIDADE_MAX, HABILIDADE_MIN, HABILIDADES, registrarOvrDaT4, type HabilidadeId, type Habilidades } from './habilidades.js';
import type { ESPECIALIZACOES, Posicao, PosicaoAteT3 } from './index.js';

/** A primeira Temporada com 11 em campo. */
export const TEMPORADA_DO_ONZE = 4;
export const onzeEmCampo = (temporada: number): boolean => temporada >= TEMPORADA_DO_ONZE;
/** Jogada em passos (ADR-0214): da T5 em diante, em toda Partida de onze (Liga, Copa e Amistoso). */
export const TEMPORADA_DA_JOGADA_EM_PASSOS = 5;
export const temJogadaEmPassos = (temporada: number): boolean => temporada >= TEMPORADA_DA_JOGADA_EM_PASSOS;

// ── Posições ───────────────────────────────────────────────────────────────────────────────
export const POSICOES_NOVAS_T4 = ['LAT', 'VOL', 'PON'] as const;
export type PosicaoNovaT4 = (typeof POSICOES_NOVAS_T4)[number];
/** As 7 Posições da T4, na ordem da Escalação (de trás para a frente). */
export const POSICOES_T4 = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as const;
export type PosicaoT4 = (typeof POSICOES_T4)[number];

export const NOME_DA_POSICAO_T4: Readonly<Record<PosicaoT4, string>> = {
  GOL: 'goleiro', ZAG: 'zagueiro', LAT: 'lateral', VOL: 'volante', MEI: 'meia', PON: 'ponta', ATA: 'atacante',
};

/** Apelido na Seleção da Rodada (ADR-0041 e ADR-0148). */
export const APELIDO_DA_SELECAO_T4: Readonly<Record<PosicaoT4, string>> = {
  GOL: 'Muralha', ZAG: 'Carrapato', LAT: 'Motorzinho', VOL: 'Cão de Guarda', MEI: 'Garçom', PON: 'Liso', ATA: 'Matador',
};

// ── Habilidades ────────────────────────────────────────────────────────────────────────────
export const HABILIDADES_NOVAS_T4 = ['CRU', 'VEL', 'MAR'] as const;
export type HabilidadeNovaT4 = (typeof HABILIDADES_NOVAS_T4)[number];
export const HABILIDADES_T4 = [...HABILIDADES, ...HABILIDADES_NOVAS_T4] as const;
export type HabilidadeT4 = HabilidadeId | HabilidadeNovaT4;
export type HabilidadesT4 = Record<HabilidadeT4, number>;

export const NOME_DA_HABILIDADE_T4: Readonly<Record<HabilidadeT4, string>> = {
  FIN: 'Finalização', PAS: 'Passe', DRI: 'Drible', DEF: 'Defesa', GOL: 'Goleiro', CRU: 'Cruzamento', VEL: 'Velocidade', MAR: 'Marcação',
};

/**
 * Pesos do OVR na T4 (somam 1). As 8 Habilidades contam em todas as Posições (ADR-0173; antes,
 * ADR-0148, só as da Posição).
 */
export const PESOS_OVR_T4: Readonly<Record<PosicaoT4, Readonly<HabilidadesT4>>> = {
  GOL: { GOL: 0.83, PAS: 0.07, DEF: 0.04, VEL: 0.02, DRI: 0.01, FIN: 0.01, CRU: 0.01, MAR: 0.01 },
  ZAG: { DEF: 0.45, MAR: 0.23, PAS: 0.1, VEL: 0.1, FIN: 0.05, DRI: 0.04, CRU: 0.02, GOL: 0.01 },
  LAT: { VEL: 0.27, CRU: 0.27, DEF: 0.22, PAS: 0.13, MAR: 0.06, DRI: 0.03, FIN: 0.01, GOL: 0.01 },
  VOL: { MAR: 0.35, PAS: 0.27, DEF: 0.18, DRI: 0.1, VEL: 0.05, FIN: 0.03, CRU: 0.01, GOL: 0.01 },
  MEI: { PAS: 0.4, DRI: 0.19, FIN: 0.14, MAR: 0.1, VEL: 0.1, CRU: 0.04, DEF: 0.02, GOL: 0.01 },
  PON: { VEL: 0.27, DRI: 0.27, CRU: 0.18, FIN: 0.18, PAS: 0.06, MAR: 0.02, DEF: 0.01, GOL: 0.01 },
  ATA: { FIN: 0.5, DRI: 0.19, VEL: 0.14, PAS: 0.1, CRU: 0.03, DEF: 0.02, MAR: 0.01, GOL: 0.01 },
};

/** A Habilidade principal (no empate de peso, a que dá cara à Posição). */
export const PRINCIPAL_T4: Readonly<Record<PosicaoT4, HabilidadeT4>> = {
  GOL: 'GOL', ZAG: 'DEF', LAT: 'CRU', VOL: 'MAR', MEI: 'PAS', PON: 'DRI', ATA: 'FIN',
};

/** Quanto cada Habilidade fica acima ou abaixo do OVR num Jogador típico da Posição na T4. */
export const PERFIL_T4: Readonly<Record<PosicaoT4, HabilidadesT4>> = {
  GOL: { GOL: 2, PAS: -14, DRI: -30, DEF: -25, FIN: -35, CRU: -30, VEL: -20, MAR: -25 },
  ZAG: { DEF: 3, MAR: 1, PAS: -8, VEL: -6, DRI: -14, FIN: -16, CRU: -18, GOL: -35 },
  LAT: { CRU: 2, VEL: 2, DEF: -2, PAS: -4, DRI: -6, MAR: -8, FIN: -16, GOL: -35 },
  VOL: { MAR: 3, PAS: 0, DEF: -2, DRI: -8, VEL: -8, FIN: -14, CRU: -16, GOL: -35 },
  MEI: { PAS: 4, DRI: 0, FIN: -6, MAR: -6, VEL: -4, DEF: -6, CRU: -8, GOL: -35 },
  PON: { DRI: 2, VEL: 2, CRU: -2, FIN: -3, PAS: -6, MAR: -18, DEF: -20, GOL: -35 },
  ATA: { FIN: 4, DRI: 0, VEL: -2, PAS: -6, CRU: -12, MAR: -18, DEF: -18, GOL: -35 },
};

const limitar = (x: number) => Math.min(HABILIDADE_MAX, Math.max(HABILIDADE_MIN, x));
const umaCasa = (x: number) => Math.round(x * 10) / 10;

export function ovrExatoT4(posicao: PosicaoT4, h: HabilidadesT4): number {
  let soma = 0;
  for (const [hab, peso] of Object.entries(PESOS_OVR_T4[posicao]) as [HabilidadeT4, number][]) soma += h[hab] * peso;
  return soma;
}

export const ovrT4 = (posicao: PosicaoT4, h: HabilidadesT4): number => Math.round(ovrExatoT4(posicao, h));
registrarOvrDaT4((posicao, h) => ovrExatoT4(posicao as PosicaoT4, h as HabilidadesT4));

/** Habilidades de um Jogador com esse OVR na Posição da T4 (novato ou Jogador da Base). */
export function habilidadesDoPerfilT4(posicao: PosicaoT4, ovr: number, ruido?: Partial<HabilidadesT4>): HabilidadesT4 {
  const h = {} as HabilidadesT4;
  for (const hab of HABILIDADES_T4) h[hab] = limitar(umaCasa(ovr + PERFIL_T4[posicao][hab] + (ruido?.[hab] ?? 0) * 3));
  const principal = PRINCIPAL_T4[posicao];
  const peso = PESOS_OVR_T4[posicao][principal]!;
  for (let i = 0; i < 4; i++) {
    const falta = ovr - ovrExatoT4(posicao, h);
    if (Math.abs(falta) < 0.05) break;
    h[principal] = limitar(umaCasa(h[principal] + falta / peso));
  }
  return h;
}

/**
 * A virada para a T4 de quem já joga (ADR-0148 e ADR-0173): as três Habilidades novas nascem
 * pelo perfil da Posição e a diferença para o OVR exato continuar `ovrAntes` (o da T3) entra por
 * igual: em todas quando falta, só nas novas quando sobra.
 */
export function habilidadesNaViradaT4(posicao: Posicao, h: Habilidades, ovrAntes: number): HabilidadesT4 {
  const depois = { ...h } as HabilidadesT4;
  for (const hab of HABILIDADES_NOVAS_T4) depois[hab] = limitar(umaCasa(ovrAntes + PERFIL_T4[posicao][hab]));
  for (let i = 0; i < 30; i++) {
    const falta = ovrAntes - ovrExatoT4(posicao, depois);
    if (Math.abs(falta) < 0.05) break;
    // Para subir, soma em todas (ADR-0173); para descer, só nas novas: ninguém perde o que tinha.
    const livres = (falta > 0 ? HABILIDADES_T4 : HABILIDADES_NOVAS_T4).filter((hab) => (falta > 0 ? depois[hab] < HABILIDADE_MAX : depois[hab] > HABILIDADE_MIN));
    const pesoLivre = livres.reduce((soma, hab) => soma + PESOS_OVR_T4[posicao][hab], 0);
    if (!pesoLivre) break;
    for (const hab of livres) depois[hab] = limitar(umaCasa(depois[hab] + falta / pesoLivre));
  }
  return depois;
}

/**
 * OVR à mão na T4 (ADR-0079 e ADR-0148): as 8 Habilidades na mesma proporção, para o OVR
 * (arredondado) dar `alvo`. O ajuste fino fica na principal da Posição; no teto ou piso dela,
 * as que pesam no OVR e ainda têm espaço completam por igual.
 */
export function habilidadesComOvrT4(posicao: PosicaoT4, h: HabilidadesT4, alvo: number): HabilidadesT4 {
  if (!Number.isInteger(alvo) || alvo < HABILIDADE_MIN || alvo > HABILIDADE_MAX) throw new Error(`OVR ${alvo} inválido: use um número inteiro de ${HABILIDADE_MIN} a ${HABILIDADE_MAX}.`);
  const atual = ovrExatoT4(posicao, h);
  const fator = atual > 0 ? alvo / atual : 1;
  const depois = {} as HabilidadesT4;
  for (const hab of HABILIDADES_T4) depois[hab] = limitar(umaCasa(h[hab] * fator));
  const principal = PRINCIPAL_T4[posicao];
  const peso = PESOS_OVR_T4[posicao][principal]!;
  for (let i = 0; i < 6 && ovrT4(posicao, depois) !== alvo; i++) depois[principal] = limitar(umaCasa(depois[principal] + (alvo - ovrExatoT4(posicao, depois)) / peso));
  for (let i = 0; i < 30 && ovrT4(posicao, depois) !== alvo; i++) {
    const falta = alvo - ovrExatoT4(posicao, depois);
    const livres = (Object.entries(PESOS_OVR_T4[posicao]) as [HabilidadeT4, number][]).filter(([hab]) => (falta > 0 ? depois[hab] < HABILIDADE_MAX : depois[hab] > HABILIDADE_MIN));
    const pesoLivre = livres.reduce((x, [, p]) => x + p, 0);
    if (!pesoLivre) break;
    for (const [hab] of livres) depois[hab] = limitar(umaCasa(depois[hab] + falta / pesoLivre + Math.sign(falta) * 0.05));
  }
  if (ovrT4(posicao, depois) !== alvo) throw new Error(`Não dá para chegar no OVR ${alvo} com Habilidades entre ${HABILIDADE_MIN} e ${HABILIDADE_MAX}.`);
  return depois;
}

// ── Formações ──────────────────────────────────────────────────────────────────────────────
export const FORMACOES_T4 = ['4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2'] as const;
/** As 4 Formações pedidas no Mural de ideias, a partir da T5 (ADR-0212). */
export const FORMACOES_NOVAS_T5 = ['4-3-3 (2)', '3-4-3', '5-4-1', '4-2-4'] as const;
/**
 * O 4-4-2 da T5 (ADR-0212): dois volantes no meio, como no futebol de verdade, no lugar dos dois
 * meias da T4. Por dentro é outra Formação; na tela continua "4-4-2" (`nomeDaFormacaoT4`).
 */
export const QUATRO_QUATRO_DOIS_T5 = '4-4-2 (T5)' as const;
/** As 10 Formações com que a T5 estreou (Reels de novidades): o 4-4-2 dela, as outras 5 da T4 e as 4 novas. */
export const FORMACOES_DA_ESTREIA_DA_T5 = [QUATRO_QUATRO_DOIS_T5, '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2', ...FORMACOES_NOVAS_T5] as const;
/** As 6 Formações que entraram com a T5 em andamento (ADR-0243). */
export const FORMACOES_DO_MEIO_DA_T5 = ['4-3-2-1', '4-2-1-3', '3-4-2-1', '4-4-1-1', '4-2-2-2', '4-1-4-1'] as const;
/** As 15 Formações de 11 da T5. O 4-3-3 (2) saiu: as vagas flexíveis do 4-3-3 já dão os três meias (ADR-0243). */
export const FORMACOES_T5 = [QUATRO_QUATRO_DOIS_T5, '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2', '3-4-3', '5-4-1', '4-2-4', ...FORMACOES_DO_MEIO_DA_T5] as const;
/** Todas as Formações de 11 que existem (T4 e T5). */
export const FORMACOES_DO_ONZE = [...FORMACOES_T4, QUATRO_QUATRO_DOIS_T5, ...FORMACOES_NOVAS_T5, ...FORMACOES_DO_MEIO_DA_T5] as const;
/** Uma Formação de 11 (T4 em diante). Em que Temporada vale: `formacoesDoOnze`. */
export type FormacaoT4 = (typeof FORMACOES_DO_ONZE)[number];
export const PRIMEIRA_TEMPORADA_COM_FORMACOES_NOVAS = 5;
/** As Formações de 11 que o Técnico pode escolher na Temporada. */
export const formacoesDoOnze = (numeroDaTemporada: number): readonly FormacaoT4[] =>
  numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_FORMACOES_NOVAS ? FORMACOES_T5 : FORMACOES_T4;
/** A Formação de quem não escolheu: o 4-4-2 da Temporada. */
export const formacaoPadraoDoOnze = (numeroDaTemporada: number): FormacaoT4 =>
  numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_FORMACOES_NOVAS ? QUATRO_QUATRO_DOIS_T5 : FORMACAO_PADRAO_T4;
/** O nome que aparece para as pessoas (o 4-4-2 da T5 é "4-4-2"). */
export const nomeDaFormacaoT4 = (f: FormacaoT4): string => (f === QUATRO_QUATRO_DOIS_T5 ? '4-4-2' : f);
/** A Formação é de 11 e vale na Temporada? */
export const formacaoValeNaTemporada = (f: unknown, numeroDaTemporada: number): f is FormacaoT4 =>
  typeof f === 'string' && (formacoesDoOnze(numeroDaTemporada) as readonly string[]).includes(f);
/** A Formação que vale para uma escolha guardada: ela mesma, o 4-3-3 para quem tinha o 4-3-3 (2), ou a padrão. */
export const formacaoNaTemporada = (f: unknown, numeroDaTemporada: number): FormacaoT4 =>
  formacaoValeNaTemporada(f, numeroDaTemporada) ? f
  : f === '4-3-3 (2)' && formacaoValeNaTemporada('4-3-3', numeroDaTemporada) && temVagaFlexivel(numeroDaTemporada) ? '4-3-3'
  : formacaoPadraoDoOnze(numeroDaTemporada);
export const FORMACAO_PADRAO_T4: FormacaoT4 = '4-4-2';

/** Vagas de cada Posição em cada Formação da T4 (11 com o goleiro). */
export const VAGAS_DA_FORMACAO_T4: Readonly<Record<FormacaoT4, Readonly<Record<PosicaoT4, number>>>> = {
  '4-4-2': { GOL: 1, ZAG: 2, LAT: 2, VOL: 0, MEI: 2, PON: 2, ATA: 2 },
  '4-3-3': { GOL: 1, ZAG: 2, LAT: 2, VOL: 1, MEI: 2, PON: 2, ATA: 1 },
  '3-5-2': { GOL: 1, ZAG: 3, LAT: 2, VOL: 1, MEI: 2, PON: 0, ATA: 2 },
  '4-2-3-1': { GOL: 1, ZAG: 2, LAT: 2, VOL: 2, MEI: 1, PON: 2, ATA: 1 },
  '5-3-2': { GOL: 1, ZAG: 3, LAT: 2, VOL: 2, MEI: 1, PON: 0, ATA: 2 },
  '4-1-2-1-2': { GOL: 1, ZAG: 2, LAT: 2, VOL: 1, MEI: 3, PON: 0, ATA: 2 },
  '4-3-3 (2)': { GOL: 1, ZAG: 2, LAT: 2, VOL: 0, MEI: 3, PON: 2, ATA: 1 },
  '4-4-2 (T5)': { GOL: 1, ZAG: 2, LAT: 2, VOL: 2, MEI: 0, PON: 2, ATA: 2 },
  '3-4-3': { GOL: 1, ZAG: 3, LAT: 2, VOL: 0, MEI: 2, PON: 2, ATA: 1 },
  '5-4-1': { GOL: 1, ZAG: 3, LAT: 2, VOL: 0, MEI: 2, PON: 2, ATA: 1 },
  '4-2-4': { GOL: 1, ZAG: 2, LAT: 2, VOL: 1, MEI: 1, PON: 2, ATA: 2 },
  '4-3-2-1': { GOL: 1, ZAG: 2, LAT: 2, VOL: 1, MEI: 4, PON: 0, ATA: 1 },
  '4-2-1-3': { GOL: 1, ZAG: 2, LAT: 2, VOL: 2, MEI: 1, PON: 2, ATA: 1 },
  '3-4-2-1': { GOL: 1, ZAG: 3, LAT: 2, VOL: 2, MEI: 2, PON: 0, ATA: 1 },
  '4-4-1-1': { GOL: 1, ZAG: 2, LAT: 2, VOL: 0, MEI: 3, PON: 2, ATA: 1 },
  '4-2-2-2': { GOL: 1, ZAG: 2, LAT: 2, VOL: 2, MEI: 2, PON: 0, ATA: 2 },
  '4-1-4-1': { GOL: 1, ZAG: 2, LAT: 2, VOL: 1, MEI: 2, PON: 2, ATA: 1 },
};

/** Formação de 11 conhecida (de qualquer Temporada). Para saber se vale na Temporada: `formacaoValeNaTemporada`. */
export const ehFormacaoT4 = (x: unknown): x is FormacaoT4 => typeof x === 'string' && (FORMACOES_DO_ONZE as readonly string[]).includes(x);

/** As Posições de uma Formação da T4, na ordem da Escalação. */
export function posicoesDaFormacaoT4(f: FormacaoT4): PosicaoT4[] {
  const v = VAGAS_DA_FORMACAO_T4[f];
  return POSICOES_T4.flatMap((p) => Array<PosicaoT4>(v[p]).fill(p));
}

/** As três Jogadas da Formação reaproveitadas (ADR-0044); as outras Formações ficam sem. */
export const JOGADA_DA_FORMACAO_T4: Readonly<Record<FormacaoT4, 'TABELA' | 'COBERTURA' | 'LIGACAO_DIRETA' | null>> = {
  '4-4-2': null,
  '4-3-3': null,
  '3-5-2': 'LIGACAO_DIRETA',
  '4-2-3-1': null,
  '5-3-2': 'COBERTURA',
  '4-1-2-1-2': 'TABELA',
  '4-4-2 (T5)': null,
  '4-3-3 (2)': null,
  '3-4-3': null,
  '5-4-1': null,
  '4-2-4': null,
  '4-3-2-1': null,
  '4-2-1-3': null,
  '3-4-2-1': null,
  '4-4-1-1': null,
  '4-2-2-2': null,
  '4-1-4-1': null,
};

// ── Jogadas da T5 (ADR-0212) ─────────────────────────────────────────────────────────────
/**
 * Da T5 em diante, cada Formação tem a sua Jogada, que mexe de verdade no lance (na T4, a Tabela
 * e a Ligação direta só mudavam a rota, e a Cobertura não fazia nada no jogo de 11).
 */
export const JOGADAS_T5 = ['BOLA_NA_AREA', 'UM_CONTRA_UM', 'LIGACAO_DIRETA', 'ENFIADA', 'COBERTURA', 'TABELA', 'CHEGADA', 'JOGO_DE_ALA', 'CONTRAGOLPE', 'BLITZ'] as const;
export type JogadaT5 = (typeof JOGADAS_T5)[number];
export const NOME_DA_JOGADA_T5: Readonly<Record<JogadaT5, string>> = {
  BOLA_NA_AREA: 'Bola na área',
  UM_CONTRA_UM: 'Um contra um',
  LIGACAO_DIRETA: 'Ligação direta',
  ENFIADA: 'Enfiada',
  COBERTURA: 'Cobertura',
  TABELA: 'Tabela',
  CHEGADA: 'Chegada',
  JOGO_DE_ALA: 'Jogo de ala',
  CONTRAGOLPE: 'Contragolpe',
  BLITZ: 'Blitz',
};
/** A Jogada de cada Formação na T5. O 4-4-2 da T4 não joga a T5. */
export const JOGADA_DA_FORMACAO_T5: Readonly<Record<FormacaoT4, JogadaT5 | null>> = {
  '4-4-2': null,
  '4-4-2 (T5)': 'BOLA_NA_AREA',
  '4-3-3': 'UM_CONTRA_UM',
  '3-5-2': 'LIGACAO_DIRETA',
  '4-2-3-1': 'ENFIADA',
  '5-3-2': 'COBERTURA',
  '4-1-2-1-2': 'TABELA',
  '4-3-3 (2)': 'CHEGADA',
  '3-4-3': 'JOGO_DE_ALA',
  '5-4-1': 'CONTRAGOLPE',
  '4-2-4': 'BLITZ',
  // As do ADR-0243 usam as Jogadas que já existem, a que combina com o desenho.
  '4-3-2-1': 'TABELA',
  '4-2-1-3': 'UM_CONTRA_UM',
  '3-4-2-1': 'JOGO_DE_ALA',
  '4-4-1-1': 'ENFIADA',
  '4-2-2-2': 'CHEGADA',
  '4-1-4-1': 'CONTRAGOLPE',
};
/** O que a Jogada faz, em uma linha (site e Reels de novidades). */
export const DESCRICAO_DA_JOGADA_T5: Readonly<Record<JogadaT5, string>> = {
  BOLA_NA_AREA: 'Os pontas cruzam e a dupla de ataque ganha mais pelo alto.',
  UM_CONTRA_UM: 'O ponta parte para cima do lateral e corta para dentro mais vezes.',
  LIGACAO_DIRETA: 'O zagueiro lança direto e o passe longo chega mais.',
  ENFIADA: 'O meia enfia a bola para o atacante sozinho.',
  COBERTURA: 'Quando o atacante passa, o 3º zagueiro chega na cobertura.',
  TABELA: 'Os meias tabelam e a criação pelo meio sai mais fácil.',
  CHEGADA: 'Um meia infiltra na área para finalizar.',
  JOGO_DE_ALA: 'O lateral vira ala, corre o corredor e cruza.',
  CONTRAGOLPE: 'Rouba atrás e sai rápido: o rival recompõe com mais dificuldade.',
  BLITZ: 'Pressiona a saída e rouba mais bolas no campo de ataque, mas deixa espaço atrás.',
};

/** O que cada Formação da T4 faz, em uma linha (seletor do Capitão no site). */
export const DESCRICAO_DA_FORMACAO_T4: Readonly<Record<FormacaoT4, { nome: string; jogada: string | null; linha: string }>> = {
  '4-4-2': { nome: '4-4-2', jogada: null, linha: 'Clássica: dois meias, dois pontas e dupla de ataque. Sem volante.' },
  '4-3-3': { nome: '4-3-3', jogada: null, linha: 'Ataque aberto: um volante guarda o meio, dois pontas e um centroavante.' },
  '3-5-2': { nome: '3-5-2', jogada: 'Ligação direta', linha: 'Três zagueiros e laterais de ala; o zagueiro lança direto para a dupla de ataque.' },
  '4-2-3-1': { nome: '4-2-3-1', jogada: null, linha: 'Dois volantes protegem a defesa; um meia e dois pontas apoiam o atacante sozinho.' },
  '5-3-2': { nome: '5-3-2', jogada: 'Cobertura', linha: 'Defesa forte: o 3º zagueiro faz a Cobertura, com 2 volantes e 1 meia; o ataque perde força.' },
  '4-1-2-1-2': { nome: '4-1-2-1-2', jogada: 'Tabela', linha: 'Losango: um volante, três meias que tabelam e dupla de ataque; sem pontas, o jogo é pelo meio.' },
  '4-3-3 (2)': { nome: '4-3-3 (2)', jogada: null, linha: 'O 4-3-3 ofensivo: três meias no lugar do volante, dois pontas e um centroavante.' },
  '4-4-2 (T5)': { nome: '4-4-2', jogada: null, linha: 'Clássica: dois volantes, dois pontas e dupla de ataque.' },
  '3-4-3': { nome: '3-4-3', jogada: null, linha: 'Três zagueiros, laterais de ala, dois meias e um trio de ataque com dois pontas.' },
  '5-4-1': { nome: '5-4-1', jogada: null, linha: 'Retranca: cinco atrás e dois meias; os pontas puxam o contra-ataque do atacante sozinho.' },
  '4-2-4': { nome: '4-2-4', jogada: null, linha: 'Tudo ao ataque: só um volante e um meia, dois pontas e dupla de ataque.' },
  '4-3-2-1': { nome: '4-3-2-1', jogada: null, linha: 'Árvore de Natal: um volante e quatro meias que tabelam até o atacante sozinho; sem pontas.' },
  '4-2-1-3': { nome: '4-2-1-3', jogada: null, linha: 'Dois volantes seguram o meio, um meia arma e um trio de ataque fica aberto lá na frente.' },
  '3-4-2-1': { nome: '3-4-2-1', jogada: null, linha: 'Três zagueiros, laterais de ala, dois volantes e dois meias atrás do atacante sozinho.' },
  '4-4-1-1': { nome: '4-4-1-1', jogada: null, linha: 'Duas linhas de quatro e um meia solto atrás do atacante sozinho. Sem volante.' },
  '4-2-2-2': { nome: '4-2-2-2', jogada: null, linha: 'Dois volantes, dois meias que chegam na área e dupla de ataque; sem pontas.' },
  '4-1-4-1': { nome: '4-1-4-1', jogada: null, linha: 'Um volante na frente da zaga, dois meias e dois pontas na mesma linha e um atacante sozinho.' },
};

// ── Desenho no campo ───────────────────────────────────────────────────────────────────────
/**
 * As linhas de cada Formação, de trás para a frente, com as Posições da esquerda para a direita
 * de quem ataca (sem o goleiro). O número de cada linha é o da Formação: o 4-4-2 tem 4 atrás, 4
 * no meio (2 meias e 2 pontas) e 2 na frente; na 3-5-2 os laterais viram alas e entram na linha
 * do meio; no 4-2-3-1 os pontas ficam na linha do meia, e no 4-1-2-1-2 o 3º meia fica à frente.
 */
export const LINHAS_DA_FORMACAO_T4: Readonly<Record<FormacaoT4, readonly (readonly PosicaoT4[])[]>> = {
  '4-4-2': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['PON', 'MEI', 'MEI', 'PON'], ['ATA', 'ATA']],
  '4-3-3': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['MEI', 'VOL', 'MEI'], ['PON', 'ATA', 'PON']],
  '3-5-2': [['ZAG', 'ZAG', 'ZAG'], ['LAT', 'MEI', 'VOL', 'MEI', 'LAT'], ['ATA', 'ATA']],
  '4-2-3-1': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['VOL', 'VOL'], ['PON', 'MEI', 'PON'], ['ATA']],
  '5-3-2': [['LAT', 'ZAG', 'ZAG', 'ZAG', 'LAT'], ['VOL', 'MEI', 'VOL'], ['ATA', 'ATA']],
  '4-1-2-1-2': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['VOL'], ['MEI', 'MEI'], ['MEI'], ['ATA', 'ATA']],
  '4-3-3 (2)': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['MEI', 'MEI', 'MEI'], ['PON', 'ATA', 'PON']],
  '4-4-2 (T5)': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['PON', 'VOL', 'VOL', 'PON'], ['ATA', 'ATA']],
  '3-4-3': [['ZAG', 'ZAG', 'ZAG'], ['LAT', 'MEI', 'MEI', 'LAT'], ['PON', 'ATA', 'PON']],
  '5-4-1': [['LAT', 'ZAG', 'ZAG', 'ZAG', 'LAT'], ['PON', 'MEI', 'MEI', 'PON'], ['ATA']],
  '4-2-4': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['VOL', 'MEI'], ['PON', 'ATA', 'ATA', 'PON']],
  '4-3-2-1': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['MEI', 'VOL', 'MEI'], ['MEI', 'MEI'], ['ATA']],
  '4-2-1-3': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['VOL', 'VOL'], ['MEI'], ['PON', 'ATA', 'PON']],
  '3-4-2-1': [['ZAG', 'ZAG', 'ZAG'], ['LAT', 'VOL', 'VOL', 'LAT'], ['MEI', 'MEI'], ['ATA']],
  '4-4-1-1': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['PON', 'MEI', 'MEI', 'PON'], ['MEI'], ['ATA']],
  '4-2-2-2': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['VOL', 'VOL'], ['MEI', 'MEI'], ['ATA', 'ATA']],
  '4-1-4-1': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['VOL'], ['PON', 'MEI', 'MEI', 'PON'], ['ATA']],
};
/** O desenho com que o 3-4-3 e o 5-4-1 estrearam na T5, para os jogos e o Reels de antes do ADR-0243. */
export const LINHAS_DA_ESTREIA_DA_T5: Readonly<Partial<Record<FormacaoT4, readonly (readonly PosicaoT4[])[]>>> = {
  '3-4-3': [['ZAG', 'ZAG', 'ZAG'], ['LAT', 'VOL', 'MEI', 'LAT'], ['PON', 'ATA', 'PON']],
  '5-4-1': [['LAT', 'ZAG', 'ZAG', 'ZAG', 'LAT'], ['PON', 'VOL', 'VOL', 'PON'], ['ATA']],
};

/** Uma vaga desenhada: `x` de 0 (esquerda de quem ataca) a 1; `y` de 0 (linha da frente) a 1 (linha de trás). */
export interface VagaDesenhadaT4 {
  posicao: PosicaoT4;
  x: number;
  y: number;
}

const BORDA_T4 = new Set<PosicaoT4>(['LAT', 'PON']);
const XS_DO_MEIO: Readonly<Record<number, readonly number[]>> = { 1: [0.5], 2: [0.36, 0.64], 3: [0.25, 0.5, 0.75] };
const XS_DO_MEIO_COM_ALAS: Readonly<Record<number, readonly number[]>> = { 1: [0.5], 2: [0.36, 0.64], 3: [0.3, 0.5, 0.7] };
export const X_DA_BORDA_T4 = [0.12, 0.88] as const;

/** x de cada vaga de uma linha: laterais, alas e pontas nas beiradas, o resto dividindo o meio. */
function xsDaLinha(linha: readonly PosicaoT4[]): number[] {
  const ala = linha.length >= 3 && BORDA_T4.has(linha[0]!) && BORDA_T4.has(linha[linha.length - 1]!);
  const meio = ala ? linha.slice(1, -1) : linha;
  const xs = (ala ? XS_DO_MEIO_COM_ALAS : XS_DO_MEIO)[meio.length] ?? meio.map((_, i) => 0.2 + (0.6 * i) / Math.max(1, meio.length - 1));
  return ala ? [X_DA_BORDA_T4[0], ...xs, X_DA_BORDA_T4[1]] : [...xs];
}

/**
 * O desenho de uma Formação da T4 (sem o goleiro, que cada tela põe no gol dele). Cada tela
 * troca `y` pelo seu campo. Dentro de uma linha o volante fica um pouco mais atrás dos meias e o
 * zagueiro do meio, numa defesa de 3, um pouco mais atrás dos outros.
 */
export const desenhoDaFormacaoT4 = (f: FormacaoT4): VagaDesenhadaT4[] => desenharLinhas(LINHAS_DA_FORMACAO_T4[f]);

/** `molde`: as linhas da Formação sem variação; o lugar no campo é o delas (um meia aberto fica na beirada). */
function desenharLinhas(linhas: readonly (readonly PosicaoT4[])[], molde = linhas): VagaDesenhadaT4[] {
  const passo = linhas.length > 1 ? 1 / (linhas.length - 1) : 1;
  return linhas.flatMap((linha, i) => {
    const xs = xsDaLinha(molde[i]!);
    const ehDefesaDeTres = i === 0 && linha.filter((p) => p === 'ZAG').length === 3;
    return linha.map((posicao, k) => {
      // Linha de 5: o 2º e o 4º um pouco à frente, para os nomes não se encostarem.
      const recuo = posicao === 'VOL' && linha.some((p) => p !== 'VOL') ? 0.4 : ehDefesaDeTres && k === Math.floor(linha.length / 2) ? 0.25 : linha.length === 5 && (k === 1 || k === 3) ? -0.5 : 0;
      return { posicao, x: xs[k]!, y: 1 - i * passo + recuo * passo * 0.5 };
    });
  });
}

const quantasDe = (ps: readonly string[], p: string): number => ps.filter((x) => x === p).length;

/** A Formação que tem exatamente estas Posições (goleiro incluso), ou null se nenhuma tem. Com as mesmas vagas em duas, a mais antiga. */
export function formacaoDasPosicoesT4(posicoes: readonly string[]): FormacaoT4 | null {
  return FORMACOES_DO_ONZE.find((f) => POSICOES_T4.every((p) => quantasDe(posicoes, p) === VAGAS_DA_FORMACAO_T4[f][p])) ?? null;
}

// ── Vaga flexível (ADR-0243) ───────────────────────────────────────────────────────────────
/** Faltando gente na Posição `vaga`, até `maximo` lugares dela aceitam quem é da `aceita`, na própria Posição. */
export interface VagaFlexivel {
  vaga: PosicaoT4;
  aceita: PosicaoT4;
  maximo: number;
}
export const VAGAS_FLEXIVEIS_T5: Readonly<Partial<Record<FormacaoT4, readonly VagaFlexivel[]>>> = {
  '4-4-2 (T5)': [{ vaga: 'VOL', aceita: 'MEI', maximo: 2 }, { vaga: 'PON', aceita: 'MEI', maximo: 2 }],
  '4-3-3': [{ vaga: 'MEI', aceita: 'VOL', maximo: 2 }, { vaga: 'VOL', aceita: 'MEI', maximo: 1 }],
  '3-5-2': [{ vaga: 'LAT', aceita: 'PON', maximo: 2 }, { vaga: 'MEI', aceita: 'VOL', maximo: 2 }, { vaga: 'VOL', aceita: 'MEI', maximo: 1 }, { vaga: 'LAT', aceita: 'MEI', maximo: 2 }],
  '4-2-3-1': [{ vaga: 'PON', aceita: 'MEI', maximo: 2 }, { vaga: 'VOL', aceita: 'MEI', maximo: 2 }],
  '5-3-2': [{ vaga: 'VOL', aceita: 'MEI', maximo: 2 }, { vaga: 'MEI', aceita: 'VOL', maximo: 1 }],
  '4-1-2-1-2': [{ vaga: 'MEI', aceita: 'VOL', maximo: 2 }],
  '3-4-3': [{ vaga: 'LAT', aceita: 'PON', maximo: 2 }, { vaga: 'LAT', aceita: 'MEI', maximo: 2 }, { vaga: 'MEI', aceita: 'VOL', maximo: 2 }],
  '5-4-1': [{ vaga: 'MEI', aceita: 'VOL', maximo: 1 }, { vaga: 'PON', aceita: 'MEI', maximo: 2 }],
  '4-2-4': [{ vaga: 'VOL', aceita: 'MEI', maximo: 1 }, { vaga: 'MEI', aceita: 'VOL', maximo: 1 }],
  '4-3-2-1': [{ vaga: 'VOL', aceita: 'MEI', maximo: 1 }, { vaga: 'MEI', aceita: 'VOL', maximo: 2 }],
  '4-2-1-3': [{ vaga: 'VOL', aceita: 'MEI', maximo: 2 }],
  '3-4-2-1': [{ vaga: 'LAT', aceita: 'PON', maximo: 2 }, { vaga: 'VOL', aceita: 'MEI', maximo: 2 }, { vaga: 'LAT', aceita: 'MEI', maximo: 2 }],
  '4-4-1-1': [{ vaga: 'MEI', aceita: 'VOL', maximo: 2 }, { vaga: 'PON', aceita: 'MEI', maximo: 2 }, { vaga: 'PON', aceita: 'LAT', maximo: 2 }],
  '4-2-2-2': [{ vaga: 'VOL', aceita: 'MEI', maximo: 2 }],
  '4-1-4-1': [{ vaga: 'VOL', aceita: 'MEI', maximo: 1 }],
};
export const temVagaFlexivel = (numeroDaTemporada: number): boolean => numeroDaTemporada >= 5;

/** Um lugar da Escalação: a Posição em que joga e, fora de posição, a de inscrição (`origem`). */
export interface LugarPreenchido<J> {
  posicao: PosicaoT4;
  jogador: J | null;
  origem?: PosicaoT4;
}

/**
 * Preenche os 11 lugares: primeiro quem é da Posição; com `flexivel` (T5), depois as alternativas da
 * Formação, na própria Posição; por fim, fora de posição (`COBERTURA_DA_VAGA_T4`). `tirar` dá o
 * próximo da fila da Posição, tirando-o dela. Sai na ordem de `POSICOES_T4`.
 */
export function preencherVagasT4<J>(formacao: FormacaoT4, tirar: (p: PosicaoT4) => J | undefined, flexivel = false): LugarPreenchido<J>[] {
  const lugares: LugarPreenchido<J>[] = posicoesDaFormacaoT4(formacao).map((posicao) => ({ posicao, jogador: tirar(posicao) ?? null }));
  for (const r of flexivel ? (VAGAS_FLEXIVEIS_T5[formacao] ?? []) : []) {
    for (const l of lugares.filter((x) => x.posicao === r.vaga && !x.jogador).slice(0, r.maximo)) {
      const j = tirar(r.aceita);
      if (!j) break;
      l.posicao = r.aceita;
      l.jogador = j;
    }
  }
  for (const l of lugares) {
    if (l.jogador) continue;
    for (const origem of COBERTURA_DA_VAGA_T4[l.posicao]) {
      const j = tirar(origem);
      if (!j) continue;
      l.jogador = j;
      l.origem = origem;
      break;
    }
  }
  return POSICOES_T4.flatMap((p) => lugares.filter((l) => l.posicao === p));
}

/**
 * As combinações possíveis das vagas flexíveis da Formação: quantas trocas de cada regra. Quem é da
 * Posição preenche a própria vaga antes, então ela nunca cede e recebe gente ao mesmo tempo.
 */
function trocasPossiveis(f: FormacaoT4): number[][] {
  const regras = VAGAS_FLEXIVEIS_T5[f] ?? [];
  let todas: number[][] = [[]];
  for (const r of regras) todas = todas.flatMap((t) => Array.from({ length: r.maximo + 1 }, (_, n) => [...t, n]));
  return todas.filter((t) => {
    const saem = (p: PosicaoT4) => regras.reduce((s, r, k) => s + (r.vaga === p ? t[k]! : 0), 0);
    return regras.every((r, k) => saem(r.vaga) <= VAGAS_DA_FORMACAO_T4[f][r.vaga] && !(t[k]! > 0 && saem(r.aceita) > 0));
  });
}

/** As linhas da Formação com as trocas das vagas flexíveis que dão estas Posições, ou null se não dá. */
function linhasComVariacao(f: FormacaoT4, posicoes: readonly string[]): PosicaoT4[][] | null {
  const regras = VAGAS_FLEXIVEIS_T5[f] ?? [];
  const dif = (p: PosicaoT4, t: readonly number[]) => regras.reduce((s, r, k) => s + (r.aceita === p ? t[k]! : 0) - (r.vaga === p ? t[k]! : 0), 0);
  const trocas = trocasPossiveis(f).find((t) => POSICOES_T4.every((p) => p === 'GOL' || VAGAS_DA_FORMACAO_T4[f][p] + dif(p, t) === quantasDe(posicoes, p)));
  if (!trocas) return null;
  const linhas = LINHAS_DA_FORMACAO_T4[f].map((l) => [...l]);
  regras.forEach(({ vaga, aceita }, r) => {
    let falta = trocas[r]!;
    for (const linha of linhas) {
      // Na beirada troca primeiro o da direita: o lateral ou ponta que sobra é o da esquerda.
      const ks = linha.map((_, k) => k).filter((k) => linha[k] === vaga);
      for (const k of BORDA_T4.has(vaga) ? ks.reverse() : ks) if (falta > 0) (linha[k] = aceita), falta--;
    }
  });
  // Três no meio com um diferente: ele fica no centro (volante entre meias, ou meia entre volantes).
  linhas.forEach((linha, i) => {
    const meio = linha.map((_, k) => k).filter((k) => ['VOL', 'MEI'].includes(LINHAS_DA_FORMACAO_T4[f][i]![k]!));
    if (meio.length !== 3) return;
    const volantes = meio.filter((k) => linha[k] === 'VOL').length;
    if (volantes === 1 || volantes === 2) meio.forEach((k, n) => (linha[k] = (n === 1) === (volantes === 1) ? 'VOL' : 'MEI'));
  });
  return linhas;
}

/**
 * Onde fica cada um dos 11 (o goleiro é null), na ordem de `posicoes`: o 1º de cada Posição é o da
 * esquerda de quem ataca, como na simulação. `formacao` diz o desenho quando duas têm as mesmas vagas
 * ou houve vaga flexível; sem ela (jogos antigos), vale a que tem exatamente estas Posições.
 * null = nenhuma Formação conhecida.
 */
export function lugaresDoOnzeT4(posicoes: readonly string[], formacao?: string | null): (VagaDesenhadaT4 | null)[] | null {
  let desenho: VagaDesenhadaT4[] | null = null;
  if (ehFormacaoT4(formacao)) {
    const linhas = linhasComVariacao(formacao, posicoes);
    if (linhas) desenho = desenharLinhas(linhas, LINHAS_DA_FORMACAO_T4[formacao]);
  }
  if (!desenho) {
    const f = formacaoDasPosicoesT4(posicoes);
    const linhas = f
      ? LINHAS_DA_FORMACAO_T4[f]
      : Object.values(LINHAS_DA_ESTREIA_DA_T5).find((ls) => POSICOES_T4.every((p) => quantasDe(posicoes, p) === (p === 'GOL' ? 1 : quantasDe(ls.flat(), p))));
    if (!linhas) return null;
    desenho = desenharLinhas(linhas);
  }
  const por = porPosicao(desenho);
  return posicoes.map((p) => (p === 'GOL' ? null : por[p as PosicaoT4]!.shift()!));
}

/** O nome de uma variação: "4-3-3|L2V2M1P2". */
export const chaveDaVariacaoT5 = (f: FormacaoT4, posicoes: readonly string[]): string =>
  `${f}|L${quantasDe(posicoes, 'LAT')}V${quantasDe(posicoes, 'VOL')}M${quantasDe(posicoes, 'MEI')}P${quantasDe(posicoes, 'PON')}`;

/** Todas as variações das vagas flexíveis da Formação (sem a própria), cada uma com as 11 Posições em ordem. */
export function variacoesDaFormacaoT5(f: FormacaoT4): PosicaoT4[][] {
  const regras = VAGAS_FLEXIVEIS_T5[f] ?? [];
  const unicas = new Map<string, PosicaoT4[]>();
  for (const t of trocasPossiveis(f)) {
    if (t.every((n) => n === 0)) continue;
    const ps = POSICOES_T4.flatMap((p) => {
      const n = regras.reduce((s, r, k) => s + (r.aceita === p ? t[k]! : 0) - (r.vaga === p ? t[k]! : 0), VAGAS_DA_FORMACAO_T4[f][p]);
      return Array<PosicaoT4>(n).fill(p);
    });
    unicas.set(chaveDaVariacaoT5(f, ps), ps);
  }
  return [...unicas.values()];
}

/**
 * Onde fica cada jogador de uma Formação, na ordem em que a Posição aparece: o 1º lateral (ou
 * ponta, ou meia…) é o da esquerda de quem ataca, como na simulação. Sem o goleiro.
 */
export const lugaresPorPosicaoT4 = (f: FormacaoT4): Readonly<Partial<Record<PosicaoT4, VagaDesenhadaT4[]>>> => porPosicao(desenhoDaFormacaoT4(f));
function porPosicao(desenho: readonly VagaDesenhadaT4[]): Partial<Record<PosicaoT4, VagaDesenhadaT4[]>> {
  const por: Partial<Record<PosicaoT4, VagaDesenhadaT4[]>> = {};
  for (const v of desenho) (por[v.posicao] ??= []).push(v);
  for (const lista of Object.values(por)) lista.sort((a, b) => a.x - b.x);
  return por;
}

// ── Limite por Posição e fora de posição ───────────────────────────────────────────────────
/** O dobro da maior vaga da Posição entre as Formações da T4 (2 GOL, 6 ZAG, 4 LAT…, 30 por Time). As da T5 não mexem nele, nem o 4-3-2-1, com 4 meias (ADR-0243). */
export const LIMITE_POR_POSICAO_T4: Readonly<Record<PosicaoT4, number>> = Object.fromEntries(
  POSICOES_T4.map((p) => [p, 2 * Math.max(...FORMACOES_T4.map((f) => VAGAS_DA_FORMACAO_T4[f][p]))]),
) as Record<PosicaoT4, number>;

export const VAGAS_POR_TIME_T4 = POSICOES_T4.reduce((s, p) => s + LIMITE_POR_POSICAO_T4[p], 0);

/**
 * Quem cobre uma vaga sem ninguém da Posição: primeiro o par vizinho (LAT↔ZAG, VOL↔MEI,
 * PON↔ATA), depois as outras Posições de linha, da mais parecida para a menos. Goleiro só no gol.
 */
export const COBERTURA_DA_VAGA_T4: Readonly<Record<PosicaoT4, readonly PosicaoT4[]>> = {
  GOL: [],
  ZAG: ['LAT', 'VOL', 'MEI', 'PON', 'ATA'],
  LAT: ['ZAG', 'PON', 'VOL', 'MEI', 'ATA'],
  VOL: ['MEI', 'ZAG', 'LAT', 'PON', 'ATA'],
  MEI: ['VOL', 'PON', 'ATA', 'LAT', 'ZAG'],
  PON: ['ATA', 'LAT', 'MEI', 'VOL', 'ZAG'],
  ATA: ['PON', 'MEI', 'VOL', 'LAT', 'ZAG'],
};

// ── Banco, trocas e fixados ────────────────────────────────────────────────────────────────
/** Até 5 trocas por Time: no intervalo e em duas janelas do 2º tempo. */
export const TROCAS_T4 = 5;
export const JANELAS_DE_TROCA_T4 = ['INTERVALO', 60, 75] as const;
/** Titulares que o Técnico pode fixar (eram 3). */
export const FIXADOS_T4 = 5;

// As Especializações das Posições novas ficam em ESPECIALIZACOES (index.ts), com as de antes.
export type EspecializacaoNovaT4 = (typeof ESPECIALIZACOES)[PosicaoNovaT4][number];

/**
 * Na T4 a Especialização VOLANTE do meia passa a se chamar Marcador, para não confundir com a
 * Posição Volante (ADR-0148). O código guardado continua VOLANTE, com o mesmo efeito.
 */
export const NOME_NA_T4_DA_ESPECIALIZACAO: Readonly<Partial<Record<string, string>>> = { VOLANTE: 'Marcador' };
export function nomeDaEspecializacaoNaTemporada(codigo: string, nome: string, temporada: number): string {
  return onzeEmCampo(temporada) ? (NOME_NA_T4_DA_ESPECIALIZACAO[codigo] ?? nome) : nome;
}

/**
 * A família de cada Posição da T4 entre as 4 de 7 em campo: lateral com a zaga, volante com o
 * meio e ponta com o ataque. Serve às regras e desenhos de até a T3, que só conhecem as 4.
 */
export const FAMILIA_DA_POSICAO: Readonly<Record<PosicaoT4, PosicaoAteT3>> = {
  GOL: 'GOL', ZAG: 'ZAG', LAT: 'ZAG', VOL: 'MEI', MEI: 'MEI', PON: 'ATA', ATA: 'ATA',
};
export const familiaDaPosicao = (p: PosicaoT4): PosicaoAteT3 => FAMILIA_DA_POSICAO[p];
