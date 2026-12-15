/**
 * Arquibancada natalina (ADR-0177): de 18 a 25 de dezembro, no horário de Brasília, a torcida vai
 * de gorro e a Arquibancada ganha pisca-pisca. Vale o dia do Apito Inicial da Partida, então o
 * Replay fica igual para sempre. Só a partir da T4: as Partidas de antes não mudam.
 */
const PRIMEIRO_DIA = 18;
const ULTIMO_DIA = 25;
/** 18/12/2026 em Brasília: o primeiro Natal com a Arquibancada enfeitada. */
const ESTREIA = Date.UTC(2026, 11, 18, 3);

export function ehJogoDeNatal(apitoInicial: string | Date): boolean {
  const instante = new Date(apitoInicial).getTime();
  if (!(instante >= ESTREIA)) return false;
  const brasilia = new Date(instante - 3 * 3600_000);
  const dia = brasilia.getUTCDate();
  return brasilia.getUTCMonth() === 11 && dia >= PRIMEIRO_DIA && dia <= ULTIMO_DIA;
}
