import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ITEM_DE_APOIADOR, ITEM_POR_CODIGO } from '@liga/shared';
import { acaoDoItem, encaixesDaLoja, itensDaPrateleira, textoDoBotao, type EstadoDaLoja } from '../src/loja.js';

// Fora de dezembro, para o Gorro de Natal (ADR-0149) não entrar nas contas; os testes dele passam a data.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-20T12:00:00Z'));
});
afterAll(() => vi.useRealTimers());

const e: EstadoDaLoja = { saldo: 45, donos: ['LUVA_LARANJA'], equipados: { LUVA: 'LUVA_LARANJA' }, goleiro: true, fase: 1 };

describe('Loja (ADR-0101)', () => {
  it('compra, equipa ou tira conforme o Item', () => {
    const azul = ITEM_POR_CODIGO.get('CHUTEIRA_AZUL')!;
    expect(acaoDoItem(azul, e)).toEqual({ tipo: 'COMPRAR', preco: 20, podePagar: true });
    expect(acaoDoItem(ITEM_POR_CODIGO.get('LUVA_LARANJA')!, e)).toEqual({ tipo: 'TIRAR' });
    expect(acaoDoItem(ITEM_POR_CODIGO.get('LUVA_LARANJA')!, { ...e, equipados: {} })).toEqual({ tipo: 'EQUIPAR' });
    const dourada = ITEM_POR_CODIGO.get('LUVA_DOURADA')!;
    expect(textoDoBotao(dourada, acaoDoItem(dourada, e))).toBe('Custa 100 Moedas');
  });
  it('a Luva só aparece para o goleiro', () => {
    expect(encaixesDaLoja(false)).toEqual(['CHUTEIRA', 'MUNHEQUEIRA', 'FAIXA']);
    expect(encaixesDaLoja(true)).toContain('LUVA');
  });
  it('a segunda fase traz corte, barba e comemoração (ADR-0101)', () => {
    expect(encaixesDaLoja(false, 2)).toEqual(['CHUTEIRA', 'MUNHEQUEIRA', 'FAIXA', 'CORTE', 'BARBA', 'COMEMORACAO']);
  });
});

describe('Atalho da Loja no topo (ADR-0101)', async () => {
  const { conteudoDoAtalho, rotuloDoAtalho } = await import('../src/carteiraDoTopo.js');
  it('sem Vínculo só a sacola; com Vínculo o saldo junto', () => {
    expect(conteudoDoAtalho(null)).not.toContain('data-saldo-topo');
    expect(conteudoDoAtalho(87)).toContain('<span data-saldo-topo>87</span>');
    expect(rotuloDoAtalho(null)).toBe('Loja');
    expect(rotuloDoAtalho(87)).toBe('Loja, 87 Moedas');
  });
});

describe('Loja sem Vínculo', () => {
  it('não mostra saldo nem deixa comprar', async () => {
    const { corpoDaLoja, acaoDoItem: acao } = await import('../src/loja.js');
    const sem = { saldo: null, donos: [], equipados: {}, goleiro: false, fase: 1 as const };
    expect(corpoDaLoja(sem, null).s).not.toContain('saldo-moedas');
    expect(acao(ITEM_POR_CODIGO.get('CHUTEIRA_AZUL')!, sem)).toEqual({ tipo: 'COMPRAR', preco: 20, podePagar: false });
  });
});

describe('Item de Apoiador na prateleira (ADR-0108)', () => {
  it('só aparece para quem já é dono, e só na segunda fase', () => {
    expect(itensDaPrateleira(2).some((i) => i.exclusivo)).toBe(false);
    expect(itensDaPrateleira(1, [ITEM_DE_APOIADOR.codigo]).some((i) => i.exclusivo)).toBe(false);
    expect(itensDaPrateleira(2, [ITEM_DE_APOIADOR.codigo]).map((i) => i.codigo)).toContain(ITEM_DE_APOIADOR.codigo);
  });
});

describe('Loja do Técnico (ADR-0111)', () => {
  it('o Técnico vê só os Encaixes do boneco dele, na fase 2; o Jogador nunca vê esses', async () => {
    const { encaixesDaLoja, itensDaPrateleira } = await import('../src/loja.js');
    expect(encaixesDaLoja(false, 2, [], true)).toEqual(['BONE', 'OCULOS', 'PRANCHETA', 'APITO', 'ROUPA']);
    expect(encaixesDaLoja(false, 1, [], true)).toEqual([]);
    expect(encaixesDaLoja(true, 2, [], false)).not.toContain('BONE');
    expect(itensDaPrateleira(2, [], false).some((i) => i.tecnico)).toBe(false);
  });
});

describe('Gorro de Natal na prateleira (ADR-0149)', () => {
  const dezembro = new Date('2026-12-05T12:00:00Z');
  const janeiro = new Date('2027-01-05T12:00:00Z');
  it('aparece só em dezembro (o do Técnico na segunda fase, como a Loja dele); fora do mês, só para quem já comprou', () => {
    expect(itensDaPrateleira(1, [], false, dezembro).map((i) => i.codigo)).toContain('CHAPEU_GORRO_NATAL');
    expect(itensDaPrateleira(1, [], true, dezembro).map((i) => i.codigo)).not.toContain('BONE_GORRO_NATAL');
    expect(itensDaPrateleira(2, [], true, dezembro).map((i) => i.codigo)).toContain('BONE_GORRO_NATAL');
    expect(itensDaPrateleira(1, [], false, janeiro).map((i) => i.codigo)).not.toContain('CHAPEU_GORRO_NATAL');
    expect(itensDaPrateleira(1, ['CHAPEU_GORRO_NATAL'], false, janeiro).map((i) => i.codigo)).toContain('CHAPEU_GORRO_NATAL');
    expect(encaixesDaLoja(false, 1, [], false, janeiro)).not.toContain('CHAPEU');
    expect(encaixesDaLoja(false, 1, [], false, dezembro)).toContain('CHAPEU');
  });
});
