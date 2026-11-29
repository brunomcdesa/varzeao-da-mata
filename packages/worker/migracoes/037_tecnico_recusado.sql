-- Painel do Dono (ADR-0121): o dono recusa um pedido para ser Técnico pelo site, e a aprovação
-- de um Técnico derruba os outros pedidos para o mesmo Time. RECUSADO guarda quando (saiu_em) e
-- por quê (motivo: RECUSADO_PELA_LIGA ou TIME_COM_TECNICO); o Jogador segue jogando.
ALTER TABLE tecnico DROP CONSTRAINT IF EXISTS tecnico_status_check;
ALTER TABLE tecnico ADD CONSTRAINT tecnico_status_check CHECK (status IN ('PEDIDO', 'ATIVO', 'SAIU', 'RECUSADO'));
