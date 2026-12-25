import { describe, expect, it } from 'vitest';
import { forcaDoElenco, type Posicao } from '@liga/shared';

const j = (posicao: Posicao, ovr: number) => ({ posicao, ovr });

describe('OVR geral do Time (ADR-0217)', () => {
  it('é a média do Elenco inteiro, com os setores de 11 em campo', () => {
    const f = forcaDoElenco([j('GOL', 60), j('LAT', 70), j('VOL', 64), j('MEI', 66), j('ATA', 80), j('ATA', 90), j('PON', 70)]);
    expect(f).toEqual({ ovr: 71, ataque: 80, meio: 65, defesa: 65 });
  });

  it('setor sem ninguém vale o Jogador da Base, e o Elenco vazio também', () => {
    expect(forcaDoElenco([j('ATA', 75)])).toEqual({ ovr: 75, ataque: 75, meio: 55, defesa: 55 });
    expect(forcaDoElenco([]).ovr).toBe(55);
  });
});
