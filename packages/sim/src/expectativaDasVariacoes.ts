import type { PosicaoT4 } from '@liga/shared';

/**
 * A Nota esperada de cada Posição nas variações das vagas flexíveis da T5 (ADR-0238), no lugar de
 * EXPECTATIVA_DA_FORMACAO_T5 + AJUSTE_DA_EXPECTATIVA_T5. Chave: `chaveDaVariacaoT5`.
 * Gerado por `scripts/calibrar-variacoes-t5.ts`: não edite à mão. Mudar exige subir VERSAO_SIM_T5.
 */
export const EXPECTATIVA_DA_VARIACAO_T5: Readonly<Record<string, Partial<Record<PosicaoT4, number>>>> = {
  '4-4-2 (T5)|L2V2M1P1': { GOL: 0.08, ZAG: 0.24, LAT: 0.1, VOL: -0.63, MEI: 0.25, PON: 0.26, ATA: -0.21 },
  '4-4-2 (T5)|L2V2M2P0': { GOL: 0.02, ZAG: 0.2, LAT: 0.3, VOL: -0.63, MEI: -0.05, ATA: -0.21 },
  '4-4-2 (T5)|L2V1M1P2': { GOL: 0.08, ZAG: 0.24, LAT: -0.15, VOL: 0.65, MEI: 0.26, PON: 0.06, ATA: -0.24 },
  '4-4-2 (T5)|L2V1M2P1': { GOL: 0.04, ZAG: 0.22, LAT: 0.09, VOL: 0.63, MEI: -0.08, PON: 0.21, ATA: -0.34 },
  '4-4-2 (T5)|L2V1M3P0': { GOL: 0.03, ZAG: 0.2, LAT: 0.3, VOL: 0.64, MEI: -0.25, ATA: -0.24 },
  '4-4-2 (T5)|L2V0M2P2': { GOL: 0.03, ZAG: 0.68, LAT: -0.24, MEI: 0.94, PON: -0.12, ATA: -0.48 },
  '4-4-2 (T5)|L2V0M3P1': { GOL: 0.08, ZAG: 0.7, LAT: 0.02, MEI: 0.4, PON: 0.04, ATA: -0.44 },
  '4-4-2 (T5)|L2V0M4P0': { GOL: 0.05, ZAG: 0.68, LAT: 0.23, MEI: 0.15, ATA: -0.3 },
  '4-3-3|L2V2M1P2': { GOL: 0.09, ZAG: 0.28, LAT: -0.16, VOL: -0.58, MEI: 0.27, PON: 0.13, ATA: 0.88 },
  '3-5-2|L2V0M3P0': { GOL: 0, ZAG: 0.17, LAT: 0.14, MEI: 0.4, ATA: -0.32 },
  '3-5-2|L2V2M1P0': { GOL: 0.01, ZAG: -0.14, LAT: 0.22, VOL: -0.65, MEI: 0.15, ATA: -0.15 },
  '3-5-2|L2V3M0P0': { GOL: 0.07, ZAG: -0.09, LAT: 0.28, VOL: -0.95, ATA: -0.02 },
  '3-5-2|L1V1M2P1': { GOL: 0.06, ZAG: 0.01, LAT: 0.42, VOL: 0.66, MEI: -0.18, PON: 0.14, ATA: -0.34 },
  '3-5-2|L1V0M3P1': { GOL: 0.01, ZAG: 0.29, LAT: 0.29, MEI: 0.35, PON: -0.02, ATA: -0.44 },
  '3-5-2|L1V2M1P1': { GOL: 0.08, ZAG: 0.03, LAT: 0.43, VOL: -0.64, MEI: 0.13, PON: 0.15, ATA: -0.23 },
  '3-5-2|L1V3M0P1': { GOL: 0.03, ZAG: 0, LAT: 0.42, VOL: -0.98, PON: 0.2, ATA: -0.2 },
  '3-5-2|L0V1M2P2': { GOL: 0.02, ZAG: 0.11, VOL: 0.65, MEI: -0.17, PON: 0.06, ATA: -0.4 },
  '3-5-2|L0V0M3P2': { GOL: -0.01, ZAG: 0.41, MEI: 0.34, PON: -0.08, ATA: -0.49 },
  '3-5-2|L0V2M1P2': { GOL: 0.01, ZAG: 0.1, VOL: -0.67, MEI: 0.1, PON: 0.05, ATA: -0.32 },
  '3-5-2|L0V3M0P2': { GOL: 0.05, ZAG: 0.15, VOL: -0.96, PON: 0.11, ATA: -0.23 },
  '4-2-3-1|L2V2M2P1': { GOL: 0.05, ZAG: 0.21, LAT: 0.06, VOL: -0.67, MEI: -0.13, PON: 0.14, ATA: 0.67 },
  '4-2-3-1|L2V2M3P0': { GOL: 0.01, ZAG: 0.19, LAT: 0.25, VOL: -0.65, MEI: -0.29, ATA: 0.89 },
  '5-3-2|L2V3M0P0': { GOL: 0.04, ZAG: -0.08, LAT: 0.29, VOL: -0.97, ATA: -0.07 },
  '5-3-2|L2V1M2P0': { GOL: -0.01, ZAG: -0.13, LAT: 0.23, VOL: 0.52, MEI: -0.07, ATA: -0.33 },
  '5-3-2|L2V0M3P0': { GOL: 0, ZAG: 0.18, LAT: 0.17, MEI: 0.39, ATA: -0.37 },
  '4-1-2-1-2|L2V2M2P0': { GOL: 0.06, ZAG: 0.23, LAT: 0.1, VOL: -0.6, MEI: 0.06, ATA: -0.17 },
  '4-1-2-1-2|L2V3M1P0': { GOL: 0.07, ZAG: 0.23, LAT: 0.11, VOL: -1.07, MEI: 0.42, ATA: -0.02 },
};
