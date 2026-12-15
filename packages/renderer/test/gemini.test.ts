import { describe, expect, it, vi } from 'vitest';

// Nos testes não há limite real de pedidos por minuto.
process.env.GEMINI_TTS_RPM = '10000';
import { codificarWav, lerWavMono } from '../src/audio.js';
import { CotaDiariaEsgotada, ESTILO, ESTILO_CURTO, estiloDe, dividirPorSilencio, falarLoteGemini, falarVariasGemini, pedidoGeminiVarias, esperaPedida, extrairAudio, para48k, pedidoGemini, paraFalar, pedidoAntigo, SEPARADOR } from '../scripts/gemini.js';

describe('Gemini TTS', () => {
  it('monta o pedido com voz, estilo do tom e texto separados', () => {
    const p = pedidoGemini('Gooool da Capivara!', 'grito', 'Lumi', 'gemini-3.8-flash-tts') as any;
    expect(p.model).toBe('gemini-3.8-flash-tts');
    expect(p.generation_config.speech_config[0].voice).toBe('Lumi');
    const conteudo = p.input[0].content[0];
    expect(conteudo.text).toBe('Gooool da Capivara!');
    expect(conteudo.annotations[0]).toEqual({ type: 'speech_metadata', style: ESTILO.grito });
    expect(p.response_format.type).toBe('audio');
  });

  it('jeito do Narrador vai antes da emoção do momento, no pedido avulso e no lote', () => {
    const jeito = 'Narrador veterano, fala pausada.';
    expect(estiloDe('grito', 'pt-br-storyteller-10', jeito)).toBe(`${jeito} ${ESTILO_CURTO.grito}`);
    const avulso = pedidoGemini('Gol!', 'grito', 'pt-br-storyteller-10', 'm', jeito) as any;
    expect(avulso.input[0].content[0].annotations[0].style).toBe(`${jeito} ${ESTILO_CURTO.grito}`);
    const lote = pedidoGeminiVarias([{ texto: 'a', tom: 'normal' }, { texto: 'b', tom: 'animado' }], 'pt-br-storyteller-10', 'm', jeito) as any;
    expect(lote.input[0].content.map((c: any) => c.annotations[0].style)).toEqual([`${jeito} ${ESTILO_CURTO.normal}`, `${jeito} ${ESTILO_CURTO.animado}`]);
  });

  it('sem jeito, o estilo de sempre: longo para voz pronta, curto para Voice design', () => {
    expect(estiloDe('grito', 'Lumi')).toBe(ESTILO.grito);
    expect(estiloDe('grito', 'voice_abc')).toBe(ESTILO_CURTO.grito);
  });

  it('acha o áudio na resposta e converte 24 kHz para 48 kHz', () => {
    // WAV 24 kHz mono de 0,1 s (codificarWav grava a 48 kHz: ajusta o cabeçalho para 24 kHz)
    const s = new Float32Array(2400).map((_, i) => Math.sin(i / 5) * 0.5);
    const wav = codificarWav(s, s);
    const v = new DataView(wav.buffer);
    v.setUint32(24, 24000, true);
    v.setUint32(28, 24000 * 4, true);
    const resposta = {
      steps: [
        { type: 'thought' },
        { type: 'model_output', content: [{ type: 'text' }, { type: 'audio', data: Buffer.from(wav).toString('base64') }] },
      ],
    };
    const convertido = lerWavMono(para48k(extrairAudio(resposta)));
    expect(convertido.taxa).toBe(48000);
    expect(convertido.amostras.length).toBe(4800);
    expect(convertido.amostras[200]).toBeCloseTo(s[100]!, 2);
  });

  it('avisa quando a resposta não tem áudio', () => {
    expect(() => extrairAudio({ steps: [{ type: 'model_output', content: [] }] })).toThrow(/não trouxe áudio/);
  });

  it('lê quanto tempo a API pediu para esperar', () => {
    expect(esperaPedida('Rate limit exceeded ... Please retry in 19s or upgrade')).toBe(19);
    expect(esperaPedida('Please retry in 2.5s')).toBe(2.5);
    expect(esperaPedida('erro qualquer')).toBeNull();
    expect(esperaPedida('Please retry in 11h15m6s or upgrade')).toBe(11 * 3600 + 15 * 60 + 6);
  });
});

