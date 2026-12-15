import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { codificarWav, lerWavMono } from '../src/audio.js';
import { SemVoz, criarLocutor, falaLonga, montarLotes } from '../scripts/locutor.js';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Locutor com Gemini', () => {
  it('cota do dia esgotada: o vídeo inteiro sai com a voz reserva', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
    vi.stubEnv('GEMINI_TTS_RPM', '10000');
    vi.stubEnv('LOCUTOR_RESERVA', 'mudo');
    vi.stubEnv('LOCUTOR', '');
    let pedidos = 0;
    vi.stubGlobal('fetch', async () => {
      pedidos++;
      return new Response(JSON.stringify({ error: { message: 'limit: 10 requests per day on Free Tier. Please retry in 11h15m6s' } }), { status: 429 });
    });
    const locutor = criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini');
    const falas = [
      { texto: 'O meia vai pela ponta... cruzou!', tom: 'normal' as const },
      { texto: 'Gooool da Onça!', tom: 'grito' as const },
    ];
    const wavs = await locutor.falarTodas(falas);
    expect(wavs).toHaveLength(2);
    expect(wavs.every((w) => lerWavMono(w).amostras.length > 0)).toBe(true);
    expect(pedidos).toBe(5); // um no principal, um no lite e um em cada reserva, sem insistir
  });

  it('cota do modelo principal esgotada: usa o modelo lite com a mesma voz', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
    vi.stubEnv('GEMINI_TTS_RPM', '10000');
    vi.stubEnv('LOCUTOR_RESERVA', 'mudo');
    vi.stubEnv('LOCUTOR', '');
    const modelos: string[] = [];
    vi.stubGlobal('fetch', async (_: string, init: { body: string }) => {
      const corpo = JSON.parse(init.body) as { model: string };
      modelos.push(corpo.model);
      if (corpo.model !== 'gemini-3.8-flash-lite-tts') {
        return new Response(JSON.stringify({ error: { message: 'limit: 100 requests per day on Tier 1. Please retry in 12h46m9s' } }), { status: 429 });
      }
      throw new Error('lite chamado');
    });
    const locutor = criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini');
    await expect(locutor.falarTodas([{ texto: 'Bola rolando!', tom: 'normal' }])).rejects.toThrow('lite chamado');
    expect(modelos).toEqual(['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']);
  });

  it('Ao Vivo: as falas novas vão em pedidos de até `porPedido` (ADR-0059)', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
    vi.stubEnv('GEMINI_TTS_RPM', '10000');
    vi.stubEnv('LOCUTOR_RESERVA', 'mudo');
    vi.stubEnv('LOCUTOR', '');
    const corpos: string[] = [];
    vi.stubGlobal('fetch', async (_: string, init: { body: string }) => {
      corpos.push(init.body);
      return new Response(JSON.stringify({ error: { message: 'limit: 100 requests per day on Tier 1. Please retry in 12h46m9s' } }), { status: 429 });
    });
    const locutor = criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini');
    const falas = Array.from({ length: 45 }, (_, i) => ({ texto: `Lance ${i + 1} termina aqui.`, tom: 'normal' as const }));
    await locutor.falarTodas(falas, undefined, 20);
    expect(corpos[0]).toContain('Lance 20 termina');
    expect(corpos[0]).not.toContain('Lance 21 termina');
  });

  it('Ao Vivo exige voz: sem cota nos dois modelos, falha em vez de sair mudo (ADR-0132)', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
    vi.stubEnv('GEMINI_TTS_RPM', '10000');
    vi.stubEnv('LOCUTOR_RESERVA', 'mudo');
    vi.stubEnv('LOCUTOR', '');
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: { message: 'limit: 100 requests per day on Tier 1. Please retry in 11h15m6s' } }), { status: 429 }));
    const locutor = criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini');
    await expect(locutor.falarTodas([{ texto: 'Bola rolando!', tom: 'normal' }], undefined, 20, { exigirVoz: true })).rejects.toBeInstanceOf(SemVoz);
  });

  it('cota do principal e do lite esgotada: a reserva fala pela API antiga com a voz pronta do Narrador (ADR-0133)', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
    vi.stubEnv('GEMINI_TTS_RPM', '10000');
    vi.stubEnv('LOCUTOR_RESERVA', 'mudo');
    vi.stubEnv('LOCUTOR', '');
    const urls: string[] = [];
    let corpoReserva = '';
    vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
      urls.push(url);
      if (url.includes(':generateContent')) {
        corpoReserva = init.body;
        const pcm = new Int16Array(24000).map((_, i) => (i > 2400 && i < 21600 ? Math.round(8000 * Math.sin(i / 5)) : 0));
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: Buffer.from(pcm.buffer).toString('base64') } }] } }] }));
      }
      return new Response(JSON.stringify({ error: { message: 'limit: 100 requests per day on Tier 1. Please retry in 11h15m6s' } }), { status: 429 });
    });
    const locutor = criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini', 'pt-br-storyteller-10', 'Locutor veterano de rádio.');
    const [wav] = await locutor.falarTodas([{ texto: 'Bola rolando!', tom: 'normal' }], undefined, 20, { exigirVoz: true });
    expect(urls.at(-1)).toContain('gemini-3.1-flash-tts-preview:generateContent');
    expect(JSON.parse(corpoReserva).generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName).toBe('Charon');
    expect(lerWavMono(wav!).amostras.length).toBeGreaterThan(0);
  });
});

