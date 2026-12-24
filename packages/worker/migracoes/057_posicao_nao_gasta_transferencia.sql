-- Mudar só de Posição no próprio Time não gasta a Transferência (ADR-0218). Quem já tinha gasto a
-- troca assim na Temporada de agora recebe ela de volta.
UPDATE transferencia x
   SET gratis = true
  FROM temporada t
 WHERE t.id = x.temporada_id
   AND t.status IN ('PRE_TEMPORADA', 'EM_ANDAMENTO')
   AND x.de_time = x.para_time
   AND NOT x.gratis;
