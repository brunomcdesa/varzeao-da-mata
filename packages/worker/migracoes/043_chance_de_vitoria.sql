-- ADR-0142: Chance de vitória da Partida, calculada na simulação (outras sementes, mesma entrada).
ALTER TABLE partida ADD COLUMN IF NOT EXISTS chance_de_vitoria JSONB;
