import { describe, expect, it } from 'vitest';
import { nomeDaEspecializacaoNaTemporada } from '@liga/shared';
import { interpretar, interpretarNaT4 } from '../src/comandos.js';
import { limitePorPosicaoDaTemporada } from '../src/coletar.js';
import { vagasPorTime } from '../src/expansao.js';

describe('Onze em campo na T4 (ADR-0148) no worker', () => {
  it('até a T3, lateral, volante e ponta continuam zagueiro, meia e atacante', () => {
    expect(interpretar('ENTRO ONÇA LATERAL')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'ZAG' });
    expect(interpretar('ENTRO ONÇA VOLANTE')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'MEI' });
    expect(interpretar('ENTRO ONÇA PONTA')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'ATA' });
  });

  it('na T4, viram as Posições novas, com ou sem ENTRO, e na Transferência', () => {
    expect(interpretarNaT4('ENTRO ONÇA LATERAL')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'LAT' });
    expect(interpretarNaT4('entro na capivara de lateral esquerdo')).toEqual({ tipo: 'INSCRICAO', time: 'CAP', posicao: 'LAT' });
    expect(interpretarNaT4('Quero entrar na Arara de volante')).toEqual({ tipo: 'INSCRICAO', time: 'ARA', posicao: 'VOL' });
    expect(interpretarNaT4('Tatu, cabeça de área')).toEqual({ tipo: 'INSCRICAO', time: 'TAT', posicao: 'VOL' });
    expect(interpretarNaT4('ENTRO TUCANO PONTA DIREITA')).toEqual({ tipo: 'INSCRICAO', time: 'TUC', posicao: 'PON' });
    expect(interpretarNaT4('quero virar ponta')).toEqual({ tipo: 'TRANSFERENCIA', times: [], posicao: 'PON' });
  });

  it('na T4, as Posições de antes seguem iguais', () => {
    expect(interpretarNaT4('ENTRO ONÇA ZAGUEIRO')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'ZAG' });
    expect(interpretarNaT4('ENTRO ONÇA MEIA')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'MEI' });
    expect(interpretarNaT4('ENTRO ONÇA CENTROAVANTE')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'ATA' });
    expect(interpretarNaT4('ENTRO ONÇA GOLEIRO')).toEqual({ tipo: 'INSCRICAO', time: 'ONC', posicao: 'GOL' });
  });

  it('Limite por Posição e vagas por Time seguem a Temporada', () => {
    expect(limitePorPosicaoDaTemporada(3)).toEqual({ GOL: 2, ZAG: 4, MEI: 4, ATA: 4, LAT: 0, VOL: 0, PON: 0 });
    expect(limitePorPosicaoDaTemporada(4)).toEqual({ GOL: 2, ZAG: 6, LAT: 4, VOL: 4, MEI: 6, PON: 4, ATA: 4 });
    expect(vagasPorTime(3)).toBe(14);
    expect(vagasPorTime(4)).toBe(30);
  });

  it('na T4, a Especialização Volante do meia se chama Marcador', () => {
    expect(nomeDaEspecializacaoNaTemporada('VOLANTE', 'Volante', 3)).toBe('Volante');
    expect(nomeDaEspecializacaoNaTemporada('VOLANTE', 'Volante', 4)).toBe('Marcador');
    expect(nomeDaEspecializacaoNaTemporada('ARMADOR', 'Armador', 4)).toBe('Armador');
  });
});

describe('Banco aceita as Posições e Formações da T4 (migração 048)', () => {
  it('as restrições de Posição, Formação e Treino aceitam as da T4', async () => {
    const { bancoDeTeste } = await import('./banco-de-teste.js');
    const b = await bancoDeTeste();
    const nomes = (
      await b.query<{ conname: string; def: string }>(`SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname IN ('jogador_posicao_check', 'postura_formacao_check', 'fila_espera_posicao_check', 'jogador_treino_check')`)
    ).rows;
    expect(nomes).toHaveLength(4);
    for (const n of nomes) expect(n.def).toMatch(n.conname.startsWith('postura') ? /4-1-2-1-2/ : n.conname.includes('treino') ? /MAR/ : /PON/);
  });
});
