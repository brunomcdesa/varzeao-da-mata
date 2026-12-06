-- Amistoso (ADR-0129): Partida fora da competição entre Times sem jogo oficial no dia, nos dias
-- da Copa e do Mata-mata. Fica na Rodada do dia; não conta na Tabela, na Artilharia nem no Craque.
ALTER TABLE partida ADD COLUMN IF NOT EXISTS amistoso boolean NOT NULL DEFAULT false;
