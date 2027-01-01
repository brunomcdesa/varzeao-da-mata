/** Placa do Mata-mata no apito final (ADR-0048): quem foi pra Final, ou o campeão. */
import { FALA_DO_TIME, destinoDoVencedor, etapaDa, type LigaPublica, type PartidaPublica, type TimeId } from '@liga/shared';
import type { Lado } from '@liga/sim';

/** "Onça está na Final!" ou "🏆 Capivara campeão da Temporada 1"; null fora do Mata-mata. */
export function desfechoDoMataMata(p: Pick<PartidaPublica, 'mataMata'>, r: { vencedor?: Lado | null; times: Record<Lado, TimeId> }): string | null {
  const m = p.mataMata;
  if (!m || !r.vencedor) return null;
  const quem = FALA_DO_TIME[r.times[r.vencedor]].curto;
  const serie = m.serie ? ` da Série ${m.serie}` : '';
  if (m.supercopa) return `🏆 ${quem} campeão da Supercopa`;
  // Mundial da Mata (ADR-0211): `etapa` é SEMIFINAL em toda fase antes da Final; quem diz a fase é `mundial`.
  if (m.mundial) {
    if (m.etapa === 'FINAL') return `🏆 ${quem} campeão do Mundial da Mata`;
    const proxima = { Semifinal: 'na Final', Quartas: 'na Semifinal', Oitavas: 'nas Quartas' }[m.mundial];
    return proxima ? `${quem} está ${proxima} do Mundial!` : `${quem} avança no Mundial!`;
  }
  // Copa de 20 (ADR-0182): direto às Quartas, Repescagem ou ainda depende.
  const destino = destinoDoVencedor(m, r.vencedor);
  if (destino) return m.copa === 'REPESCAGEM' ? `${quem} está nas Quartas da Copa!` : destino === 'QUARTAS' ? `${quem} vai direto às Quartas da Copa!` : destino === 'REPESCAGEM' ? `${quem} avança e vai à Repescagem da Copa!` : `${quem} avança na Copa: Quartas ou Repescagem, depende dos outros Clássicos`;
  if (m.copa) return m.copa === 'FINAL' ? `🏆 ${quem} campeão da Copa da Temporada ${m.temporada}` : m.copa === 'SEMIFINAL' ? `${quem} está na Final da Copa!` : `${quem} avança na Copa!`;
  return m.etapa === 'SEMIFINAL' ? `${quem} está na Final${serie}!` : `🏆 ${quem} campeão${serie} da Temporada ${m.temporada}`;
}

/** A Temporada está no Mata-mata (ADR-0057): já começou e falta a Final de alguma Série. */
export function noMataMata(l: Pick<LigaPublica, 'calendario'>): boolean {
  const mm = l.calendario.filter((p) => p.fase === 'MATA_MATA' && !p.copa && !p.amistoso);
  if (!mm.length) return false;
  const serie = (p: (typeof mm)[number]) => p.serie ?? 'A';
  return [...new Set(mm.map(serie))].some((s) => !mm.some((p) => serie(p) === s && etapaDa(p.fase, p.rodada) === 'FINAL' && p.situacao === 'ENCERRADA'));
}