describe('Mais modelos de reserva (ADR-0184)', () => {
  const comReservas = (responder: (modelo: string) => Response) => {
    vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
    vi.stubEnv('GEMINI_TTS_RPM', '1000000');
    vi.stubEnv('LOCUTOR_RESERVA', 'mudo');
    vi.stubEnv('LOCUTOR', '');
    const usados: string[] = [];
    vi.stubGlobal('fetch', async (url: string, init: { body: string }) => {
      const modelo = /models\/([^:]+):/.exec(url)?.[1] ?? (JSON.parse(init.body) as { model: string }).model;
      usados.push(modelo);
      return responder(modelo);
    });
    return usados;
  };
  const semCota = () => new Response(JSON.stringify({ error: { message: 'limit: 100 requests per day on Tier 1. Please retry in 11h15m6s' } }), { status: 429 });
  const desligado = () => new Response(JSON.stringify({ error: { code: 404, message: 'model is not found' } }), { status: 404 });
  const voz = () => {
    const pcm = new Int16Array(24000).map((_, i) => Math.round(8000 * Math.sin(i / 5)));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: Buffer.from(pcm.buffer).toString('base64') } }] } }] }));
  };
  const falar = () => criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini').falarTodas([{ texto: 'Bola rolando!', tom: 'normal' }], undefined, 20, { exigirVoz: true });

  it('sem cota nos três primeiros, o 2.5 flash narra; sem ele, o 2.5 pro', async () => {
    const usados = comReservas((m) => (m === 'gemini-2.5-pro-preview-tts' ? voz() : semCota()));
    expect(await falar()).toHaveLength(1);
    expect(usados).toEqual(['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts']);
  });

  it('um modelo de reserva desligado pelo Google passa a vez para o próximo', async () => {
    const usados = comReservas((m) => (m === 'gemini-3.1-flash-tts-preview' ? desligado() : m === 'gemini-2.5-flash-preview-tts' ? voz() : semCota()));
    expect(await falar()).toHaveLength(1);
    expect(usados.at(-1)).toBe('gemini-2.5-flash-preview-tts');
  });

  it('regravar (LOCUTOR_EXIGIR_VOZ): sem voz nenhuma, o Reels falha em vez de sair mudo de novo', async () => {
    comReservas(semCota);
    vi.stubEnv('LOCUTOR_EXIGIR_VOZ', 'sim');
    await expect(criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini').falarTodas([{ texto: 'Bola rolando!', tom: 'normal' }])).rejects.toBeInstanceOf(SemVoz);
  });

  it('todos sem cota ou desligados: quem exige voz recebe SemVoz', async () => {
    comReservas((m) => (m.includes('2.5') ? desligado() : semCota()));
    await expect(falar()).rejects.toBeInstanceOf(SemVoz);
  });
});

