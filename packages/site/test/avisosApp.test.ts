import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/dados.js', () => ({ BASE_API: 'https://borda/', VAPID_PUBLICA: 'AQID' }));
vi.mock('../src/instalacao.js', () => ({ ehIos: () => false }));
const { ativarAvisos, renovarAvisos, timesComAviso, treinoComAviso } = await import('../src/avisosApp.js');

const CHAVE = 'varzeao:avisos';
let guarda: Map<string, string>;
let pedidos: { url: string; corpo: Record<string, unknown> }[];
let atual: ReturnType<typeof assinatura> | null;
let status: number;

const assinatura = (endpoint: string, chave = [1, 2, 3]) => ({
  endpoint,
  options: { applicationServerKey: Uint8Array.from(chave).buffer },
  toJSON: () => ({ endpoint }),
  unsubscribe: async () => {
    atual = null;
    return true;
  },
});
const guardado = () => JSON.parse(guarda.get(CHAVE) ?? 'null');

beforeEach(() => {
  guarda = new Map();
  pedidos = [];
  status = 200;
  atual = assinatura('https://push/1');
  const notificacao = { permission: 'granted', requestPermission: async () => 'granted' };
  const pushManager = { getSubscription: async () => atual, subscribe: async () => (atual = assinatura('https://push/novo')) };
  vi.stubGlobal('localStorage', { getItem: (k: string) => guarda.get(k) ?? null, setItem: (k: string, v: string) => guarda.set(k, v), removeItem: (k: string) => guarda.delete(k) });
  vi.stubGlobal('Notification', notificacao);
  vi.stubGlobal('window', { PushManager: 1, Notification: notificacao });
  vi.stubGlobal('navigator', { userAgent: 'x', serviceWorker: { ready: Promise.resolve({ pushManager }) } });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    pedidos.push({ url, corpo: JSON.parse(String(init.body)) });
    return new Response('{}', { status });
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('Avisos do App no aparelho (ADR-0042)', () => {
  it('salvar guarda os Times; recusado pela borda, nada muda no aparelho', async () => {
    await ativarAvisos(['ONC', 'GAT']);
    expect(timesComAviso()).toEqual(['ONC', 'GAT']);
    status = 400;
    await expect(ativarAvisos(['CAP'])).rejects.toThrow();
    expect(timesComAviso()).toEqual(['ONC', 'GAT']);
  });

  it('com os Avisos desligados, abrir o App não registra nada', async () => {
    await renovarAvisos();
    expect(pedidos).toEqual([]);
  });

  it('quem ligou antes desta versão é registrado de novo ao abrir, uma vez', async () => {
    guarda.set(CHAVE, JSON.stringify({ times: ['ONC'] }));
    await renovarAvisos();
    await renovarAvisos();
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]).toMatchObject({ url: 'https://borda/avisos', corpo: { times: ['ONC'], assinatura: { endpoint: 'https://push/1' } } });
  });

  it('endereço trocado, sumido ou feito com outra chave: registra o novo', async () => {
    await ativarAvisos(['ONC']);
    atual = assinatura('https://push/2');
    await renovarAvisos();
    expect(guardado().endpoint).toBe('https://push/2');
    atual = null;
    await renovarAvisos();
    expect(guardado().endpoint).toBe('https://push/novo');
    atual = assinatura('https://push/3', [9, 9, 9]);
    await renovarAvisos();
    expect(atual!.endpoint).toBe('https://push/novo');
    expect(pedidos).toHaveLength(3);
  });

  it('registra de novo depois de um dia', async () => {
    await ativarAvisos(['ONC']);
    guarda.set(CHAVE, JSON.stringify({ ...guardado(), em: Date.now() - 25 * 3600_000 }));
    await renovarAvisos();
    expect(pedidos).toHaveLength(2);
  });

  it('Vínculo feito depois liga os Avisos pessoais e mantém a Hora do Treino (ADR-0111, ADR-0159)', async () => {
    guarda.set(CHAVE, JSON.stringify({ times: ['ONC'], treino: true, endpoint: 'https://push/1', em: Date.now() }));
    guarda.set('varzeao:vinculo', JSON.stringify({ sessao: 's', jogadorId: '42' }));
    await renovarAvisos();
    expect(pedidos[0]!.corpo).toMatchObject({ sessao: 's', treino: true, times: ['ONC'] });
    expect(guardado().pessoa).toBe('42');
    expect(treinoComAviso()).toBe(true);
  });
});
