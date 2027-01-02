import { describe, expect, it } from 'vitest';
import {
  COBERTURA_DA_VAGA_T4, FORMACAO_PADRAO_T4, FORMACOES_T4, FORMACOES_T5, formacoesDoOnze, formacaoValeNaTemporada, formacaoNaTemporada, formacaoPadraoDoOnze, nomeDaFormacaoT4, FORMACOES_DO_ONZE, formacaoDasPosicoesT4, desenhoDaFormacaoT4, DESCRICAO_DA_FORMACAO_T4, HABILIDADES_T4, LIMITE_POR_POSICAO_T4, PESOS_OVR_T4, POSICOES, POSICOES_T4,
  VAGAS_DA_FORMACAO_T4, VAGAS_POR_TIME_T4, habilidadesDoPerfil, habilidadesDoPerfilT4, habilidadesNaViradaT4, onzeEmCampo, ovrDasHabilidades,
  ovrExato, ovrExatoT4, ovrT4, posicoesDaFormacaoT4, familiaDaPosicao, type FormacaoT4, ESPECIALIZACOES, NOME_DA_ESPECIALIZACAO, DESCRICAO_DA_ESPECIALIZACAO,
  destaquesDaRodada, DESTAQUE_DA_POSICAO, posicoesDaFormacao, type Posicao,
} from '@liga/shared';
import { validarEscalacao } from '../src/partida.js';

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
    for (const f of FORMACOES_DO_ONZE) {
      expect(posicoesDaFormacaoT4(f)).toHaveLength(11);
      expect(VAGAS_DA_FORMACAO_T4[f].GOL).toBe(1);
    }
    expect(posicoesDaFormacaoT4('4-3-3')).toEqual(['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'MEI', 'MEI', 'PON', 'PON', 'ATA']);
  });

  it('só quatro pares repetem as vagas, com outro desenho; sem a Formação gravada, vale a mais antiga (ADR-0240)', () => {
    const iguais: Record<string, string> = { '4-2-1-3': '4-2-3-1', '4-1-4-1': '4-3-3', '4-4-1-1': '4-3-3 (2)', '5-4-1': '3-4-3' };
    for (const f of FORMACOES_DO_ONZE) expect(formacaoDasPosicoesT4(posicoesDaFormacaoT4(f))).toBe(iguais[f] ?? f);
    for (const [a, b] of Object.entries(iguais)) expect(desenhoDaFormacaoT4(a as FormacaoT4)).not.toEqual(desenhoDaFormacaoT4(b as FormacaoT4));
  });

  it('as 4 Formações do Mural de ideias só valem da T5 em diante (ADR-0212)', () => {
    expect(formacoesDoOnze(4)).toEqual(FORMACOES_T4);
    expect(formacoesDoOnze(5)).toEqual(['4-4-2 (T5)', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2', '3-4-3', '5-4-1', '4-2-4', '4-3-2-1', '4-2-1-3', '3-4-2-1', '4-4-1-1', '4-2-2-2', '4-1-4-1']);
    // O 4-4-2 da T5 tem dois volantes; na tela continua "4-4-2".
    expect(posicoesDaFormacaoT4('4-4-2 (T5)')).toEqual(['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'VOL', 'VOL', 'PON', 'PON', 'ATA', 'ATA']);
    expect(nomeDaFormacaoT4('4-4-2 (T5)')).toBe('4-4-2');
    expect(formacaoPadraoDoOnze(4)).toBe('4-4-2');
    expect(formacaoPadraoDoOnze(5)).toBe('4-4-2 (T5)');
    expect(posicoesDaFormacaoT4('3-4-3')).toEqual(['GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'MEI', 'MEI', 'PON', 'PON', 'ATA']);
    expect(formacaoValeNaTemporada('3-4-3', 4)).toBe(false);
    expect(formacaoValeNaTemporada('3-4-3', 5)).toBe(true);
    expect(formacaoValeNaTemporada('4-5-1', 5)).toBe(false);
    // O 4-3-3 (2) saiu (ADR-0240): quem tinha escolhido fica no 4-3-3.
    expect(formacaoValeNaTemporada('4-3-3 (2)', 5)).toBe(false);
    expect(formacaoNaTemporada('4-3-3 (2)', 5)).toBe('4-3-3');
    expect(formacaoNaTemporada('4-4-2', 5)).toBe('4-4-2 (T5)');
    expect(formacaoNaTemporada('4-3-3 (2)', 4)).toBe('4-4-2');
    expect(posicoesDaFormacaoT4('4-3-3 (2)')).toEqual(['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'MEI', 'MEI', 'MEI', 'PON', 'PON', 'ATA']);
    expect(DESCRICAO_DA_FORMACAO_T4['4-3-3 (2)'].nome).toBe('4-3-3 (2)');
  });

  it('o desenho de toda Formação tem as 10 de linha, cada uma no campo', () => {
    for (const f of FORMACOES_DO_ONZE) {
      const d = desenhoDaFormacaoT4(f);
      expect(d.map((v) => v.posicao).sort()).toEqual(posicoesDaFormacaoT4(f).filter((p) => p !== 'GOL').sort());
      for (const v of d) expect(v.x >= 0 && v.x <= 1 && v.y >= -0.1 && v.y <= 1.1).toBe(true);
    }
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

  it('na virada, o OVR exato de quem já joga não muda e nenhuma Habilidade de antes cai', () => {
    for (const p of POSICOES) {
      for (const ovr of [40, 55, 63, 70, 88, 97]) {
        const h = habilidadesDoPerfil(p, ovr, { FIN: 0.7, PAS: -0.4, DRI: 1, DEF: -1, GOL: 0.2 });
        const antes = ovrExato(p, h);
        const depois = habilidadesNaViradaT4(p, h, antes);
        expect(ovrExatoT4(p, depois)).toBeCloseTo(antes, 1);
        expect(ovrT4(p, depois)).toBe(ovrDasHabilidades(p, h));
        for (const hab of ['FIN', 'PAS', 'DRI', 'DEF', 'GOL'] as const) expect(depois[hab]).toBeGreaterThanOrEqual(h[hab]);
        for (const hab of HABILIDADES_T4) {
          expect(depois[hab]).toBeGreaterThanOrEqual(1);
          expect(depois[hab]).toBeLessThanOrEqual(99);
        }
      }
    }
  });
});

describe('OVR com as 8 Habilidades (ADR-0173)', () => {
  it('toda Habilidade pesa no OVR de toda Posição', () => {
    for (const p of POSICOES_T4) for (const h of HABILIDADES_T4) expect(PESOS_OVR_T4[p][h]).toBeGreaterThan(0);
  });
});

describe('As 7 Posições no projeto (ADR-0148, etapa 1)', () => {
  it('a família leva lateral à zaga, volante ao meio e ponta ao ataque', () => {
    expect(['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'].map((p) => familiaDaPosicao(p as never))).toEqual(['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA']);
  });

  it('as Posições novas têm 3 Especializações com nome e descrição', () => {
    for (const p of ['LAT', 'VOL', 'PON'] as const) {
      expect(ESPECIALIZACOES[p]).toHaveLength(3);
      for (const e of ESPECIALIZACOES[p]) {
        expect(NOME_DA_ESPECIALIZACAO[e]).toBeTruthy();
        expect(DESCRICAO_DA_ESPECIALIZACAO[e]).toBeTruthy();
      }
    }
  });

  it('a Seleção da Rodada premia lateral, volante e ponta com os apelidos novos', () => {
    const base = { gols: 0, assistencias: 0, desarmes: 3, defesas: 0, golsSofridos: 0, nota: 7 };
    const d = destaquesDaRodada([
      { ...base, jogadorId: '1', posicao: 'LAT' },
      { ...base, jogadorId: '2', posicao: 'VOL' },
      { ...base, jogadorId: '3', posicao: 'PON', gols: 1, assistencias: 1 },
    ]);
    expect(d.map((x) => [x.posicao, DESTAQUE_DA_POSICAO[x.posicao], x.numero.valor])).toEqual([
      ['LAT', 'Motorzinho', 3],
      ['VOL', 'Cão de Guarda', 3],
      ['PON', 'Liso', 2],
    ]);
  });

  it('até a T3 a Escalação de 7 não aceita lateral, volante nem ponta', () => {
    const esc = { time: 'CAP' as const, jogadores: posicoesDaFormacao('2-2-2').map((p, i) => ({ jogadorId: String(i), posicao: (i === 1 ? 'LAT' : p) as Posicao, ovr: 60, habilidades: habilidadesDoPerfil('ZAG', 60) })) };
    expect(() => validarEscalacao(esc)).toThrow();
  });
});

describe('OVR com as Habilidades da T4 (ADR-0148)', () => {
  it('ovrDasHabilidades usa os pesos da T4 nas Posições novas e em quem já tem as 8 Habilidades; com 5, os de antes', () => {
    const lat = habilidadesDoPerfilT4('LAT', 70);
    expect(ovrDasHabilidades('LAT' as never, lat as never)).toBe(ovrT4('LAT', lat));
    const zag8 = habilidadesDoPerfilT4('ZAG', 66);
    expect(ovrDasHabilidades('ZAG', zag8)).toBe(ovrT4('ZAG', zag8));
    const zag5 = habilidadesDoPerfil('ZAG', 66);
    expect(ovrDasHabilidades('ZAG', zag5)).toBe(Math.round(ovrExato('ZAG', zag5)));
  });
});
