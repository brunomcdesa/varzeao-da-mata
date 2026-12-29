# Corte sem releitura e exportação em lote

As Escalações saíam no site de 11 a 16 minutos depois do Corte (29/12, Partida 348: Corte às 8h30, site às 8h45), e em alguns jogos o job `escalar` passava dos 20 minutos e era cancelado. Três coisas cresciam com a Liga:

- a etapa do Corte (ADR-0038) relia um a um, cada um na sua transação, todos os comentários já vistos (mais de 800). O `coletar` já pulava esses de uma vez; o Corte, não;
- a exportação do site fazia consultas por Partida escalada (o Plano do Time) e por Rodada (os Candidatos), e o Corte exporta duas vezes: a cópia privada do Ao Vivo e o site;
- as sessões de Vínculo eram lidas do KV uma a uma, duas vezes.

**Decisão.** O Corte usa o mesmo filtro do `coletar` (`comentariosALer`). A exportação lê os Planos e os Candidatos em uma consulta cada, seja qual for o número de Partidas. Os Vínculos são lidos em paralelo (no limite do ADR-0136) e uma vez só por Corte. O job escreve no log quanto levou cada passo depois do Corte.

**Consequência.** O tempo do Corte deixa de crescer com o histórico da Liga nesses três pontos. As regras não mudam: o que era lido, escalado e publicado continua igual. O `coletar` também fica mais rápido, porque exporta o mesmo site.
