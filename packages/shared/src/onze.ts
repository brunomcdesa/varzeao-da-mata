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
/** As 10 Formações de 11 da T5: o 4-4-2 dela, as outras 5 da T4 e as 4 novas. */
export const FORMACOES_T5 = [QUATRO_QUATRO_DOIS_T5, '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2', ...FORMACOES_NOVAS_T5] as const;
/** Todas as Formações de 11 que existem (T4 e T5). */
export const FORMACOES_DO_ONZE = [...FORMACOES_T4, QUATRO_QUATRO_DOIS_T5, ...FORMACOES_NOVAS_T5] as const;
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
  '3-4-3': { GOL: 1, ZAG: 3, LAT: 2, VOL: 1, MEI: 1, PON: 2, ATA: 1 },
  '5-4-1': { GOL: 1, ZAG: 3, LAT: 2, VOL: 2, MEI: 0, PON: 2, ATA: 1 },
  '4-2-4': { GOL: 1, ZAG: 2, LAT: 2, VOL: 1, MEI: 1, PON: 2, ATA: 2 },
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
  '3-4-3': { nome: '3-4-3', jogada: null, linha: 'Três zagueiros, laterais de ala, um volante e um meia, e um trio de ataque com dois pontas.' },
  '5-4-1': { nome: '5-4-1', jogada: null, linha: 'Retranca: cinco atrás e dois volantes; os pontas puxam o contra-ataque do atacante sozinho.' },
  '4-2-4': { nome: '4-2-4', jogada: null, linha: 'Tudo ao ataque: só um volante e um meia, dois pontas e dupla de ataque.' },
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
  '3-4-3': [['ZAG', 'ZAG', 'ZAG'], ['LAT', 'VOL', 'MEI', 'LAT'], ['PON', 'ATA', 'PON']],
  '5-4-1': [['LAT', 'ZAG', 'ZAG', 'ZAG', 'LAT'], ['PON', 'VOL', 'VOL', 'PON'], ['ATA']],
  '4-2-4': [['LAT', 'ZAG', 'ZAG', 'LAT'], ['VOL', 'MEI'], ['PON', 'ATA', 'ATA', 'PON']],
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
export function desenhoDaFormacaoT4(f: FormacaoT4): VagaDesenhadaT4[] {
  const linhas = LINHAS_DA_FORMACAO_T4[f];
  const passo = linhas.length > 1 ? 1 / (linhas.length - 1) : 1;
  return linhas.flatMap((linha, i) => {
    const xs = xsDaLinha(linha);
    const ehDefesaDeTres = i === 0 && linha.filter((p) => p === 'ZAG').length === 3;
    return linha.map((posicao, k) => {
      // Linha de 5: o 2º e o 4º um pouco à frente, para os nomes não se encostarem.
      const recuo = posicao === 'VOL' && linha.some((p) => p !== 'VOL') ? 0.4 : ehDefesaDeTres && k === Math.floor(linha.length / 2) ? 0.25 : linha.length === 5 && (k === 1 || k === 3) ? -0.5 : 0;
      return { posicao, x: xs[k]!, y: 1 - i * passo + recuo * passo * 0.5 };
    });
  });
}

/** A Formação que tem exatamente estas Posições (goleiro incluso), ou null se nenhuma tem. */
export function formacaoDasPosicoesT4(posicoes: readonly string[]): FormacaoT4 | null {
  const conta = (ps: readonly string[], p: string) => ps.filter((x) => x === p).length;
  return FORMACOES_DO_ONZE.find((f) => POSICOES_T4.every((p) => conta(posicoes, p) === VAGAS_DA_FORMACAO_T4[f][p])) ?? null;
}

/**
 * Onde fica cada jogador de uma Formação, na ordem em que a Posição aparece: o 1º lateral (ou
 * ponta, ou meia…) é o da esquerda de quem ataca, como na simulação. Sem o goleiro.
 */
export function lugaresPorPosicaoT4(f: FormacaoT4): Readonly<Partial<Record<PosicaoT4, VagaDesenhadaT4[]>>> {
  const por: Partial<Record<PosicaoT4, VagaDesenhadaT4[]>> = {};
  for (const v of desenhoDaFormacaoT4(f)) (por[v.posicao] ??= []).push(v);
  for (const lista of Object.values(por)) lista.sort((a, b) => a.x - b.x);
  return por;
}

// ── Limite por Posição e fora de posição ───────────────────────────────────────────────────
/** O dobro da maior vaga da Posição entre as Formações da T4 (2 GOL, 6 ZAG, 4 LAT…, 30 por Time). */
export const LIMITE_POR_POSICAO_T4: Readonly<Record<PosicaoT4, number>> = Object.fromEntries(
  POSICOES_T4.map((p) => [p, 2 * Math.max(...FORMACOES_DO_ONZE.map((f) => VAGAS_DA_FORMACAO_T4[f][p]))]),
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
