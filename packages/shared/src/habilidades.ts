/**
 * Habilidades (ADR-0010): cinco notas de 1 a 99 que decidem os Duelos. O OVR é a média
 * delas com os pesos da Posição.
 */
import type { Posicao } from './index.js';

export const HABILIDADES = ['FIN', 'PAS', 'DRI', 'DEF', 'GOL'] as const;
export type HabilidadeId = (typeof HABILIDADES)[number];
export type Habilidades = Record<HabilidadeId, number>;

export const NOME_DA_HABILIDADE: Record<HabilidadeId, string> = {
  FIN: 'Finalização',
  PAS: 'Passe',
  DRI: 'Drible',
  DEF: 'Defesa',
  GOL: 'Goleiro',
};

export const HABILIDADE_MIN = 1;
export const HABILIDADE_MAX = 99;

/** Pesos de cada Habilidade no OVR, por Posição (somam 1). */
const PESOS_DE_7: Readonly<Record<'GOL' | 'ZAG' | 'MEI' | 'ATA', Readonly<Partial<Record<HabilidadeId, number>>>>> = {
  ATA: { FIN: 0.55, DRI: 0.25, PAS: 0.15, DEF: 0.05 },
  MEI: { PAS: 0.45, DRI: 0.2, DEF: 0.2, FIN: 0.15 },
  ZAG: { DEF: 0.75, PAS: 0.15, DRI: 0.05, FIN: 0.05 },
  GOL: { GOL: 0.9, PAS: 0.1 },
};
/** Pesos de cada Habilidade no OVR, por Posição (somam 1). Lateral, volante e ponta pela família. */
export const PESOS_OVR: Readonly<Record<Posicao, Readonly<Partial<Record<HabilidadeId, number>>>>> = {
  ...PESOS_DE_7,
  LAT: PESOS_DE_7.ZAG,
  VOL: PESOS_DE_7.MEI,
  PON: PESOS_DE_7.ATA,
};

/** A Habilidade principal de cada Posição (a de maior peso). */
export const PRINCIPAL: Readonly<Record<Posicao, HabilidadeId>> = { ATA: 'FIN', MEI: 'PAS', ZAG: 'DEF', GOL: 'GOL', LAT: 'DEF', VOL: 'PAS', PON: 'FIN' };

/**
 * OVR da T4 (ADR-0148), registrado por `onze.ts` ao carregar (evita importação circular): vale
 * para as Posições novas e para quem já tem as 8 Habilidades (só a T4 grava Cruzamento).
 */
let ovrDaT4: ((posicao: string, h: Record<string, number>) => number) | null = null;
export function registrarOvrDaT4(f: (posicao: string, h: Record<string, number>) => number): void {
  ovrDaT4 = f;
}

/** OVR exato (sem arredondar) a partir das Habilidades. */
export function ovrExato(posicao: Posicao, h: Habilidades): number {
  if (ovrDaT4 && (!(posicao in PESOS_OVR) || typeof (h as Record<string, number>).CRU === 'number')) return ovrDaT4(posicao, h as Record<string, number>);
  let soma = 0;
  for (const [hab, peso] of Object.entries(PESOS_OVR[posicao]) as [HabilidadeId, number][]) soma += h[hab] * peso;
  return soma;
}

export function ovrDasHabilidades(posicao: Posicao, h: Habilidades): number {
  return Math.round(ovrExato(posicao, h));
}

/**
 * Perfil da Posição: quanto cada Habilidade fica acima ou abaixo do OVR num Jogador típico.
 * As que não pesam no OVR (ex.: Goleiro de um atacante) ficam bem baixas.
 */
const PERFIL_DE_7: Readonly<Record<'GOL' | 'ZAG' | 'MEI' | 'ATA', Habilidades>> = {
  ATA: { FIN: 4, DRI: 0, PAS: -6, DEF: -18, GOL: -35 },
  MEI: { PAS: 4, DRI: 0, DEF: -4, FIN: -6, GOL: -35 },
  ZAG: { DEF: 3, PAS: -8, DRI: -14, FIN: -16, GOL: -35 },
  GOL: { GOL: 2, PAS: -14, DRI: -30, DEF: -25, FIN: -35 },
};
/**
 * As 5 Habilidades de antes nas Posições da T4 (lateral, volante e ponta) seguem a família:
 * zaga, meio e ataque. Os pesos de 8 Habilidades da T4 ficam em PESOS_OVR_T4 (ADR-0148).
 */
