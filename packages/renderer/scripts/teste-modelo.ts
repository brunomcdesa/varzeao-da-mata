/** Teste de modelo reserva: variações do pedido de voz em outros modelos (1 pedido cada). */
const chave = process.env.GEMINI_API_KEY!;
const estilo = 'Narrador de futebol de várzea brasileiro, voz de rádio, animado';
const texto = 'Gooool da Onça! Que golaço do atacante!';
const casos: { nome: string; corpo: unknown }[] = [];
for (const modelo of ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts']) {
  for (const voz of ['pt-br-storyteller-10', 'Charon']) for (const mime of ['audio/mp3', 'audio/ogg_opus']) {
    casos.push({
      nome: `${modelo} · ${voz} · ${mime} · sem anotação`,
      corpo: {
        model: modelo,
        input: [{ type: 'user_input', content: [{ type: 'text', text: `${estilo}: ${texto}` }] }],
        response_format: { type: 'audio', mime_type: mime, sample_rate: 24000 },
        generation_config: { speech_config: [{ voice: voz }] },
      },
    });
  }
}
for (const mime of ['audio/mp3', 'audio/ogg_opus']) {
  casos.push({
    nome: `gemini-3.1-flash-tts-preview · pt-br-storyteller-10 · ${mime}`,
    corpo: {
      model: 'gemini-3.1-flash-tts-preview',
      input: [{ type: 'user_input', content: [{ type: 'text', text: texto, annotations: [{ type: 'speech_metadata', style: estilo }] }] }],
      response_format: { type: 'audio', mime_type: mime, sample_rate: 24000 },
      generation_config: { speech_config: [{ voice: 'pt-br-storyteller-10' }] },
    },
  });
}
for (const c of casos) {
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'x-goog-api-key': chave, 'Content-Type': 'application/json' },
    body: JSON.stringify(c.corpo),
  });
  const t = await r.text();
  console.log(`== ${c.nome}\n  status ${r.status} ${r.ok ? `ok (${t.length} bytes)` : t.slice(0, 300)}`);
}
