/** Amostras da voz reserva (ADR-0133): um lote de 3 falas por Narrador, cortado como no jogo. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NARRADORES } from '../src/narradores.js';
import { MODELO_RESERVA, falarVariasGemini, vozReservaDe, type EmocaoDaReserva } from './gemini.js';

const pasta = process.argv[2] ?? 'amostras';
/** MODELO escolhe qual dos modelos de reserva gravar (ADR-0184). */
const modelo = process.env.MODELO || MODELO_RESERVA;
const emocao = (process.env.EMOCAO || 'atual') as EmocaoDaReserva;
mkdirSync(pasta, { recursive: true });
for (const n of NARRADORES) {
  const falas = [
    { texto: n.apresentacao, tom: 'normal' as const },
    { texto: 'O meia da Onça vai pela ponta, levanta na área... e a zaga do Leão afasta!', tom: 'animado' as const },
    { texto: n.gol.replace('{time}', 'da Onça'), tom: 'grito' as const },
  ];
  let r: Uint8Array[] | null | undefined;
  try {
    r = await falarVariasGemini(falas, process.env.GEMINI_API_KEY!, n.voz, modelo, async (wav, motivo) => {
    writeFileSync(join(pasta, `${n.id}-falhou.wav`), wav);
    console.log(`${n.nome}: corte falhou (${motivo})`);
  }, n.jeito, emocao);
  } catch (e) {
    console.log(`${n.nome}: ${(e as Error).message}`);
  }
  if (r === undefined) continue;
  if (r) r.forEach((w, i) => writeFileSync(join(pasta, `${n.id}-${i + 1}.wav`), w));
  console.log(`${n.nome} (${vozReservaDe(n.voz)}): ${r ? 'ok, cortou em 3' : 'sem corte'}`);
}
