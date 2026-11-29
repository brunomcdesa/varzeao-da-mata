-- Jogador sem Vínculo (ADR-0124): não responde pelo site, então o Convite para ele vale como
-- aceito no fim do prazo. Guardado na hora do Convite (se ele vincular depois, ainda pode recusar).
ALTER TABLE convite ADD COLUMN IF NOT EXISTS sem_aceite boolean NOT NULL DEFAULT false;
-- A trava do Time de origem: quem decide lá pode liberar (na hora) ou segurar (o Convite cai).
ALTER TABLE convite ADD COLUMN IF NOT EXISTS time_origem text REFERENCES time (id);
