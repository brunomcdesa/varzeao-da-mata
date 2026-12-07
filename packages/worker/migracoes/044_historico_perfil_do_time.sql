-- ADR-0145: o Perfil do Time não vira Jogador. Todo @ que já foi Perfil do Time (o atual e os
-- trocados) fica aqui para sempre; o perfil_do_time guarda só o atual de cada Time.
CREATE TABLE IF NOT EXISTS historico_perfil_do_time (
  usuario  text PRIMARY KEY CHECK (usuario = lower(usuario)),
  time_id  text NOT NULL REFERENCES time (id),
  desde    timestamptz NOT NULL
);
INSERT INTO historico_perfil_do_time (usuario, time_id, desde)
  SELECT lower(usuario), time_id, oficial_desde FROM perfil_do_time
  ON CONFLICT (usuario) DO NOTHING;
-- Perfil antigo do Tucano, trocado em 24/11 pelo @tucano_esporte_clube.
INSERT INTO historico_perfil_do_time (usuario, time_id, desde)
  SELECT 'tucanofutebolclube_ofc', 'TUC', now() WHERE EXISTS (SELECT 1 FROM time WHERE id = 'TUC')
  ON CONFLICT (usuario) DO NOTHING;