describe('Cota da voz sem desperdício (ADR-0183)', () => {
  const ABERTURA = 'Tiago Turbo na área! Melhores momentos! É Copa! Fase do Clássico: Gato contra Rato!';
  const semCota = () => new Response(JSON.stringify({ error: { message: 'limit: 100 requests per day on Tier 1. Please retry in 12h46m9s' } }), { status: 429 });
  /** Responde com um tom por fala, separados por 1 s de silêncio (ou sem pausa nenhuma). */
  const audio = (n: number, comPausas = true) => {
    const partes: number[] = [];
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < 48000; i++) partes.push(Math.sin(i / 35) * 0.5);
      if (comPausas && k < n - 1) for (let i = 0; i < 48000; i++) partes.push(0);
    }
    const s = Float32Array.from(partes);
    return new Response(JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'audio', data: Buffer.from(codificarWav(s, s)).toString('base64') }] }] }));
  };
  const ambiente = () => {
    vi.stubEnv('GEMINI_API_KEY', 'chave-de-teste');
    vi.stubEnv('GEMINI_TTS_RPM', '1000000');
    vi.stubEnv('LOCUTOR_RESERVA', 'mudo');
    vi.stubEnv('LOCUTOR', '');
  };
  const textosDe = (init: { body: string }) => (JSON.parse(init.body).input?.[0].content ?? []).map((c: { text: string }) => c.text.split('\n')[0]) as string[];

  it('fala longa: várias frases ou muito texto; um grito com duas frases ainda é curta', () => {
    expect(falaLonga(ABERTURA)).toBe(true);
    expect(falaLonga('A Coruja era o favorito, com 41 por cento, mas quem criou mais foi o Tucano: 4 chutes, contra 2.')).toBe(true);
    expect(falaLonga('Gooooool do Gato! Acelera, torcida!')).toBe(false);
    expect(falaLonga('O meia do Rato tenta a jogada...')).toBe(false);
  });

  it('as longas vão sozinhas e as curtas juntas, até o limite do pedido, sem perder nenhuma', () => {
    const falas = [{ texto: ABERTURA }, ...Array.from({ length: 25 }, (_, i) => ({ texto: `Lance ${i + 1}.` }))];
    const lotes = montarLotes(falas);
    expect(lotes.map((l) => l.length)).toEqual([1, 20, 5]);
    expect(lotes.flat()).toHaveLength(falas.length);
  });

  it('devolve as falas na ordem pedida e pede a fala repetida uma vez só', async () => {
    ambiente();
    const pedidos: string[][] = [];
    vi.stubGlobal('fetch', async (_: string, init: { body: string }) => {
      const t = textosDe(init);
      pedidos.push(t);
      return audio(t.length);
    });
    const falas = ['Pra fora!', ABERTURA, 'Pegou!', 'Pra fora!'].map((texto) => ({ texto, tom: 'normal' as const }));
    const wavs = await criarLocutor(mkdtempSync(join(tmpdir(), 'locutor-')), 'gemini').falarTodas(falas);
    expect(pedidos).toEqual([[ABERTURA], ['Pra fora!', 'Pegou!']]);
    expect(wavs).toHaveLength(4);
    expect(wavs[3]).toEqual(wavs[0]);
  });

  it('cota acaba no meio de um lote dividido: a parte pronta fica no cache e não é paga de novo', async () => {
    ambiente();
    const pasta = mkdtempSync(join(tmpdir(), 'locutor-'));
    const falas = ['Um lance.', 'Dois lances.', 'Três lances.', 'Quatro lances.'].map((texto) => ({ texto, tom: 'normal' as const }));
    let n = 0;
    // O lote de 4 volta sem pausas (corte falha), a 1ª metade dá certo e a cota acaba na 2ª.
    vi.stubGlobal('fetch', async () => (++n === 1 ? audio(4, false) : n === 2 ? audio(2) : semCota()));
    await expect(criarLocutor(pasta, 'gemini').falarTodas(falas, undefined, 20, { exigirVoz: true })).rejects.toBeInstanceOf(SemVoz);
    const pedidos: string[][] = [];
    vi.stubGlobal('fetch', async (_: string, init: { body: string }) => {
      const t = textosDe(init);
      pedidos.push(t);
      return audio(t.length);
    });
    expect(await criarLocutor(pasta, 'gemini').falarTodas(falas, undefined, 20, { exigirVoz: true })).toHaveLength(4);
    expect(pedidos).toEqual([['Três lances.', 'Quatro lances.']]);
  });

  it('os áudios que falharam não ficam na pasta do cache, e a sobra antiga é apagada', async () => {
    ambiente();
    const pasta = join(mkdtempSync(join(tmpdir(), 'locutor-')), 'locutor');
    mkdirSync(join(pasta, 'falhas'), { recursive: true });
    writeFileSync(join(pasta, 'falhas', 'velho.wav'), 'x');
    let n = 0;
    vi.stubGlobal('fetch', async () => (++n === 1 ? audio(2, false) : audio(1)));
    await criarLocutor(pasta, 'gemini').falarTodas([{ texto: 'Um lance.', tom: 'normal' }, { texto: 'Dois lances.', tom: 'normal' }]);
    expect(existsSync(join(pasta, 'falhas'))).toBe(false);
    expect(existsSync(join(pasta, '..', 'locutor-falhas'))).toBe(true);
  });
});
