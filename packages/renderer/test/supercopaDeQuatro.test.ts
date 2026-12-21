import { describe, expect, it } from 'vitest';
import type { MataMataDaPartida } from '@liga/shared';
import { aberturaDoMataMata, desfechoDoMataMata } from '../src/narracao.js';
import { RoteiroResumo, narracaoDoResumo, type DadosDoResumo } from '../src/resumo.js';

describe('Supercopa de 4 (ADR-0202)', () => {
  const semi: MataMataDaPartida = { etapa: 'SEMIFINAL', temporada: 6, serie: null, supercopa: true };
  const final: MataMataDaPartida = { etapa: 'FINAL', temporada: 6, serie: null, supercopa: true };

  it('o Narrador: a Semifinal vale vaga na Final; só a Final dá o Título', () => {
    expect(desfechoDoMataMata(semi, 'QUA', 'mandante')).toBe('O Quati está na final da Supercopa!');
    expect(desfechoDoMataMata(final, 'QUA', 'mandante')).toContain('campeão da Supercopa');
    expect(aberturaDoMataMata(semi, 'QUA', 'LOB', 1)).toMatch(/[Ss]emifinal da Supercopa/);
  });

  it('o Resumo das Semifinais anuncia a Final de amanhã, sem campeão', () => {
    const d = {
      temporada: 6,
      rodada: 99,
      fase: 'MATA_MATA',
      placares: [{ mandante: 'QUA', visitante: 'LOB', golsMandante: 2, golsVisitante: 1, penaltis: null, hora: 17, etapa: 'SUPERCOPA' }],
      tabela: [],
      final: [{ mandante: 'QUA', visitante: 'SAG', hora: 18 }],
      semisDaSupercopa: true,
      novosContratados: [],
      totalNovos: 0,
      candidatos: [],
    } as unknown as DadosDoResumo;
    const falas = narracaoDoResumo(new RoteiroResumo(d)).map((f) => f.texto);
    expect(falas[0]).toBe('Fim das semifinais da Supercopa! Bora pro resumo!');
    expect(falas).toContain('Tá definida a final da Supercopa: Quati contra Sagui! Amanhã, às 18 horas, no Varzeão!');
    expect(falas.join(' ')).not.toContain('campeão');
  });
});
