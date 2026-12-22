# ADR-0204: Supercopa de 4 campeões, a partir da T6

- **Situação:** substituída (22/12/2026) pelo ADR-0209 (Mundial da Mata). O código foi desfeito antes de valer:
  a Supercopa segue o jogo único do ADR-0118, e a ideia dos campeões virou o Mundial da Mata.

## Contexto

O seguidor rato_e.c sugeriu um torneio entre os campeões da Série A e da Série B e os finalistas
da Copa, com semifinais e final, para dar à Série B a chance de um título de toda a Liga. A ideia
foi bem recebida nos comentários. Uma competição separada repetiria o jogo da Supercopa (campeão
da A × campeão da Copa) poucos dias depois, então o dono decidiu ampliar a Supercopa.

## Decisão

- **Quem joga:** o campeão da Série A, o campeão da Série B, o campeão da Copa e o vice da Copa,
  todos da Temporada anterior. Substitui a Supercopa de jogo único (ADR-0118) a partir da
  abertura da T6. A da T5, com os campeões da T4, ainda é de jogo único.
- **Time em duas vagas:** as vagas são preenchidas nesta ordem: campeão da A, campeão da B,
  campeão da Copa e vice da Copa. Um Time que já tem vaga deixa a seguinte para o melhor da
  tabela da Série dele que ainda está fora (o vice; se o vice já está dentro, o 3º).
- **Chaveamento fixo:** a Semi 1 é campeão da A × campeão da Copa e a Semi 2 é campeão da B ×
  vice da Copa.
- **Dias:** Semifinais no sábado, dia seguinte ao nascimento da Temporada (Semi 2 às 17h e Semi 1
  às 18h). Final no domingo às 18h. A Copa começa na terça, então a Pré-temporada cresce um dia:
  a Temporada começa 5 dias depois da última Rodada, e não mais 4.
- **Mando:** nas Semifinais, mandam o campeão da A e o campeão da B. Na Final, manda o Time que
  veio da Liga; se os dois vieram, o campeão da A; se nenhum veio, o campeão da Copa.
- **Jogo:** jogo único, com Disputa de pênaltis no empate.
- **Elenco e cartões:** joga quem estava no Elenco no Corte da última Rodada (ADR-0118). Cartão
  não vale fora da Supercopa, mas o vermelho na Semifinal tira o Jogador da Final. Amarelo não
  pendura.
- **Janela:** continua fechada do nascimento até o fim da Final.
- **Prêmio:** a estrela azul (ADR-0175) e 30 Moedas para quem entrou em campo pelo campeão na
  Final e para o Técnico ativo. O vice não ganha prêmio.
- **Craque da Supercopa:** um só, no Resumo da Final, com 5 Candidatos tirados dos jogos dos
  dois dias (quem caiu na Semifinal também concorre). O Resumo das Semifinais não tem votação.
- **Amistosos:** os Times de fora jogam nos horários livres dos dois dias, com a regra dos dias
  da Copa (ADR-0129, ADR-0138). Quem cai na Semifinal joga Amistoso no domingo.
- O Craque da Temporada não muda.

## Consequências

- As Semifinais ficam na Rodada 99 do Mata-mata e a Final na 100, todas com
  `copa_etapa = 'SUPERCOPA'`. O que já trata a Supercopa (fora da Copa e da Série, Elenco da
  Temporada anterior) vale para os três jogos sem migração.
- `criarSupercopa` cria só as Semifinais. `avancarSupercopaPendente` (`supercopaDeQuatro.ts`,
  chamada nos jobs `escalar` e `resumo`) cria a Final quando as duas Semifinais têm vencedor.
- `fecharSupercopaPendente`, os títulos da Carreira e a Supercopa do site olham só a Final.
- O Resumo da Temporada anterior anuncia as duas Semifinais e o dia delas.
- Telas: a cartela da Supercopa na Abertura recebe `supercopa.semis`; o Resumo das Semifinais
  ganha `semisDaSupercopa` e a cartela da Final de amanhã; o Narrador e o Ao Vivo tratam a
  Semifinal como vaga na Final, não como Título.
