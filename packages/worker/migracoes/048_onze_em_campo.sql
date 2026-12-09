-- Onze em campo na T4 (ADR-0148): as Posições LAT, VOL e PON e as Formações de 11 passam a caber
-- no banco, e o Treino aceita as Habilidades novas. Até a T3 nada muda: o código só grava as
-- novas a partir da T4. `jogador` é a view de `jogador_todos` (ADR-0106).
ALTER TABLE jogador_todos DROP CONSTRAINT IF EXISTS jogador_posicao_check;
ALTER TABLE jogador_todos ADD CONSTRAINT jogador_posicao_check CHECK (posicao IN ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'));
ALTER TABLE escalacao DROP CONSTRAINT IF EXISTS escalacao_posicao_check;
ALTER TABLE escalacao ADD CONSTRAINT escalacao_posicao_check CHECK (posicao IN ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'));
ALTER TABLE escalacao DROP CONSTRAINT IF EXISTS escalacao_posicao_de_origem_check;
ALTER TABLE escalacao ADD CONSTRAINT escalacao_posicao_de_origem_check CHECK (posicao_de_origem IN ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'));
ALTER TABLE pedido_transferencia DROP CONSTRAINT IF EXISTS pedido_transferencia_posicao_check;
ALTER TABLE pedido_transferencia ADD CONSTRAINT pedido_transferencia_posicao_check CHECK (posicao IN ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'));
ALTER TABLE convite DROP CONSTRAINT IF EXISTS convite_posicao_check;
ALTER TABLE convite ADD CONSTRAINT convite_posicao_check CHECK (posicao IN ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'));
ALTER TABLE troca_casada DROP CONSTRAINT IF EXISTS troca_casada_posicao_check;
ALTER TABLE troca_casada ADD CONSTRAINT troca_casada_posicao_check CHECK (posicao IN ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'));
ALTER TABLE fila_espera DROP CONSTRAINT IF EXISTS fila_espera_posicao_check;
ALTER TABLE fila_espera ADD CONSTRAINT fila_espera_posicao_check CHECK (posicao IN ('GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'));
ALTER TABLE postura DROP CONSTRAINT IF EXISTS postura_formacao_check;
ALTER TABLE postura ADD CONSTRAINT postura_formacao_check
  CHECK (formacao IN ('2-2-2', '2-3-1', '3-2-1', '3-1-2', '4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2'));
ALTER TABLE jogador_todos DROP CONSTRAINT IF EXISTS jogador_treino_check;
ALTER TABLE jogador_todos ADD CONSTRAINT jogador_treino_check CHECK (treino IN ('FIN', 'PAS', 'DRI', 'DEF', 'GOL', 'CRU', 'VEL', 'MAR'));
