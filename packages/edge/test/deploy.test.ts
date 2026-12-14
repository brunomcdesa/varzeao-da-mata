import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A borda empacota o shared e partes do worker. Se o workflow "borda" não roda quando eles mudam,
 * a borda fica com regras velhas (caso do Gorro de Natal, ADR-0150: o site mostrava, a borda
 * recusava a compra com "Esse Item não está na Loja.").
 */
describe('workflow da borda', () => {
  const yml = readFileSync(new URL('../../../.github/workflows/borda.yml', import.meta.url), 'utf8');
  const caminhos = [...(yml.match(/paths: \[([^\]]+)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]!);

  it('publica de novo quando muda qualquer pacote que a borda importa', () => {
    const fontes = readdirSync(new URL('../src/', import.meta.url)).filter((f) => f.endsWith('.ts'));
    const importados = new Set<string>();
    for (const f of fontes) {
      const codigo = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
      if (/from '@liga\/shared'/.test(codigo)) importados.add('packages/shared/src/**');
      if (/from '\.\.\/\.\.\/worker\/src\//.test(codigo)) importados.add('packages/worker/src/**');
    }
    expect(importados.size).toBeGreaterThan(0);
    for (const c of importados) expect(caminhos).toContain(c);
    expect(caminhos).toContain('packages/edge/**');
  });
});
