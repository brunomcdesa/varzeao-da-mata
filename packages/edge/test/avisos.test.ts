import { describe, expect, it } from 'vitest';
import { generateVAPIDKeys } from 'web-push-neo';
import { TIMES, type MomentosDoAoVivo, type PartidaNoCalendario } from '@liga/shared';
import {
  CHAVE_FILA,
  ENVIOS_POR_MINUTO,
  avisosDoMinuto,
  endpointValido,
  janelaDoMinuto,
  lerAtivacao,
  pertoDeUmJogo,
  rodarAvisos,
  rotaDosAvisos,
  type AmbienteDosAvisos,
} from '../src/avisos.js';

// Apito às 14h de Brasília (17h UTC).
const APITO = '2026-11-21T17:00:00.000Z';
const em = (min: number, s = 5) => new Date(Date.parse(APITO) + min * 60_000 + s * 1000);

const partida = (o: Partial<PartidaNoCalendario> = {}): PartidaNoCalendario => ({
  id: 7,
  rodada: 1,
  fase: 'LIGA',
  apito: APITO,
  mandante: 'CAP',
  visitante: 'ONC',
  situacao: 'AGENDADA',
  classico: true,
  escalada: true,
  ...o,
});

const momentos: MomentosDoAoVivo = {
  gols: [
    { lado: 'visitante', emMs: 75_000, placar: { mandante: 0, visitante: 1 } },
    { lado: 'mandante', emMs: 200_000, placar: { mandante: 1, visitante: 1 } },
  ],
  fimMs: 300_000,
  placar: { mandante: 1, visitante: 1 },
};

describe('avisosDoMinuto', () => {
  it('avisa a Escalação uma vez, entre o Corte e o Apito', () => {
    const [a] = avisosDoMinuto([partida()], em(-29), new Map(), new Set());
    expect(a).toMatchObject({ tipo: 'ESCALACAO', times: ['CAP', 'ONC'], titulo: 'Saiu a Escalação', url: '#/partida/7' });
    expect(a!.corpo).toBe('Capivara × Onça, às 14h. Veja quem entra em campo.');
    expect(avisosDoMinuto([partida()], em(-28), new Map(), new Set([7]))).toEqual([]);
    expect(avisosDoMinuto([partida({ escalada: false })], em(-28), new Map(), new Set())).toEqual([]);
    expect(avisosDoMinuto([partida()], em(-45), new Map(), new Set())).toEqual([]);
  });

  it('Amistoso (ADR-0129): os mesmos Avisos, com "Amistoso" na frente', () => {
    const [a] = avisosDoMinuto([partida({ amistoso: true, fase: 'MATA_MATA' })], em(-29), new Map(), new Set());
    expect(a!.corpo).toBe('Amistoso: Capivara × Onça, às 14h. Veja quem entra em campo.');
    expect(avisosDoMinuto([partida({ amistoso: true })], em(-5), new Map(), new Set([7]))[0]!.titulo).toBe('Daqui a 5 min: Amistoso: Capivara × Onça');
  });

  it('avisa o jogo 5 min antes do Apito, para pegar o Ao Vivo desde o começo', () => {
    const avisos = avisosDoMinuto([partida()], em(-5), new Map(), new Set([7]));
    expect(avisos.map((a) => a.tipo)).toEqual(['APITO']);
    expect(avisos[0]!.titulo).toBe('Daqui a 5 min: Capivara × Onça');
    expect(avisosDoMinuto([partida()], em(-4), new Map(), new Set([7]))).toEqual([]);
    expect(avisosDoMinuto([partida()], em(0), new Map(), new Set([7]))).toEqual([]);
  });

  it('avisa o gol no minuto seguinte ao que ele aparece no Ao Vivo, nunca antes', () => {
    const m = new Map([[7, momentos]]);
    // Gol da Onça aos 1:15 do Ao Vivo: no minuto 1 ainda não apareceu.
    expect(avisosDoMinuto([partida()], em(1), m, new Set()).map((a) => a.tipo)).toEqual([]);
    const [gol] = avisosDoMinuto([partida()], em(2), m, new Set());
    expect(gol).toMatchObject({ tipo: 'GOL', titulo: 'GOL da Onça!', corpo: 'Capivara 0 × 1 Onça' });
    expect(avisosDoMinuto([partida()], em(4), m, new Set())[0]).toMatchObject({ titulo: 'GOL da Capivara!', corpo: 'Capivara 1 × 1 Onça' });
  });

  it('avisa o fim do Ao Vivo com o placar e os pênaltis', () => {
    const comPenaltis = new Map([[7, { ...momentos, fimMs: 420_000, penaltis: { mandante: 4, visitante: 3 } }]]);
    const [fim] = avisosDoMinuto([partida({ fase: 'MATA_MATA' })], em(7), comPenaltis, new Set());
    expect(fim).toMatchObject({ tipo: 'FIM', titulo: 'Fim de jogo', corpo: 'Capivara 1 × 1 Onça (pênaltis 4 × 3)' });
  });

  it('a janela é o minuto que acabou de fechar', () => {
    const j = janelaDoMinuto(new Date('2026-11-21T17:02:30.000Z'));
    expect(new Date(j.fim).toISOString()).toBe('2026-11-21T17:02:00.000Z');
    expect(j.fim - j.inicio).toBe(60_000);
  });
});

