import { describe, expect, it } from 'vitest';
import { HABILIDADES_DO_TREINO, ovrDasHabilidades, type JogadorPublico } from '@liga/shared';
import { comTreinoFeito } from '../src/treinoFeito.js';
import { blocoDoTreino } from '../src/treino.js';

describe('Treino jogável no painel do dono (ADR-0159)', () => {
  it('lista as 8 Habilidades com o valor e começa na primeira', () => {
    const j = { habilidades: { FIN: 68, PAS: 61.2, DRI: 64.5, DEF: 41, GOL: 20, CRU: 55, VEL: 66.3, MAR: 39.8 } } as unknown as JogadorPublico;
    const s = blocoDoTreino(j, true).s;
    for (const h of HABILIDADES_DO_TREINO) expect(s).toContain(`value="${h}"`);
    expect(s).toContain('68,0');
    expect(s).toContain('39,8');
    expect(s.match(/checked/g)).toHaveLength(1);
    expect(s).toContain('7 Ouros seguidos: Conquista e 30 Moedas');
  });

  it('Habilidade que o Jogador ainda não tem aparece sem número', () => {
    const j = { habilidades: { FIN: 68, PAS: 61, DRI: 64, DEF: 41, GOL: 20 } } as unknown as JogadorPublico;
    expect(blocoDoTreino(j, false).s).toContain('—');
  });
});

describe('Treino recém-feito neste navegador (ADR-0241)', () => {
  const j = { posicao: 'ATA', ovr: 60, habilidades: { FIN: 68, PAS: 61.2, DRI: 64.5, DEF: 41, GOL: 20, CRU: 55, VEL: 66.3, MAR: 39.8 } } as unknown as JogadorPublico;
  const feito = { dia: '2027-01-10', habilidade: 'FIN', ganho: 0.8 } as const;

  it('soma o ganho ao publicado e refaz o OVR', () => {
    const r = comTreinoFeito(j, feito);
    expect(r.habilidades).toEqual({ ...j.habilidades, FIN: 68.8 });
    expect(r.ovr).toBe(ovrDasHabilidades('ATA', r.habilidades));
  });

  it('não soma de novo quando a publicação já tem o Treino do dia', () => {
    const publicado = { ...j, treinos: { sequencia: 1, ultimos: [{ dia: '2027-01-10', habilidade: 'FIN', nota: 'PRATA', ganho: 0.8 }] } } as JogadorPublico;
    expect(comTreinoFeito(publicado, feito)).toBe(publicado);
  });
});
