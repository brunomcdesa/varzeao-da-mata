import { describe, expect, it } from 'vitest';
import { crc16Pix, lerValorEmReais, pixCopiaECola, txidDoApoio } from '@liga/shared';

describe('Pix estático da página Apoie (ADR-0167)', () => {
  it('bate com o exemplo do Banco Central (chave aleatória, sem valor, txid ***)', () => {
    expect(pixCopiaECola({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Fulano de Tal', cidade: 'BRASILIA' })).toBe(
      '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D',
    );
  });

  it('com valor: campo 54 com ponto e duas casas, e o CRC confere', () => {
    const c = pixCopiaECola({ chave: '123e4567-e12b-12d1-a456-426655440000', nome: 'Varzeão da Mata', cidade: 'Londrina', valorCentavos: 500 });
    expect(c).toContain('54045.00');
    expect(c).toContain('5915Varzeao da Mata');
    expect(c.slice(-4)).toBe(crc16Pix(c.slice(0, -4)));
  });

  it('o txid vem do @, só letras e números, até 25', () => {
    expect(txidDoApoio('@Rafa.Gol_10')).toBe('VDMrafagol10');
    expect(txidDoApoio('a'.repeat(30))).toHaveLength(25);
    expect(pixCopiaECola({ chave: 'k', nome: 'N', cidade: 'C', txid: 'VDMrafagol10' })).toContain('62160512VDMrafagol10');
  });

  it('lê o valor digitado em reais', () => {
    expect(lerValorEmReais('7,50')).toBe(750);
    expect(lerValorEmReais('R$ 7.5')).toBe(750);
    expect(lerValorEmReais('1.000,00')).toBe(100000);
    expect(lerValorEmReais('10')).toBe(1000);
    for (const ruim of ['', '0', 'abc', '1,234', '-5']) expect(lerValorEmReais(ruim)).toBeNull();
  });

  it('descrição (26-02) entra dentro do campo 26, sem acento, e corta para caber em 99', () => {
    const chave = '123e4567-e12b-12d1-a456-426655440000';
    const c = pixCopiaECola({ chave, nome: 'N', cidade: 'C', descricao: 'Apoio @rafa.gol' });
    expect(c).toContain('26770014br.gov.bcb.pix0136' + chave + '0215Apoio @rafa.gol');
    expect(c.slice(-4)).toBe(crc16Pix(c.slice(0, -4)));
    const longo = pixCopiaECola({ chave, nome: 'N', cidade: 'C', descricao: 'Apoio @' + 'x'.repeat(60) });
    expect(longo.slice(6, 8)).toBe('26');
    expect(Number(longo.slice(8, 10))).toBe(99);
  });
});