describe('pertoDeUmJogo', () => {
  it('só perto dos horários de jogo (Brasília)', () => {
    expect(pertoDeUmJogo(em(-30))).toBe(true);
    expect(pertoDeUmJogo(em(8))).toBe(true);
    expect(pertoDeUmJogo(new Date('2026-11-21T06:00:00.000Z'))).toBe(false);
  });

  it('na T2 há jogo de hora em hora, das 11h às 18h: os ímpares também têm Avisos', () => {
    // 11h, 13h, 15h e 17h de Brasília (14h, 16h, 18h e 20h UTC), na Escalação e logo depois do Apito.
    for (const h of [14, 16, 18, 20]) {
      expect(pertoDeUmJogo(new Date(`2026-11-21T${String(h - 1)}:40:00.000Z`))).toBe(true);
      expect(pertoDeUmJogo(new Date(`2026-11-21T${h}:05:00.000Z`))).toBe(true);
    }
    // Antes das 8h30 e depois das 18h15 de Brasília, nada.
    expect(pertoDeUmJogo(new Date('2026-11-21T11:00:00.000Z'))).toBe(false);
    expect(pertoDeUmJogo(new Date('2026-11-21T21:30:00.000Z'))).toBe(false);
  });

  it('com 20 Times (ADR-0093), os jogos das 9h e das 10h também têm Avisos', () => {
    for (const hora of ['11:40', '12:05', '12:40', '13:05']) expect(pertoDeUmJogo(new Date(`2026-12-15T${hora}:00.000Z`))).toBe(true);
  });
});

describe('ativação dos Avisos', () => {
  const assinatura = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'BPx', auth: 'Ax' } };
  it('aceita um endereço https e Times que existem', () => {
    expect(lerAtivacao({ assinatura, times: ['ONC', 'ONC', 'BES'] })?.times).toEqual(['ONC', 'BES']);
  });
  it('dá para seguir todos os Times da Liga, também com 20 (ADR-0093)', () => {
    expect(TIMES.length).toBeGreaterThan(16);
    expect(lerAtivacao({ assinatura, times: [...TIMES] })?.times).toEqual([...TIMES]);
  });
  it('"Hora do Treino" (ADR-0159) só liga quando vem true', () => {
    expect(lerAtivacao({ assinatura, times: ['ONC'] })?.treino).toBe(false);
    expect(lerAtivacao({ assinatura, times: ['ONC'], treino: 'sim' })?.treino).toBe(false);
    expect(lerAtivacao({ assinatura, times: ['ONC'], treino: true })?.treino).toBe(true);
  });
  it('recusa sem Time, com Time inventado ou endereço estranho', () => {
    expect(lerAtivacao({ assinatura, times: [] })).toBeNull();
    expect(lerAtivacao({ assinatura, times: ['XXX'] })).toBeNull();
    expect(lerAtivacao({ assinatura: { ...assinatura, endpoint: 'http://fcm.googleapis.com/x' }, times: ['ONC'] })).toBeNull();
    expect(endpointValido('https://localhost/x')).toBe(false);
    expect(endpointValido('https://web.push.apple.com/abc')).toBe(true);
  });
});

// ------------------------------------------------------------------ cron, com cifra de verdade

const b64url = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString('base64url');

async function chaves() {
  const vapid = await generateVAPIDKeys();
  const aparelho = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  return {
    publica: vapid.publicKey,
    privada: vapid.privateKey,
    p256dh: b64url((await crypto.subtle.exportKey('raw', aparelho.publicKey)) as ArrayBuffer),
    auth: b64url(crypto.getRandomValues(new Uint8Array(16))),
  };
}

function kv() {
  const m = new Map<string, string>();
  return {
    m,
    async get(k: string, tipo?: string) {
      const v = m.get(k);
      return v === undefined ? null : tipo === 'json' ? JSON.parse(v) : v;
    },
    async put(k: string, v: string) {
      m.set(k, v);
    },
    async delete(k: string) {
      m.delete(k);
    },
  };
}
const r2 = (objs: Record<string, unknown>) => ({
  async get(k: string) {
    return k in objs ? { json: async () => structuredClone(objs[k]) } : null;
  },
});

