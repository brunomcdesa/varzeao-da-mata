export {};
/** Teste de modelo reserva pela API generateContent (1 pedido por caso). */
const chave = process.env.GEMINI_API_KEY!;
const texto = 'Diga como narrador de futebol de várzea brasileiro, voz de rádio, animado: Gooool da Onça! Que golaço do atacante!';
for (const modelo of ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts', 'gemini-3.1-flash-tts-preview']) {
  for (const voz of ['Charon', 'pt-br-storyteller-10']) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: texto }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voz } } } },
      }),
    });
    const t = await r.text();
    console.log(`== ${modelo} · ${voz}\n  status ${r.status} ${r.ok ? `ok (${t.length} bytes) ${t.match(/"mimeType":\s*"[^"]+"/)?.[0] ?? ''}` : t.slice(0, 250)}`);
  }
}
