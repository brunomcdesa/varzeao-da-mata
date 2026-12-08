-- Treino jogável (ADR-0155): cada sessão do mini-jogo. A semente sai do servidor; a nota e o
-- ganho são recalculados aqui a partir dos tempos dos toques. Só a primeira sessão concluída de
-- cada dia (meia-noite de Brasília) vale.
CREATE TABLE IF NOT EXISTS treino_sessao (
  id            bigserial PRIMARY KEY,
  jogador_id    bigint NOT NULL,
  dia           date NOT NULL,
  habilidade    text NOT NULL CHECK (habilidade IN ('FIN', 'PAS', 'DRI', 'DEF', 'GOL', 'CRU', 'VEL', 'MAR')),
  valor_antes   numeric(4, 1) NOT NULL,
  semente       bigint NOT NULL,
  vale          boolean NOT NULL,
  iniciada_em   timestamptz NOT NULL,
  concluida_em  timestamptz,
  tempos        jsonb,
  toques        jsonb,
  nota          text CHECK (nota IN ('COMPLETOU', 'BRONZE', 'PRATA', 'OURO')),
  ganho         numeric(3, 1)
);
CREATE INDEX IF NOT EXISTS treino_sessao_jogador_dia ON treino_sessao (jogador_id, dia);
-- Uma sessão que vale concluída por Jogador e dia.
CREATE UNIQUE INDEX IF NOT EXISTS treino_sessao_uma_por_dia ON treino_sessao (jogador_id, dia) WHERE vale AND concluida_em IS NOT NULL;
-- Aviso diário "Hora do Treino": opcional, desligado por padrão, por aparelho.
ALTER TABLE aviso_aparelho ADD COLUMN IF NOT EXISTS aviso_treino boolean NOT NULL DEFAULT false;
