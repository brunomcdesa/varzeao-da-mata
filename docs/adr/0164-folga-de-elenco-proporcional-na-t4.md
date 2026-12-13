# ADR-0164: Folga de Elenco proporcional à capacidade da T4

**Status:** aceito (13/12/2026)

## Contexto

O equilíbrio entre Times permitia uma diferença máxima de cinco Jogadores, definida quando cada
Time tinha 14 vagas. Na T4, a capacidade passou a 30 vagas, mas a regra permaneceu fixa e
bloqueava transferências para Times existentes que ainda tinham espaço proporcionalmente.

## Decisão

- Manter a folga de cinco Jogadores até a T3.
- Na T4, escalar a folga na mesma proporção da capacidade: `ceil(5 × 30 / 14)`, ou 11 Jogadores.
- Aplicar a mesma folga nas transferências, inscrições e opções de Times mostradas no painel.

## Consequências

- O equilíbrio relativo dos Elencos permanece equivalente ao das temporadas anteriores.
- O painel de Transferência aceita as três novas Posições da T4; o processamento continua aplicando
  os limites por Posição válidos para cada temporada.
