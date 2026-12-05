# ADR-0149: Gorro de Natal e Itens de época

- **Situação:** aceita (05/12/2026). Vale já na T3, a partir de dezembro de 2026.

## Contexto

A Loja da T4 vai ganhar mais Itens, e um deles é o Gorro de Natal, só em dezembro. Como dezembro
já começou, ele entra na T3, antes do resto do catálogo novo. Ele também abre um tipo novo de
Item: o que só fica à venda numa época do ano.

## Decisão

- **Item de época:** o Item tem um mês (`mes`, 1 a 12). Só se compra nesse mês, no horário de
  Brasília. Quem comprou equipa, tira e equipa de novo o ano todo. Fora do mês, a prateleira só
  mostra o Item para quem já é dono.
- **Gorro de Natal:** básico (20 Moedas), mês 12. Gorro vermelho com barra e pompom brancos e a
  ponta caída de lado (escolhida entre duas prévias: a outra era reta, com o pompom em cima).
  - Jogador: Encaixe novo **Chapéu**. O gorro cobre as três linhas de cima da cabeça, por cima
    do corte, do topete e da Faixa. Some no mergulho do goleiro, como a Faixa.
  - Técnico: Item próprio no Encaixe do Boné, com o mesmo desenho. Segue a regra da Loja do
    Técnico (ADR-0111): só na segunda fase.
- Nada muda na simulação: é só visual, congelado na Escalação como os outros Itens (ADR-0087).

## Consequências

- O Chapéu é o Encaixe dos próximos Itens de cabeça (boné de goleiro e chapéu de palha da T4).
- Novos Itens de época (outra festa, uma Faixa da Temporada) só precisam do `mes`.
