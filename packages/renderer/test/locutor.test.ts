import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lerWavMono } from '../src/audio.js';
import { SemVoz, criarLocutor } from '../scripts/locutor.js';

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
    expect(pedidos).toBe(3); // um no principal, um no lite e um na reserva, sem insistir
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
