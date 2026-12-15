-- Pontos corridos (ADR-0187): da T5 em diante, uma Transferência por turno da Liga. Até a T4 (e na
-- Janela) tudo fica no turno 1, então continua uma por Temporada.
ALTER TABLE transferencia ADD COLUMN IF NOT EXISTS turno smallint NOT NULL DEFAULT 1 CHECK (turno IN (1, 2));
DROP INDEX IF EXISTS transferencia_uma_por_temporada;
CREATE UNIQUE INDEX IF NOT EXISTS transferencia_uma_por_turno ON transferencia (jogador_id, temporada_id, janela, turno) WHERE NOT gratis;
