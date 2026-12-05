import { describe, expect, it } from 'vitest';
import {
  COBERTURA_DA_VAGA_T4, FORMACAO_PADRAO_T4, FORMACOES_T4, HABILIDADES_T4, LIMITE_POR_POSICAO_T4, PESOS_OVR_T4, POSICOES, POSICOES_T4,
  VAGAS_DA_FORMACAO_T4, VAGAS_POR_TIME_T4, habilidadesDoPerfil, habilidadesDoPerfilT4, habilidadesNaViradaT4, onzeEmCampo, ovrDasHabilidades,
  ovrExato, ovrExatoT4, ovrT4, posicoesDaFormacaoT4,
} from '@liga/shared';

describe('Onze em campo na T4 (ADR-0148)', () => {
  it('só vale a partir da T4', () => {
    expect(onzeEmCampo(3)).toBe(false);
    expect(onzeEmCampo(4)).toBe(true);
  });

  it('os pesos do OVR somam 1 em toda Posição', () => {
    for (const p of POSICOES_T4) expect(Object.values(PESOS_OVR_T4[p]).reduce((s, x) => s + x!, 0)).toBeCloseTo(1, 9);
  });

  it('toda Formação tem 11, com 1 goleiro, e a padrão é o 4-4-2', () => {
    expect(FORMACAO_PADRAO_T4).toBe('4-4-2');
    for (const f of FORMACOES_T4) {
      expect(posicoesDaFormacaoT4(f)).toHaveLength(11);
      expect(VAGAS_DA_FORMACAO_T4[f].GOL).toBe(1);
    }
    expect(posicoesDaFormacaoT4('4-3-3')).toEqual(['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'MEI', 'MEI', 'PON', 'PON', 'ATA']);
  });

  it('nenhuma Formação repete as vagas de outra', () => {
    const chaves = FORMACOES_T4.map((f) => JSON.stringify(VAGAS_DA_FORMACAO_T4[f]));
    expect(new Set(chaves).size).toBe(FORMACOES_T4.length);
  });

  it('Limite por Posição é o dobro da maior vaga: 30 por Time', () => {
    expect(LIMITE_POR_POSICAO_T4).toEqual({ GOL: 2, ZAG: 6, LAT: 4, VOL: 4, MEI: 6, PON: 4, ATA: 4 });
    expect(VAGAS_POR_TIME_T4).toBe(30);
  });

  it('fora de posição: par vizinho primeiro, goleiro só no gol, nenhuma linha cobre o gol', () => {
    expect(COBERTURA_DA_VAGA_T4.LAT[0]).toBe('ZAG');
    expect(COBERTURA_DA_VAGA_T4.ZAG[0]).toBe('LAT');
    expect(COBERTURA_DA_VAGA_T4.VOL[0]).toBe('MEI');
    expect(COBERTURA_DA_VAGA_T4.MEI[0]).toBe('VOL');
    expect(COBERTURA_DA_VAGA_T4.PON[0]).toBe('ATA');
    expect(COBERTURA_DA_VAGA_T4.ATA[0]).toBe('PON');
    expect(COBERTURA_DA_VAGA_T4.GOL).toEqual([]);
    for (const p of POSICOES_T4.filter((x) => x !== 'GOL')) {
      expect(COBERTURA_DA_VAGA_T4[p]).toHaveLength(5);
      expect(COBERTURA_DA_VAGA_T4[p]).not.toContain('GOL');
      expect(COBERTURA_DA_VAGA_T4[p]).not.toContain(p);
    }
  });

  it('novato da T4 nasce com o OVR pedido em toda Posição', () => {
    for (const p of POSICOES_T4) for (const ovr of [55, 62, 65, 80]) expect(ovrT4(p, habilidadesDoPerfilT4(p, ovr))).toBe(ovr);
  });

  it('na virada, o OVR exato de quem já joga não muda e as Habilidades de antes ficam iguais', () => {
    for (const p of POSICOES) {
      for (const ovr of [40, 55, 63, 70, 88, 97]) {
        const h = habilidadesDoPerfil(p, ovr, { FIN: 0.7, PAS: -0.4, DRI: 1, DEF: -1, GOL: 0.2 });
        const antes = ovrExato(p, h);
        const depois = habilidadesNaViradaT4(p, h, antes);
        expect(ovrExatoT4(p, depois)).toBeCloseTo(antes, 1);
        expect(ovrT4(p, depois)).toBe(ovrDasHabilidades(p, h));
        for (const hab of ['FIN', 'PAS', 'DRI', 'DEF', 'GOL'] as const) if (p !== 'GOL' || hab !== 'GOL') expect(depois[hab]).toBe(h[hab]);
        for (const hab of HABILIDADES_T4) {
          expect(depois[hab]).toBeGreaterThanOrEqual(1);
          expect(depois[hab]).toBeLessThanOrEqual(99);
        }
      }
    }
  });
});
