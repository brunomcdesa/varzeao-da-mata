-- Boneco feminino (ADR-0156): a Escalação guarda se o Jogador estava com o Boneco feminino,
-- para o Narrador dizer "a goleira" sem mudar a fala de Partida já jogada.
ALTER TABLE escalacao ADD COLUMN IF NOT EXISTS feminina boolean NOT NULL DEFAULT false;
