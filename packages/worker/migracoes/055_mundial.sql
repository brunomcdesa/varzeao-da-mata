-- Mundial da Mata (ADR-0209): a cada 4 Temporadas, os campeões do ciclo num mata-mata nos
-- primeiros dias da Pré-temporada seguinte. Mora no Mata-mata da Temporada que ele abre
-- (Rodadas 91 a 94), com a etapa MUNDIAL na própria Partida.
ALTER TABLE partida DROP CONSTRAINT IF EXISTS partida_copa_etapa_check;
ALTER TABLE partida ADD CONSTRAINT partida_copa_etapa_check
  CHECK (copa_etapa IN ('CLASSICO', 'OITAVAS', 'REPESCAGEM', 'QUARTAS', 'SEMIFINAL', 'FINAL', 'SUPERCOPA', 'MUNDIAL'));
ALTER TABLE temporada ADD COLUMN IF NOT EXISTS campeao_mundial_id text REFERENCES time (id);
-- Prêmios individuais (Chuteira, Garçom, Muralha e Luva de Ouro): vários se empatarem em tudo.
CREATE TABLE IF NOT EXISTS premio_mundial (
  temporada_id integer NOT NULL REFERENCES temporada (id),
  premio text NOT NULL CHECK (premio IN ('CHUTEIRA', 'GARCOM', 'MURALHA', 'LUVA')),
  jogador_id bigint NOT NULL,
  time_id text NOT NULL REFERENCES time (id),
  numero numeric NOT NULL,
  PRIMARY KEY (temporada_id, premio, jogador_id)
);
-- 60 Moedas pelo Título e 20 por prêmio individual.
ALTER TABLE lancamento_moedas DROP CONSTRAINT IF EXISTS lancamento_moedas_tipo_check;
ALTER TABLE lancamento_moedas ADD CONSTRAINT lancamento_moedas_tipo_check
  CHECK (tipo IN ('SALARIO', 'GOL', 'ASSISTENCIA', 'SELECAO_RODADA', 'CRAQUE_RODADA', 'TITULO', 'TITULO_COPA', 'TITULO_SUPERCOPA', 'TITULO_MUNDIAL', 'PREMIO_MUNDIAL', 'BONUS_LARGADA', 'PALPITE', 'CONQUISTA', 'COMPRA', 'VITORIA'));
