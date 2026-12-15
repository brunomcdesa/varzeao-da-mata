/**
 * Pacote do Replay (ADR-0179): Legenda do lance, Visão tática e Seguir um Jogador. Liga sozinho
 * quando a Temporada 5 abre, e aí vale para o Ao Vivo e para todos os Replays, até os antigos.
 */
export const PRIMEIRA_TEMPORADA_COM_PACOTE_DO_REPLAY = 5;
export const temPacoteDoReplay = (numeroDaTemporada: number): boolean => numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_PACOTE_DO_REPLAY;
