-- Quando a Partida foi escalada (ADR-0241): o Treino concluído depois disso não está nas
-- Habilidades gravadas na Escalação, então entra por cima delas no site e no fim da simulação.
ALTER TABLE partida ADD COLUMN IF NOT EXISTS escalada_em timestamptz;
