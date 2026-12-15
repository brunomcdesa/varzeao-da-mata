import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HORA_DA_SUPERCOPA, HORARIOS_DA_COPA, HORARIOS_DA_COPA_DE_20, HORAS_DE_JOGO } from '@liga/shared';
import { horariosDoDia } from '../src/amistosos.js';
import { HORARIOS, HORARIOS_COM_SERIES, HORARIOS_COM_SERIES_DE_10, HORARIOS_DA_A_DE_16 } from '../src/calendario.js';

// Em 15/12/2026 os jogos das 9h e das 10h da Copa não foram disparados: o calendário tinha crescido
// com a Expansão e o relógio da borda e os crons continuavam das 11h às 18h.
describe('HORAS_DE_JOGO', () => {
  it('cobre todo horário que a Liga, a Copa, a Supercopa e os Amistosos usam', () => {
    const usadas = [
      ...HORARIOS,
      ...HORARIOS_DA_A_DE_16,
      ...Object.values(HORARIOS_COM_SERIES).flat(),
      ...Object.values(HORARIOS_COM_SERIES_DE_10).flat(),
      ...Object.values(HORARIOS_DA_COPA).flat(),
      ...Object.values(HORARIOS_DA_COPA_DE_20).flat(),
      ...horariosDoDia(false),
      ...horariosDoDia(true),
      HORA_DA_SUPERCOPA,
    ];
    expect(usadas.filter((h) => !HORAS_DE_JOGO.includes(h))).toEqual([]);
  });

  it.each(['escalar', 'partida'])('o cron de reserva do %s.yml roda 35 min antes de cada horário', (job) => {
    const yml = readFileSync(new URL(`../../../.github/workflows/${job}.yml`, import.meta.url), 'utf8');
    const [, de, ate] = /cron: '25 (\d+)-(\d+) \* \* \*'/.exec(yml)!;
    // Brasília é UTC-3 e o disparo é na hora anterior à do jogo: +3 - 1.
    expect([Number(de), Number(ate)]).toEqual([Math.min(...HORAS_DE_JOGO) + 2, Math.max(...HORAS_DE_JOGO) + 2]);
  });
});
