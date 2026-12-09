import { describe, expect, it } from 'vitest';
import { HABILIDADES_DO_TREINO } from '@liga/shared';
import { NOME_DO_TREINO } from '../src/treino.js';

describe('Cenas do Treino jogável (ADR-0158)', () => {
  it('toda Habilidade do Treino tem cena, com nome e explicação', () => {
    expect(Object.keys(NOME_DO_TREINO).sort()).toEqual([...HABILIDADES_DO_TREINO].sort());
    for (const c of Object.values(NOME_DO_TREINO)) expect(c.nome && c.sub).toBeTruthy();
  });
});
