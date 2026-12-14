# ADR-0154: Loja da abertura da T4

- **Situação:** aceita (07/12/2026). Vale a partir da Pré-temporada da T4. Nada muda na T3.

## Contexto

A Loja da T4 ganha mais Itens, metade na abertura e metade na Rodada 4, como na T3. Esta é a
metade da abertura, desenhada em prévias e aprovada item por item. A segunda metade
(comemorações novas, Rastro de fogo, Item de Conquista e o preço Épico) terá ADR próprio.

## Decisão

- **Fases contadas desde a T3:** cada Temporada tem duas fases (abertura e Rodada 4). T3 = 1 e
  2, T4 = 3 e 4, T5 = 5 e 6. Um Item entra numa fase e fica à venda dali em diante; quem comprou
  usa para sempre. `ateFase` tira um Item da venda depois de uma fase (a Faixa da T4 só na T4).
- **Itens novos da abertura da T4 (fase 3):**
  - Cabelo pintado (Encaixe novo): platinado, vermelho, azul, verde e rosa. Troca a cor do cabelo.
  - Cortes: Moicano, Black power, Coque, Mullet e Dreads. Barbas: Costeleta e Barba por fazer
    (numa sombra da pele).
  - Meião arriado (Encaixe Meião): canela de fora, meião no tornozelo.
  - Segunda pele (Encaixe novo) nas 7 cores básicas: a pele dos braços ganha a cor da manga.
  - Cordão de ouro (raro, Encaixe novo).
  - Chuteira bicolor (rara): rosa e preta, azul e branca, laranja e preta.
  - Faixa da T4: marinho com o centro dourado, só à venda na T4.
  - Goleiro: Calça de goleiro (Encaixe novo), Boné de goleiro (no Chapéu, só para goleiro, nas
    cores da camisa) e Luva bicolor (rara): rosa e preta, azul e branca.
  - Técnico: Chapéu de palha e Viseira (no lugar do Boné), Agasalho retrô (mangas brancas, na
    Roupa), Garrafa de café e Megafone (raro) no Encaixe novo "Na mão". Com prancheta, o que vai
    na mão passa para a outra mão.
- **Preços:** os de sempre (básico 20, raro 100).
- **Só do goleiro:** a Luva, a Calça e o Boné de goleiro. Quem não é goleiro não vê nem compra;
  se mudar de Posição, o Item continua dele, mas não aparece no boneco de linha.
- Só visual: a simulação não muda.

## Consequências

- `faseDaLoja` passa a devolver o número da fase contada desde a T3 (antes, só 1 ou 2).
- O agasalho "nas cores do Time" da lista inicial virou o Agasalho retrô: o agasalho de hoje já
  é nas cores do Time.
