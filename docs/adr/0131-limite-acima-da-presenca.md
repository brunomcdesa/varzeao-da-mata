# 0131 — Limite de Partidas Fora acima da Presença

## Contexto
O Limite de Partidas Fora (ADR-0043) punha quem ficou 2 Partidas seguidas fora no mesmo nível da Presença. Com os dois com prioridade, desempatava o rodízio de sempre: joga quem jogou menos. Na Sucuri, um goleiro chegou depois com menos jogos e confirmou Presença em todo jogo; o outro ficou fora até o novo empatar em jogos, bem mais que 2 Partidas seguidas.

## Decisão
- Ordem do rodízio, por Posição: titulares fixados (ADR-0111), Craque da Rodada anterior, **quem estourou o Limite de Partidas Fora**, depois Presença, Resenha no Clássico e corte da Formação (mesmo nível), depois jogou menos, jogou há mais tempo, inscreveu antes.
- Entre os que estouraram o Limite, segue o rodízio de sempre.
- Vale a partir do próximo jogo escalado. Não é mudança na simulação: não sobe a VERSAO_SIM. Partidas já jogadas não mudam.

## Consequências
- A Presença não segura mais um Jogador fora além do Limite.
- Ainda dá para passar de 2 Partidas fora quando há mais Jogadores no Limite do que vagas na Posição, ou quando a vaga vai para um fixado ou para o Craque.
- O Reels de novidades da T2 (`novidades.ts`) ainda lista o Limite junto da Presença; é um anúncio já publicado e fica como está.
