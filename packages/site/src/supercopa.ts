/** Regras da Supercopa para a tela (ADR-0118, ADR-0233), sem depender da página. */
import { ehRodadaDaSupercopa, temSupercopa, type LigaPublica, type PartidaNoCalendario, type TimeId } from '@liga/shared';

/** O jogo da Supercopa que abriu a Temporada atual. */
export const supercopaDaTemporada = (l: Pick<LigaPublica, 'calendario'>): PartidaNoCalendario | undefined => l.calendario.find((p) => ehRodadaDaSupercopa(p.rodada));

/** A Temporada atual tem Supercopa, ou a próxima vai ter? */
export const temTelaDaSupercopa = (l: Pick<LigaPublica, 'calendario' | 'temporada'>): boolean => !!supercopaDaTemporada(l) || (!!l.temporada && temSupercopa(l.temporada.numero + 1));

interface VagaDaSupercopa {
  time: TimeId | null;
  espera: string;
}

/** Os dois lados da próxima: campeão da Série A e campeão da Copa desta Temporada (ou o vice da A). */
export function vagasDaProximaSupercopa(l: Pick<LigaPublica, 'temporada' | 'temporadas'>): [VagaDaSupercopa, VagaDaSupercopa] {
  const t = l.temporadas.find((x) => x.numero === l.temporada?.numero);
  const liga = t?.campeao ?? null;
  const copa = t?.copa?.campeao ?? null;
  return [
    { time: liga, espera: 'Campeão da Série A' },
    { time: liga && liga === copa ? (t?.vice ?? null) : copa, espera: liga && liga === copa ? 'Vice da Série A' : 'Campeão da Copa' },
  ];
}
