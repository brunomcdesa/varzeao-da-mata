-- Apoio avulso (ADR-0140): Pix único, de qualquer valor, avisado pela página Apoie. O dono
-- confere no extrato e aprova ou recusa no Painel do Dono; sem decisão, expira em 7 dias.
-- O nome do pagador só serve para conferir e é apagado quando o aviso é decidido ou expira.
CREATE TABLE IF NOT EXISTS apoio_avulso (
  id bigserial PRIMARY KEY,
  username text NOT NULL,
  valor_centavos integer NOT NULL CHECK (valor_centavos > 0),
  nome_pagador text,
  avisado_em timestamptz NOT NULL,
  situacao text NOT NULL DEFAULT 'PENDENTE' CHECK (situacao IN ('PENDENTE', 'APROVADO', 'RECUSADO', 'EXPIRADO')),
  decidido_em timestamptz,
  -- Temporada em que o apoio conta (preenchida na aprovação).
  temporada integer
);
CREATE INDEX IF NOT EXISTS apoio_avulso_pendente ON apoio_avulso (avisado_em) WHERE situacao = 'PENDENTE';
