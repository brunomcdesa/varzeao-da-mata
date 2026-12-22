-- ADR-0207: Pressão do Time sem a bola (T5, onze em campo). Só o Técnico escolhe; sem escolha, Normal.
ALTER TABLE postura ADD COLUMN IF NOT EXISTS pressao text CHECK (pressao IN ('BAIXA', 'NORMAL', 'ALTA'));
