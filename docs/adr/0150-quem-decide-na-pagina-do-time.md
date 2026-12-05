# ADR-0150: A página do Time mostra quem decide

- **Situação:** proposta (05/12/2026), em prévia no branch `quem-decide-no-time`.

## Contexto

A página do Time mostrava só o Técnico. Num Time sem Técnico, quem decide Pedidos, Convites e
Trocas casadas é o Capitão com Vínculo (ADR-0111). Sem ele, vale só o prazo. Ninguém conseguia
ver isso: para saber se um Time responderia, os Jogadores olhavam página por página e não
encontravam a informação.

## Decisão

- Time sem Técnico ganha uma linha no cabeçalho, no lugar da linha do Técnico:
  - com Capitão com Vínculo: "Sem Técnico · Quem decide é o Capitão, <Apelido ou @>";
  - sem ninguém: "Sem Técnico · Nem Capitão com Vínculo: Pedidos e Convites valem no prazo".
- O dado sai no `liga.json` (`times[].decide`) só quando a exportação conhece os Vínculos (a do
  coletar). Fora disso, o campo fica ausente e a linha não aparece, para não mostrar "ninguém"
  por engano.

## Considered Options

- **Não mostrar o "ninguém":** rejeitada. É justamente a informação que os Jogadores procuravam,
  e com o ADR-0149 ela já não abre o furo da Troca casada.
