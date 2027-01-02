/** Substituição em palavras: o minuto de quem entrou e de quem saiu (ADR-0061 e as janelas da T4). */
import type { Lado, ResultadoPartida, Substituicao } from '@liga/sim';

type ComTrocas = Pick<ResultadoPartida, 'substituicoes'>;

/** A troca em que o Jogador entrou. Só a Base não tem id, e ela não fica no Banco. */
export const trocaDeEntrada = (r: ComTrocas, lado: Lado, jogadorId: string | null): Substituicao | undefined =>
  jogadorId ? r.substituicoes?.find((s) => s.lado === lado && s.entrou === jogadorId) : undefined;

/** A troca em que o Jogador do lugar saiu (a Base é achada só pelo lugar). */
export const trocaDeSaida = (r: ComTrocas, lado: Lado, jogadorId: string | null, lugar: number): Substituicao | undefined =>
  r.substituicoes?.find((s) => s.lado === lado && s.lugar === lugar && s.saiu === jogadorId);

/** "no intervalo" ou "aos 60'". */
export const quandoTrocou = (s: Pick<Substituicao, 'minuto'> | undefined): string => (!s || s.minuto <= 45 ? 'no intervalo' : `aos ${s.minuto}'`);
