-- ADR-0132: a Partida 98 (30/11, 18h) gravou a narração do Ao Vivo muda (cota do Gemini
-- esgotada). Sem a URL, o job partida refaz a narração para o Replay na próxima rodada.
UPDATE partida SET narracao_url = NULL WHERE id = 98 AND apito_inicial::date = DATE '2026-11-30';
