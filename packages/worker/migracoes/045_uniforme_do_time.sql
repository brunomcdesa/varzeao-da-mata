-- Uniforme montado pelo Time (ADR-0153), a partir da T4. O Técnico (sem Técnico, o Capitão) monta
-- o Uniforme 1, o Uniforme 2 e a cor do goleiro. `anterior` guarda o que valia antes da última
-- troca, para o dono vetar (workflow "vetar-uniforme"). Sem linha, o uniforme de sempre.
CREATE TABLE IF NOT EXISTS uniforme_do_time (
  time_id        text PRIMARY KEY REFERENCES time (id),
  uniforme       jsonb NOT NULL,
  anterior       jsonb,
  por_jogador_id bigint,
  atualizado_em  timestamptz NOT NULL
);
-- O uniforme de cada lado na hora da Escalação: Replay antigo nunca muda.
CREATE TABLE IF NOT EXISTS uniforme_na_partida (
  partida_id  integer NOT NULL REFERENCES partida (id),
  time_id     text NOT NULL REFERENCES time (id),
  uniforme    jsonb NOT NULL,
  PRIMARY KEY (partida_id, time_id)
);