export const PERFIL: Readonly<Record<Posicao, Habilidades>> = { ...PERFIL_DE_7, LAT: PERFIL_DE_7.ZAG, VOL: PERFIL_DE_7.MEI, PON: PERFIL_DE_7.ATA };

const limitar = (x: number) => Math.min(HABILIDADE_MAX, Math.max(HABILIDADE_MIN, x));
const umaCasa = (x: number) => Math.round(x * 10) / 10;

/**
 * Habilidades de um Jogador com esse OVR na Posição: o perfil mais uma variação (`ruido`,
 * de −1 a 1 por Habilidade), com a principal ajustada para o OVR calculado dar exatamente `ovr`.
 */
export function habilidadesDoPerfil(posicao: Posicao, ovr: number, ruido?: Partial<Habilidades>): Habilidades {
  const h = {} as Habilidades;
  for (const hab of HABILIDADES) h[hab] = limitar(umaCasa(ovr + PERFIL[posicao][hab] + (ruido?.[hab] ?? 0) * 3));
  const principal = PRINCIPAL[posicao];
  const peso = PESOS_OVR[posicao][principal]!;
  for (let i = 0; i < 4; i++) {
    const falta = ovr - ovrExato(posicao, h);
    if (Math.abs(falta) < 0.05) break;
    h[principal] = limitar(umaCasa(h[principal] + falta / peso));
  }
  return h;
}

/**
 * OVR à mão (ADR-0079): as Habilidades na mesma proporção, para o OVR (arredondado) dar `alvo`.
 * Mantém o perfil do Jogador; o ajuste fino do arredondamento fica na principal da Posição.
 * Habilidades entre 1 e 99; um alvo que não cabe nesses limites é recusado.
 */
export function habilidadesComOvr(posicao: Posicao, h: Habilidades, alvo: number): Habilidades {
  if (!Number.isInteger(alvo) || alvo < HABILIDADE_MIN || alvo > HABILIDADE_MAX) throw new Error(`OVR ${alvo} inválido: use um número inteiro de ${HABILIDADE_MIN} a ${HABILIDADE_MAX}.`);
  const atual = ovrExato(posicao, h);
  const fator = atual > 0 ? alvo / atual : 1;
  const depois = {} as Habilidades;
  for (const hab of HABILIDADES) depois[hab] = limitar(umaCasa(h[hab] * fator));
  const principal = PRINCIPAL[posicao];
  const peso = PESOS_OVR[posicao][principal]!;
  for (let i = 0; i < 6 && ovrDasHabilidades(posicao, depois) !== alvo; i++) {
    depois[principal] = limitar(umaCasa(depois[principal] + (alvo - ovrExato(posicao, depois)) / peso));
  }
  // Teto ou piso da principal: as que pesam no OVR e ainda têm espaço completam, por igual.
  for (let i = 0; i < 30 && ovrDasHabilidades(posicao, depois) !== alvo; i++) {
    const falta = alvo - ovrExato(posicao, depois);
    const livres = (Object.entries(PESOS_OVR[posicao]) as [HabilidadeId, number][]).filter(([hab]) =>
      falta > 0 ? depois[hab] < HABILIDADE_MAX : depois[hab] > HABILIDADE_MIN,
    );
    const pesoLivre = livres.reduce((s, [, p]) => s + p, 0);
    if (!pesoLivre) break;
    for (const [hab] of livres) depois[hab] = limitar(umaCasa(depois[hab] + falta / pesoLivre + Math.sign(falta) * 0.05));
  }
  if (ovrDasHabilidades(posicao, depois) !== alvo) throw new Error(`Não dá para chegar no OVR ${alvo} com Habilidades entre ${HABILIDADE_MIN} e ${HABILIDADE_MAX}.`);
  return depois;
}
