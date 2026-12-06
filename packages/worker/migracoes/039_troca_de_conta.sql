-- Troca de Conta (ADR-0125): o Jogador passa de uma conta do Instagram para outra, com tudo o que
-- tem. Fica o registro de cada troca (de qual conta para qual) para conferência.
CREATE TABLE IF NOT EXISTS troca_de_conta (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  jogador_id          bigint NOT NULL REFERENCES jogador_todos (id),
  username_antigo     text NOT NULL,
  ig_user_id_antigo   text NOT NULL,
  username_novo       text NOT NULL,
  ig_user_id_novo     text NOT NULL,
  feita_em            timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS troca_de_conta_antiga ON troca_de_conta (ig_user_id_antigo);
