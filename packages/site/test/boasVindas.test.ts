import { describe, expect, it } from 'vitest';
import { DICAS_DA_LIGA, dicaNova, dicasDaTemporada, precisaDosPassos, temDicaNova } from '@liga/shared';
import { estadoDasBoasVindas, voltaDepoisDasBoasVindas } from '../src/boasVindasRegras.js';

/** Boas-vindas guiadas e Dicas da Liga (ADR-0192). */
describe('Boas-vindas guiadas (ADR-0192)', () => {
  it('quem ainda não mexeu no boneco, na camisa nem no apelido passa pelos passos', () => {
    expect(precisaDosPassos({ visual: null, numero: null, apelido: null })).toBe(true);
    expect(precisaDosPassos({ visual: { pele: '#c68642', cabelo: '#000', penteado: 'CURTO' }, numero: null })).toBe(false);
    expect(precisaDosPassos({ visual: null, numero: 9 })).toBe(false);
    expect(precisaDosPassos({ visual: null, numero: null, apelido: 'Bruninho' })).toBe(false);
  });

  it('guarda se já viu, se pediu "Fazer depois" ou se é a primeira vez', () => {
    expect(estadoDasBoasVindas(null)).toBe('NOVO');
    expect(estadoDasBoasVindas('lixo')).toBe('NOVO');
    expect(estadoDasBoasVindas('DEPOIS')).toBe('DEPOIS');
    expect(estadoDasBoasVindas('FEITO')).toBe('FEITO');
  });

  it('ao terminar, volta para onde estava (só páginas do site) ou para o Jogador', () => {
    expect(voltaDepoisDasBoasVindas('#/jogador/7', '7')).toBe('#/jogador/7');
    expect(voltaDepoisDasBoasVindas('#/tabela', '7')).toBe('#/tabela');
    expect(voltaDepoisDasBoasVindas('https://golpe.com', '7')).toBe('#/jogador/7');
    expect(voltaDepoisDasBoasVindas('#/dicas', '7')).toBe('#/jogador/7');
    expect(voltaDepoisDasBoasVindas(null, '8')).toBe('#/jogador/8');
  });
});

describe('Dicas da Liga (ADR-0192)', () => {
  it('na T5 as novas vêm primeiro e marcadas; as de Temporadas futuras não aparecem', () => {
    const t5 = dicasDaTemporada(5);
    expect(t5.length).toBe(DICAS_DA_LIGA.filter((d) => d.desde <= 5).length);
    const novas = t5.filter((d) => dicaNova(d, 5));
    expect(novas.length).toBeGreaterThan(0);
    expect(t5.slice(0, novas.length)).toEqual(novas);
    expect(dicasDaTemporada(4).some((d) => d.desde === 5)).toBe(false);
  });

  it('o Aviso de Dicas novas só sai a partir da T5, com a Conta', () => {
    expect(temDicaNova(4)).toBe(false);
    expect(temDicaNova(5)).toBe(true);
    expect(temDicaNova(6)).toBe(false); // sem Dica nova cadastrada para a T6 ainda
  });

  it('cada Dica tem id único e texto curto', () => {
    expect(new Set(DICAS_DA_LIGA.map((d) => d.id)).size).toBe(DICAS_DA_LIGA.length);
    for (const d of DICAS_DA_LIGA) expect(d.texto.length).toBeLessThanOrEqual(160);
  });
});
