-- O Coque grátis saiu (ADR-0156): o coque é só o Corte da Loja. Quem já tinha escolhido volta ao Curto.
UPDATE jogador SET visual = jsonb_set(visual, '{penteado}', '"CURTO"') WHERE visual->>'penteado' = 'COQUE';