describe('Lote de falas', () => {
  const tom = (seg: number, f = 220) => new Float32Array(Math.floor(seg * 48000)).map((_, i) => Math.sin((2 * Math.PI * f * i) / 48000) * 0.5);
  const silencio = (seg: number) => new Float32Array(Math.floor(seg * 48000));
  const juntar = (...partes: Float32Array[]) => {
    const total = new Float32Array(partes.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of partes) {
      total.set(p, o);
      o += p.length;
    }
    return total;
  };

  it('divide nas pausas longas e ignora pausas curtas dentro da fala', () => {
    const audio = juntar(silencio(0.2), tom(1.0), silencio(0.15), tom(0.5), silencio(0.9), tom(2.0), silencio(1.0), tom(0.8), silencio(0.3));
    const pedacos = dividirPorSilencio(audio, 3)!;
    expect(pedacos).toHaveLength(3);
    const dur = pedacos.map((p) => p.length / 48000);
    expect(dur[0]).toBeGreaterThan(1.6); // 1,0 + 0,15 + 0,5 com respiros
    expect(dur[0]).toBeLessThan(1.9);
    expect(dur[1]).toBeCloseTo(2.1, 1);
    expect(dur[2]).toBeCloseTo(0.9, 1);
  });

  it('recusa o corte quando uma pausa dentro da fala é quase tão longa quanto a separação (ADR-0049)', () => {
    // Lote: "Pra fora!" | "Fim de jogo! Onça 1, Lobo 1. ... Curtiu? Compartilha!" | "Segue o jogo."
    // A separação entre a 2ª e a 3ª saiu curta (0,5 s) e o "Fim de jogo" tem uma pausa de 0,55 s
    // no meio: cortar ali daria o final do "Fim de jogo" para outra fala.
    const audio = juntar(tom(0.8), silencio(1.0), tom(1.5), silencio(0.55), tom(1.2), silencio(0.5), tom(0.9));
    expect(dividirPorSilencio(audio, 3)).toBeNull();
  });

  it('aceita o corte quando as separações se destacam das pausas internas', () => {
    const audio = juntar(tom(0.8), silencio(1.0), tom(1.5), silencio(0.5), tom(1.2), silencio(1.1), tom(0.9));
    const pedacos = dividirPorSilencio(audio, 3)!;
    expect(pedacos).toHaveLength(3);
    expect(pedacos[1]!.length / 48000).toBeCloseTo(3.3, 1); // o "Fim de jogo" inteiro, com a pausa interna
  });

  it('desiste quando não há pausas suficientes', () => {
    const audio = juntar(tom(1.0), silencio(0.1), tom(1.0));
    expect(dividirPorSilencio(audio, 2)).toBeNull();
  });
});

