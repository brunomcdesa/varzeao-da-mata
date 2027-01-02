-- As 6 Formações que entram com a T5 em andamento (ADR-0242).
ALTER TABLE postura DROP CONSTRAINT IF EXISTS postura_formacao_check;
ALTER TABLE postura ADD CONSTRAINT postura_formacao_check
  CHECK (formacao IN ('2-2-2', '2-3-1', '3-2-1', '3-1-2', '4-4-2', '4-3-3', '3-5-2', '4-2-3-1', '5-3-2', '4-1-2-1-2',
                      '4-4-2 (T5)', '4-3-3 (2)', '3-4-3', '5-4-1', '4-2-4',
                      '4-3-2-1', '4-2-1-3', '3-4-2-1', '4-4-1-1', '4-2-2-2', '4-1-4-1'));
