# ADR-0151: Convite para quem não tem Vínculo precisa de quem possa segurar

- **Situação:** aceita (05/12/2026). Ajusta o ADR-0124; completa o ADR-0149.

## Contexto

Pelo ADR-0124, o Convite para quem não tem Vínculo vale como aceito no fim do prazo, a não ser
que quem decide no Time de origem segure. Num Time sem Técnico e sem Capitão com Vínculo,
ninguém pode segurar, e o Convite passava sozinho. É a mesma brecha da Troca casada (ADR-0149),
de mão única: o Técnico podia levar os melhores Jogadores sem Vínculo dos Times sem ninguém. Com
a página do Time mostrando quem decide (ADR-0150), esses Times ficariam fáceis de achar.

## Decisão

- Não dá para convidar um Jogador sem Vínculo se o Time dele não tem Técnico nem Capitão com
  Vínculo. O Convite volta com o motivo e nada fica aberto.
- Com Vínculo, o Convite segue igual (o próprio Jogador aceita ou recusa). Se o Jogador sem
  Vínculo quiser mudar, ainda pode pedir com TRANSFERIR no comentário.

## Considered Options

- **Deixar o Convite expirar no prazo:** mesmo efeito, mas fica um Convite aberto sem chance de
  passar. Barrar na hora é mais claro.
