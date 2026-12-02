import { describe, expect, it } from 'vitest';
import { AVISOS_POR_IP_POR_HORA, rotaDoApoie } from '../src/apoie.js';
import type { Banco } from '../../worker/src/banco.js';

const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } });
const agora = new Date('2026-12-02T15:00:00Z');
function kv() {
  const m = new Map<string, string>();
  return { m, kv: { get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void m.set(k, v) } as unknown as Pick<KVNamespace, 'get' | 'put'> };
}
// Banco de mentira: só conta os INSERT do aviso.
function banco() {
  const inseridos: unknown[][] = [];
  const b: Banco = {
    query: async <R>(sql: string, p?: unknown[]) => {
      if (sql.startsWith('INSERT')) inseridos.push(p ?? []);
      return { rows: (sql.includes('count(*)') ? [{ n: 0 }] : []) as R[] };
    },
    executar: async () => {},
    transacao: (fn) => fn(b),
    fechar: async () => {},
  };
  return { inseridos, comBanco: <T>(fn: (x: Banco) => Promise<T>) => fn(b) };
}
const aviso = (corpo: unknown, ip = '1.2.3.4') => new Request('https://borda/apoie/aviso', { method: 'POST', body: JSON.stringify(corpo), headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip } });

describe('página Apoie na borda (ADR-0140)', () => {
  it('GET /apoie: chave do ambiente, com nome e cidade; sem chave, null', async () => {
    const { kv: k } = kv();
    const r = await rotaDoApoie(new Request('https://borda/apoie'), { PIX_CHAVE: ' abc-123 ' }, k, null, json, agora);
    expect(await r!.json()).toEqual({ chave: 'abc-123', nome: 'Varzeao da Mata', cidade: 'Londrina' });
    expect(await (await rotaDoApoie(new Request('https://borda/apoie'), {}, k, null, json, agora))!.json()).toEqual({ chave: null });
    expect(await rotaDoApoie(new Request('https://borda/outra'), {}, k, null, json, agora)).toBeNull();
  });

  it('POST /apoie/aviso guarda o aviso válido e recusa o inválido', async () => {
    const { kv: k } = kv();
    const { inseridos, comBanco } = banco();
    const ok = await rotaDoApoie(aviso({ username: '@Ana', valorCentavos: 500, nomePagador: 'Ana B' }), {}, k, comBanco, json, agora);
    expect(ok!.status).toBe(200);
    expect(inseridos).toEqual([['ana', 500, 'Ana B', agora.toISOString()]]);
    const ruim = await rotaDoApoie(aviso({ username: 'ana', valorCentavos: 0, nomePagador: 'Ana B' }), {}, k, comBanco, json, agora);
    expect(ruim!.status).toBe(400);
  });

  it(`no máximo ${AVISOS_POR_IP_POR_HORA} avisos por IP por hora`, async () => {
    const { kv: k } = kv();
    const { comBanco } = banco();
    for (let i = 0; i < AVISOS_POR_IP_POR_HORA; i++) expect((await rotaDoApoie(aviso({ username: `u${i}`, valorCentavos: 100, nomePagador: 'Ze Z' }), {}, k, comBanco, json, agora))!.status).toBe(200);
    expect((await rotaDoApoie(aviso({ username: 'mais', valorCentavos: 100, nomePagador: 'Ze Z' }), {}, k, comBanco, json, agora))!.status).toBe(429);
    expect((await rotaDoApoie(aviso({ username: 'outro', valorCentavos: 100, nomePagador: 'Ze Z' }, '5.6.7.8'), {}, k, comBanco, json, agora))!.status).toBe(200);
  });

  it('sem banco, 503', async () => {
    const { kv: k } = kv();
    expect((await rotaDoApoie(aviso({ username: 'a', valorCentavos: 1, nomePagador: 'Ze' }), {}, k, null, json, agora))!.status).toBe(503);
  });
});
