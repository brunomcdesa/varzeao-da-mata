import { describe, expect, it } from 'vitest';
import { desfechoDoMataMata } from '../src/mataMata.js';

describe('placa do Mata-mata no apito final (ADR-0048)', () => {
  const r = { vencedor: 'mandante' as const, times: { mandante: 'ONC' as const, visitante: 'CAP' as const } };
  it('Semifinal: quem foi pra Final', () => {
    expect(desfechoDoMataMata({ mataMata: { etapa: 'SEMIFINAL', temporada: 1, serie: null } }, r)).toBe('Onça está na Final!');
  });
  it('Final: o campeão da Temporada, com a Série quando há duas', () => {
    expect(desfechoDoMataMata({ mataMata: { etapa: 'FINAL', temporada: 1, serie: null } }, r)).toBe('🏆 Onça campeão da Temporada 1');
    expect(desfechoDoMataMata({ mataMata: { etapa: 'FINAL', temporada: 2, serie: 'B' } }, r)).toBe('🏆 Onça campeão da Série B da Temporada 2');
  });
  it('Mundial (ADR-0211): cada fase leva à seguinte, e só a Semifinal leva à Final', () => {
    const placa = (mundial: string, etapa: 'SEMIFINAL' | 'FINAL' = 'SEMIFINAL') => desfechoDoMataMata({ mataMata: { etapa, temporada: 6, serie: null, mundial } }, r);
    expect(placa('Fase de 32')).toBe('Onça avança no Mundial!');
    expect(placa('Oitavas')).toBe('Onça está nas Quartas do Mundial!');
    expect(placa('Quartas')).toBe('Onça está na Semifinal do Mundial!');
    expect(placa('Semifinal')).toBe('Onça está na Final do Mundial!');
    expect(placa('Final', 'FINAL')).toBe('🏆 Onça campeão do Mundial da Mata');
  });
  it('Supercopa: o campeão dela, não o da Temporada', () => {
    expect(desfechoDoMataMata({ mataMata: { etapa: 'FINAL', temporada: 6, serie: null, supercopa: true } }, r)).toBe('🏆 Onça campeão da Supercopa');
  });
  it('Fase de Liga: nada', () => {
    expect(desfechoDoMataMata({}, r)).toBeNull();
  });
});