describe('Lote com a API simulada', () => {
  it('pede 3 falas num pedido só e devolve as 3 separadas', async () => {
    // Áudio de 24 kHz como o Gemini devolve: três "falas" separadas por pausas longas.
    const taxa = 24000;
    const trechos = [1.2, 0.8, 1.6];
    const partes: number[] = [];
    trechos.forEach((d, k) => {
      for (let i = 0; i < d * taxa; i++) partes.push(Math.sin((2 * Math.PI * 200 * i) / taxa) * 0.5);
      if (k < trechos.length - 1) for (let i = 0; i < 1.0 * taxa; i++) partes.push(0);
    });
    const s = Float32Array.from(partes);
    const wav = codificarWav(s, s);
    const v = new DataView(wav.buffer);
    v.setUint32(24, taxa, true);
    v.setUint32(28, taxa * 4, true);

    const pedidos: any[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      pedidos.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'audio', data: Buffer.from(wav).toString('base64') }] }] }));
    });
    try {
      const textos = ['Que defesa do goleiro da Onça!', 'Pra fora!', 'Espalmou o goleiro da Capivara, que defesa!'];
      const out = await falarLoteGemini(textos, 'animado', 'k', 'Lumi', 'gemini-3.8-flash-tts');
      expect(pedidos).toHaveLength(1);
      expect(pedidos[0].input[0].content[0].text).toContain('<long pause>');
      expect(out).not.toBeNull();
      const dur = out!.map((w) => lerWavMono(w).amostras.length / 48000);
      dur.forEach((d, i) => {
        expect(d).toBeGreaterThanOrEqual(trechos[i]!);
        expect(d).toBeLessThanOrEqual(trechos[i]! + 0.12);
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Um pedido por vídeo', () => {
  it('cada fala vai com o estilo do seu tom, e as pausas ficam entre elas', () => {
    const p = pedidoGeminiVarias(
      [
        { texto: 'O meia vai pela ponta...', tom: 'normal' },
        { texto: 'Gooool da Onça!', tom: 'grito' },
      ],
      'Lumi',
      'gemini-3.8-flash-tts',
    ) as any;
    const itens = p.input[0].content;
    expect(itens).toHaveLength(2);
    expect(itens[0].annotations[0].style).toBe(ESTILO.normal);
    expect(itens[1].annotations[0].style).toBe(ESTILO.grito);
    expect(itens[0].text).toContain('<long pause>');
    expect(itens[1].text).toBe('Gooool da Onça!');
  });

  it('cota do dia esgotada: avisa na hora, sem ficar tentando', async () => {
    let chamadas = 0;
    vi.stubGlobal('fetch', async () => {
      chamadas++;
      return new Response(JSON.stringify({ error: { message: 'Rate limit exceeded (limit: 10 requests per day on Free Tier). Please retry in 11h15m6s' } }), { status: 429 });
    });
    try {
      await expect(falarVariasGemini([{ texto: 'a', tom: 'normal' }], 'k', 'Lumi', 'm')).rejects.toBeInstanceOf(CotaDiariaEsgotada);
      expect(chamadas).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('Grafia para a voz', () => {
  it('"OVR" é falado "ôver" em qualquer voz, e só a palavra inteira', () => {
    expect(paraFalar('Quer ver o seu OVR subir?', 'Lumi')).toBe('Quer ver o seu ôver subir?');
    expect(paraFalar('O OVR é a média. OVR!', 'voice_abc')).toBe('O ôver é a média. ôver!');
    expect(paraFalar('OVRX e SOVR', 'Lumi')).toBe('OVRX e SOVR');
    expect(JSON.stringify(pedidoGemini('Subiu o OVR', 'normal', 'Lumi', 'm'))).toContain('Subiu o ôver');
  });

  it('"Varzeão" continua com a grafia especial só nas vozes do Voice design', () => {
    expect(paraFalar('Bola rolando no Varzeão', 'Lumi')).toBe('Bola rolando no Varzeão');
    expect(paraFalar('Bola rolando no Varzeão', 'voice_abc')).toBe('Bola rolando no Varzêão');
    // Seu Dito (voz pronta): "Var-ze-ão", escolhida no teste de pronúncia.
    expect(paraFalar('Acabou a temporada do Varzeão da Mata!', 'pt-br-storyteller-10')).toBe('Acabou a temporada do Var-ze-ão da Mata!');
    expect(paraFalar('VARZEÃO', 'pt-br-storyteller-10')).toBe('VAR-ZE-ÃO');
    expect(paraFalar('Varzeão', 'pt-br-techagent-4')).toBe('Varzeão');
  });
});

describe('Voz reserva com o filtro de segurança (ADR-0133)', () => {
  it('lote barrado é dividido; a fala sozinha barrada vira silêncio, sem repetir o pedido', async () => {
    const { falarVariasGemini, MODELO_RESERVA } = await import('../scripts/gemini.js');
    const { lerWavMono } = await import('../src/audio.js');
    vi.stubEnv('GEMINI_TTS_RPM', '10000');
    let pedidos = 0;
    vi.stubGlobal('fetch', async () => {
      pedidos++;
      return new Response(JSON.stringify({ candidates: [{ finishReason: 'SAFETY' }] }));
    });
    expect(await falarVariasGemini([{ texto: 'Um.', tom: 'normal' }, { texto: 'Dois.', tom: 'normal' }], 'chave', 'pt-br-storyteller-10', MODELO_RESERVA)).toBeNull();
    expect(pedidos).toBe(1);
    const [so] = (await falarVariasGemini([{ texto: 'Carrinho duro na entrada da área!', tom: 'animado' }], 'chave', 'pt-br-storyteller-10', MODELO_RESERVA))!;
    expect(pedidos).toBe(2);
    expect(lerWavMono(so!).amostras.every((a) => a === 0)).toBe(true);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

describe('Emoção na voz reserva (ADR-0185)', () => {
  it('a direção (cena, jeito do Narrador, grito de gol) vem antes do texto, e as falas ficam intactas', () => {
    const falas = [
      { texto: 'O meia vai pela ponta...', tom: 'normal' as const },
      { texto: 'Gooool da Onça!', tom: 'grito' as const },
    ];
    const texto = (pedidoAntigo(falas, 'pt-br-techagent-4', 'Narrador jovem.') as any).contents[0].parts[0].text as string;
    const [direcao, lido] = texto.split('TEXTO:\n');
    expect(direcao).toContain('arquibancada lotada');
    expect(direcao).toContain('Narrador jovem.');
    expect(lido).toBe(`O meia vai pela ponta...${SEPARADOR}Gooool da Onça!`);
  });
});

describe('Fala sozinha longa demais na reserva (ADR-0184)', () => {
  const pcm = (seg: number) => {
    const a = new Int16Array(24000 * seg).map((_, i) => Math.round(8000 * Math.sin(i / 5)));
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: Buffer.from(a.buffer).toString('base64') } }] } }] }));
  };
  const falar = () => falarVariasGemini([{ texto: 'Pra fora!', tom: 'normal' }], 'k', 'Lumi', 'gemini-2.5-flash-preview-tts');

  it('num lote, um grito de gol de 15 s também é recusado, e o lote é dividido', async () => {
    vi.stubEnv('GEMINI_TTS_RPM', '1000000');
    const trechos = [5, 15, 5].flatMap((seg, k) => [...Array.from({ length: seg * 24000 }, (_, i) => Math.round(8000 * Math.sin(i / 5))), ...(k < 2 ? new Array<number>(24000).fill(0) : [])]);
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { data: Buffer.from(Int16Array.from(trechos).buffer).toString('base64') } }] } }] })));
    const motivos: string[] = [];
    try {
      const falas = ['Parou na zaga do Gato, que lance!', 'Gooooool do Gato! Acelera, torcida!', 'É dele! Gustavo Jr, o ponta!'].map((texto) => ({ texto, tom: 'animado' as const }));
      expect(await falarVariasGemini(falas, 'k', 'Lumi', 'gemini-2.5-flash-preview-tts', async (_w, m) => void motivos.push(m))).toBeNull();
      expect(motivos).toEqual(['fala longa demais']);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it('pede de novo e usa o áudio bom; se insistir, recusa (e o próximo modelo assume)', async () => {
    vi.stubEnv('GEMINI_TTS_RPM', '1000000');
    let n = 0;
    vi.stubGlobal('fetch', async () => pcm(++n === 1 ? 60 : 1));
    try {
      const [wav] = (await falar())!;
      expect(n).toBe(2);
      expect(lerWavMono(wav!).amostras.length / 48000).toBeLessThan(2);
      vi.stubGlobal('fetch', async () => pcm(60));
      await expect(falar()).rejects.toThrow('recusou');
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});
