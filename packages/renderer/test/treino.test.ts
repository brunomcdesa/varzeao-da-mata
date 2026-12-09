import { describe, expect, it } from 'vitest';
import { NOME_DO_TREINO } from '../src/treino.js';

describe('Cenas do Treino jogável (ADR-0158)', () => {
  it('toda Habilidade do Treino tem cena, com nome e explicação', () => {
    expect(Object.keys(NOME_DO_TREINO).sort()).toEqual(['CRU', 'DEF', 'DRI', 'FIN', 'GOL', 'MAR', 'PAS', 'VEL']);
    for (const c of Object.values(NOME_DO_TREINO)) expect(c.nome && c.sub).toBeTruthy();
  });
});
