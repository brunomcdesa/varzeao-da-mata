import { describe, expect, it } from 'vitest';
import type { DestinoNaCopa, MataMataDaPartida } from '@liga/shared';
import { desfechoDoMataMata } from '../src/narracao.js';
import { RoteiroResumo, narracaoDoResumo, type DadosDoResumo } from '../src/resumo.js';

describe('Destino na Copa de 20 (ADR-0182)', () => {
  const mm = (destino: DestinoNaCopa, copa: 'CLASSICO' | 'REPESCAGEM' = 'CLASSICO'): MataMataDaPartida => ({ etapa: 'SEMIFINAL', temporada: 4, serie: null, copa, destino: { mandante: destino, visitante: 'REPESCAGEM' } });

  it('o Narrador diz para onde o vencedor vai', () => {
    expect(desfechoDoMataMata(mm('QUARTAS'), 'ONC', 'mandante')).toBe('A Onça vai direto pras Quartas da Copa!');
    expect(desfechoDoMataMata(mm('QUARTAS'), 'TAM', 'visitante')).toContain('vai pra Repescagem');
    expect(desfechoDoMataMata(mm('DEPENDE'), 'ONC', 'mandante')).toContain('depende dos outros Clássicos');
    expect(desfechoDoMataMata(mm('QUARTAS', 'REPESCAGEM'), 'ONC', 'mandante')).toBe('A Onça está nas Quartas da Copa!');
    // Sem destino (Copa de 16), nada muda.
    expect(desfechoDoMataMata({ etapa: 'SEMIFINAL', temporada: 3, serie: null, copa: 'OITAVAS' }, 'ONC', 'mandante')).toBe('A Onça avança na Copa!');
  });

  it('o Resumo ganha a cartela logo depois dos placares', () => {
    const d: DadosDoResumo = {
      temporada: 4, rodada: 101, fase: 'MATA_MATA', tabela: [], novosContratados: [], totalNovos: 0, candidatos: [], copaDeVinte: true,
      placares: [{ mandante: 'ONC', visitante: 'LEA', golsMandante: 1, golsVisitante: 0, penaltis: null, hora: 9, etapa: 'CLASSICO' }],
      destinosDaCopa: { direto: ['COR', 'PRE', 'ONC', 'BOT', 'JAC', 'CAP'], repescagem: [{ mandante: 'SAG', visitante: 'ESC', hora: 17 }, { mandante: 'TAM', visitante: 'RAT', hora: 18 }] },
    };
    const r = new RoteiroResumo(d);
    expect(r.segmentos.map((s) => s.cartela).slice(0, 3)).toEqual(['ABERTURA', 'PLACARES', 'DESTINOS']);
    expect(narracaoDoResumo(r)[2]!.texto).toBe('Direto nas Quartas: Coruja, Preguiça, Onça, Boto, Jacaré e Capivara! Na Repescagem de amanhã, Sagui contra Escorpião, e Tamanduá contra Rato!');
  });
});
