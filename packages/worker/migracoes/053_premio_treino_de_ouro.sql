-- ADR-0195: o Treino de ouro passa a pagar 30 Moedas, inclusive a quem já tinha o selo.
INSERT INTO lancamento_moedas (jogador_id, tipo, referencia, valor, descricao)
SELECT jogador_id, 'CONQUISTA', 'TREINO_DE_OURO', 30, 'Conquista: Treino de ouro' FROM conquista WHERE codigo = 'TREINO_DE_OURO'
ON CONFLICT (jogador_id, tipo, referencia) DO NOTHING;
UPDATE conquista SET pagou = true WHERE codigo = 'TREINO_DE_OURO';