describe('rodarAvisos', () => {
  it('manda o gol para quem segue os Times, esquece quem sumiu e enfileira o excesso', async () => {
    const c = await chaves();
    const AGENDA = kv();
    const env = {
      AGENDA,
      PUBLICO: r2({ 'dados/liga.json': { temporada: { numero: 2 }, calendario: [partida()] } }),
      PRIVADO: r2({ 'partidas/7.json': { momentos } }),
      DATABASE_URL: 'postgres://x',
      VAPID_PUBLICA: c.publica,
      VAPID_PRIVADA: c.privada,
    } as unknown as AmbienteDosAvisos;
    const total = ENVIOS_POR_MINUTO + 5;
    const aparelhos = Array.from({ length: total }, (_, i) => ({ endpoint: `https://push.exemplo.com/${String(i).padStart(3, '0')}`, p256dh: c.p256dh, auth: c.auth }));
    const consultas: { sql: string; params: unknown[] }[] = [];
    const banco = {
      async query(sql: string, params: unknown[] = []) {
        consultas.push({ sql, params });
        return { rows: sql.startsWith('SELECT') ? aparelhos : [] };
      },
    };
    const enviados: { url: string; headers: Headers }[] = [];
    const f = (async (url: string, init: RequestInit) => {
      enviados.push({ url, headers: new Headers(init.headers) });
      return new Response(null, { status: url.endsWith('/000') ? 410 : 201 });
    }) as unknown as typeof fetch;

    const feitos = await rodarAvisos(env, em(2), (fn) => fn(banco as never), f);

    expect(consultas[0]!.params[0]).toEqual(['CAP', 'ONC']);
    expect(enviados).toHaveLength(ENVIOS_POR_MINUTO);
    expect(feitos).toBe(ENVIOS_POR_MINUTO - 1);
    expect(enviados[0]!.headers.get('content-encoding')).toBe('aes128gcm');
    expect(enviados[0]!.headers.get('authorization')).toMatch(/^vapid t=/);
    expect(consultas.some((q) => q.sql.startsWith('DELETE') && q.params[0] === 'https://push.exemplo.com/000')).toBe(true);
    expect(JSON.parse(AGENDA.m.get(CHAVE_FILA)!)).toHaveLength(5);

    // No minuto seguinte, sem gol novo, esvazia a fila.
    enviados.length = 0;
    await rodarAvisos(env, em(3), (fn) => fn(banco as never), f);
    expect(enviados).toHaveLength(5);
    expect(AGENDA.m.has(CHAVE_FILA)).toBe(false);
  });

  it('sem a chave VAPID, fica desligado', async () => {
    const env = { AGENDA: kv(), PUBLICO: r2({}), PRIVADO: r2({}) } as unknown as AmbienteDosAvisos;
    expect(await rodarAvisos(env, em(2), async () => [] as never)).toBe(0);
  });
});

describe('só a partir da Temporada 2', () => {
  const env = (numero: number, ativa?: number) =>
    ({
      AGENDA: kv(),
      PUBLICO: r2({ 'dados/liga.json': { temporada: { numero }, ...(ativa ? { ativa: { numero: ativa, times: [] } } : {}), calendario: [partida()] } }),
      PRIVADO: r2({ 'partidas/7.json': { momentos } }),
      DATABASE_URL: 'postgres://x',
      VAPID_PUBLICA: 'pub',
      VAPID_PRIVADA: 'priv',
    }) as unknown as AmbienteDosAvisos;

  it('na T1, o cron não manda nada nem abre o banco', async () => {
    let abriu = false;
    const n = await rodarAvisos(env(1), em(2), async () => {
      abriu = true;
      return [] as never;
    });
    expect(n).toBe(0);
    expect(abriu).toBe(false);
  });

  it('na T1, a ativação é recusada', async () => {
    const req = new Request('https://borda/avisos', { method: 'POST', body: JSON.stringify({ assinatura: { endpoint: 'https://push.exemplo.com/1', keys: { p256dh: 'B', auth: 'A' } }, times: ['ONC'] }) });
    const r = await rotaDosAvisos(req, env(1), async () => undefined as never, {});
    expect(r!.status).toBe(409);
  });

  it('na Pré-temporada da T2 (atual ainda a 1, Inscrição já na 2), a ativação passa (ADR-0068)', async () => {
    const req = new Request('https://borda/avisos', { method: 'POST', body: JSON.stringify({ assinatura: { endpoint: 'https://push.exemplo.com/1', keys: { p256dh: 'B', auth: 'A' } }, times: ['ONC'] }) });
    let abriu = false;
    const r = await rotaDosAvisos(req, env(1, 2), async () => {
      abriu = true;
      return undefined as never;
    }, {});
    expect(r!.status).not.toBe(409);
    expect(abriu).toBe(true);
  });
});

