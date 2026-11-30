import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Nada pode passar da largura do celular. Um <select> mede a sua opção mais longa (um @ comprido
 * com "· sem Vínculo") e uma coluna de grid `auto` ou `1fr` cresce junto: a página toda alarga e
 * fica cortada à direita (Meu Time, nov/2026). As colunas com seletor ou @ comprido usam
 * minmax(0, 1fr), que deixa a coluna encolher até a tela.
 */
const css = readFileSync(new URL('../src/estilo.css', import.meta.url), 'utf8');
/** Todas as regras do seletor, juntas (ele pode aparecer em mais de um bloco). */
const bloco = (seletor: string) => {
  const partes: string[] = [];
  for (let i = css.indexOf(`\n${seletor} {`); i > -1; i = css.indexOf(`\n${seletor} {`, i + 1)) partes.push(css.slice(i, css.indexOf('}', i)));
  expect(partes.length, `regra ${seletor}`).toBeGreaterThan(0);
  return partes.join('\n');
};

describe('largura no celular', () => {
  it('o seletor nunca passa da largura de quem o contém', () => {
    expect(bloco('select')).toContain('max-width: 100%');
    expect(bloco('.escolha-t2 select')).toContain('width: 100%');
  });

  it.each(['.escolha-t2', '.cartao-mercado', '.pagina-jogador', '.comparar-com label', '.temporadas', '.temporada'])(
    '%s encolhe até a tela',
    (seletor) => {
      expect(bloco(seletor)).toContain('grid-template-columns: minmax(0, 1fr)');
    },
  );

  it('as duas colunas do Comparar encolhem juntas', () => {
    expect(bloco('.dupla')).toContain('grid-template-columns: repeat(2, minmax(0, 1fr))');
  });

  it('@ comprido quebra a linha nos cartões e no Comparar', () => {
    expect(bloco('.cartao-mercado .quem p')).toContain('overflow-wrap: anywhere');
    expect(bloco('.duelo thead th')).toContain('overflow-wrap: anywhere');
  });
});
