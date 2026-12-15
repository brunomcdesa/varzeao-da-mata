/**
 * Todas as horas (Brasília) em que pode haver jogo: com 20 Times (ADR-0093), um por hora das 9h às
 * 18h. A borda usa esta lista para disparar o Corte, a coleta do fim do Ao Vivo e os Avisos; os
 * jobs saem sem fazer nada quando não há jogo na hora. Horário novo no calendário, na Copa ou nos
 * Amistosos tem que entrar aqui e no cron de reserva do escalar.yml e do partida.yml (há teste).
 */
export const HORAS_DE_JOGO: readonly number[] = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
