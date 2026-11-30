# ADR-0125: Troca de Conta

**Status:** aceito (30/11/2026)

## Contexto

O Jogador pertence à conta do Instagram (`ig_user_id`), não ao @: se a pessoa só muda o @ da
mesma conta, a coleta já atualiza sozinha. Mas há seguidores que passam a usar **outra conta** e
pedem para levar o Jogador junto. Até aqui, a conta nova só podia se inscrever como novato, e
toda a história (Partidas, gols, desarmes, Notas, OVR, Selos, Moedas) ficava na conta antiga.

## Decisão

- **Troca de Conta**: o dono roda o workflow `troca-de-conta` com o @ antigo e o @ novo (primeiro
  sem "gravar", para conferir). O Jogador continua o mesmo (mesmo id): mesmo Time, mesma Posição,
  mesmo OVR e Habilidades, e todo o histórico vai junto, porque tudo aponta para o id do Jogador.
  Só a conta (`ig_user_id` e @) muda. Partidas já jogadas não mudam.
- O id da conta nova vem da DM da Liga, se a pessoa já mandou mensagem. Senão, fica provisório
  (`dm-<@>`) e o primeiro comentário do @ novo assume o Jogador, como na Inscrição pela DM.
- O Apoio (ADR-0108), que é guardado pelo @, vai junto para o @ novo.
- **O @ novo já é Jogador** (se inscreveu sozinho antes de avisar): a troca para e avisa. O dono
  remove o duplicado com o `remover-jogador` e roda a troca de novo. Assim duas histórias nunca
  se misturam.
- **A conta antiga fica livre**: deixa de ser Jogador e pode se inscrever de novo como novato.
  Comentário dela feito antes da troca não é relido pela coleta (senão um pedido velho a
  inscreveria sozinha).
- Cada troca fica registrada em `troca_de_conta` (de qual conta para qual, e quando).
- Vínculos do site continuam: eles apontam para o Jogador, não para a conta.
