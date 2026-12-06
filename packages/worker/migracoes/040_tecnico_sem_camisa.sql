-- O Técnico não veste camisa (ADR-0127). Quem pendurou as chuteiras guardava o número, que a
-- visão "jogador" esconde mas o índice jogador_camisa_unica ainda contava: quem chegava ao Time
-- com o mesmo número quebrava a transação (e travava o coletar). Libera os números de agora.
UPDATE jogador_todos SET numero = NULL WHERE papel = 'TECNICO' AND numero IS NOT NULL;