describe('Avisos pessoais (ADR-0111)', () => {
  const base = async () => {
    const c = await chaves();
    const AGENDA = kv();
    const env = {
      AGENDA,
      PUBLICO: r2({ 'dados/liga.json': { temporada: { numero: 3 }, calendario: [] } }),
      PRIVADO: r2({}),
      DATABASE_URL: 'postgres://x',
      VAPID_PUBLICA: c.publica,
      VAPID_PRIVADA: c.privada,
    } as unknown as AmbienteDosAvisos;
    return { c, AGENDA, env };
  };

  it('sem a marca no KV, o cron não abre o banco; com ela, manda a fila pessoal e tira a marca', async () => {
    const { c, AGENDA, env } = await base();
    let abriu = 0;
    const banco = {
      async query(sql: string) {
        abriu++;
        return { rows: sql.includes('aviso_pessoal') ? [{ id: 9, tipo: 'CONVITE', titulo: 'Convite da Onça', corpo: 'x', url: '#/jogador/1', endpoint: 'https://push.exemplo.com/p', p256dh: c.p256dh, auth: c.auth }] : [] };
      },
    };
    const enviados: Headers[] = [];
    const f = (async (_url: string, init: RequestInit) => {
      enviados.push(new Headers(init.headers));
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const meioDia = new Date('2026-12-01T05:00:00Z');
    expect(await rodarAvisos(env, meioDia, (fn) => fn(banco as never), f)).toBe(0);
    expect(abriu).toBe(0);
    AGENDA.m.set('aviso/pessoal', '1');
    expect(await rodarAvisos(env, meioDia, (fn) => fn(banco as never), f)).toBe(1);
    expect(AGENDA.m.has('aviso/pessoal')).toBe(false);
    // Sem topic: um pessoal não substitui outro pendente.
    expect(enviados[0]!.has('topic')).toBe(false);
  });

  it('no minuto de um gol, o Aviso pessoal sai junto e vale por um dia', async () => {
    const { c, AGENDA, env } = await base();
    Object.assign(env, { PUBLICO: r2({ 'dados/liga.json': { temporada: { numero: 3 }, calendario: [partida()] } }), PRIVADO: r2({ 'partidas/7.json': { momentos } }) });
    AGENDA.m.set('aviso/pessoal', '1');
    const aparelho = { endpoint: 'https://push.exemplo.com/p', p256dh: c.p256dh, auth: c.auth };
    const banco = {
      async query(sql: string) {
        return { rows: sql.includes('aviso_pessoal') ? [{ id: 9, tipo: 'PEDIDO', titulo: 'Pedido', corpo: 'x', url: '#/time/ONC', ...aparelho }] : sql.startsWith('SELECT') ? [aparelho] : [] };
      },
    };
    const ttls: string[] = [];
    const f = (async (_url: string, init: RequestInit) => {
      ttls.push(new Headers(init.headers).get('ttl')!);
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    await rodarAvisos(env, em(2), (fn) => fn(banco as never), f);
    expect(ttls).toContain('86400');
    expect(ttls).toContain('600');
  });

  it('com a sessão do Vínculo, a ativação liga o aparelho à pessoa; /avisos/pessoa liga depois', async () => {
    const { env } = await base();
    const consultas: { sql: string; params: unknown[] }[] = [];
    const banco = {
      async query(sql: string, params: unknown[] = []) {
        consultas.push({ sql, params });
        return { rows: [] };
      },
    };
    const pessoa = async (s: string) => (s === 'sessao-boa' ? '42' : null);
    const assinatura = { endpoint: 'https://push.exemplo.com/1', keys: { p256dh: 'B', auth: 'A' } };
    const r1 = await rotaDosAvisos(new Request('https://borda/avisos', { method: 'POST', body: JSON.stringify({ assinatura, times: ['ONC'], sessao: 'sessao-boa' }) }), env, (fn) => fn(banco as never), {}, pessoa);
    expect(r1!.status).toBe(200);
    expect(consultas.some((q) => q.sql.includes('SET jogador_id') && q.params[1] === '42')).toBe(true);
    const r2 = await rotaDosAvisos(new Request('https://borda/avisos/pessoa', { method: 'POST', body: JSON.stringify({ endpoint: assinatura.endpoint, sessao: 'sessao-ruim' }) }), env, (fn) => fn(banco as never), {}, pessoa);
    expect(r2!.status).toBe(400);
  });
});
