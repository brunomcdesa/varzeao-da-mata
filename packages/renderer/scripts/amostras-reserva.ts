/**
 * Amostra da voz reserva (ADR-0133/0185): um Reels de verdade (falas da Partida 211) pelo Locutor,
 * com os mesmos lotes, cortes e trocas de modelo do jogo. Mostra quantos pedidos gastou.
 * MODELO: em qual modelo de reserva começar. NARRADOR: id (padrão TURBO).
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NARRADORES } from '../src/narradores.js';
import type { Tom } from '../src/narracao.js';
import { MODELO_RESERVA } from './gemini.js';
import { criarLocutor } from './locutor.js';

const pasta = process.argv[2] ?? 'amostras';
mkdirSync(pasta, { recursive: true });
process.env.GEMINI_TTS_MODELO = process.env.MODELO || MODELO_RESERVA;
process.env.GEMINI_TTS_RPM ||= '10';
const n = NARRADORES.find((x) => x.id === (process.env.NARRADOR || 'TURBO'))!;
const falas: { texto: string; tom: Tom }[] = [
  { texto: `${n.apresentacao} Melhores momentos! É Copa! Fase do Clássico: o Clássico do Gato e Rato, Gato contra Rato! Perdeu, tá fora!`, tom: 'animado' },
  { texto: 'O zagueiro do Gato lança nas costas da zaga!', tom: 'normal' },
  { texto: 'Que reflexo do goleiro do Rato!', tom: 'animado' },
  { texto: 'Falta na entrada da área. Vai bater o atacante do Rato...', tom: 'normal' },
  { texto: 'Cobrança forte, Kaito, goleiro do Gato, espalma!', tom: 'animado' },
  { texto: 'Escanteio do Rato! O lateral vai cobrar...', tom: 'normal' },
  { texto: 'Gol de cabeça do Rato!', tom: 'grito' },
  { texto: 'Que golaço no Varzeão!', tom: 'animado' },
  { texto: 'O ponta do Rato vai ao fundo pela esquerda... cruzou!', tom: 'normal' },
  { texto: 'Parou na zaga!', tom: 'animado' },
  { texto: n.gol.replace('{time}', 'do Gato'), tom: 'grito' },
  { texto: 'É dele! Gustavo Jr!', tom: 'animado' },
  { texto: `Fim de jogo! Gato 1, Rato 3. Vitória do Rato! O Rato avança na Copa e vai pra Repescagem! ${n.despedida}`, tom: 'animado' },
];
let pedidos = 0;
const buscar = globalThis.fetch;
globalThis.fetch = (...a: Parameters<typeof fetch>) => {
  pedidos++;
  return buscar(...a);
};
const wavs = await criarLocutor(join(mkdtempSync(join(tmpdir(), 'amostra-')), 'locutor'), 'gemini', n.voz, n.jeito).falarTodas(falas, undefined, undefined, { exigirVoz: true });
wavs.forEach((w, i) => {
  writeFileSync(join(pasta, `${n.id}-${String(i + 1).padStart(2, '0')}.wav`), w);
  console.log(`${n.nome}: ${((w.length - 44) / 4 / 48000).toFixed(1)} s  ${falas[i]!.texto.slice(0, 60)}`);
});
console.log(`${n.nome}: ${falas.length} falas em ${pedidos} pedidos`);
