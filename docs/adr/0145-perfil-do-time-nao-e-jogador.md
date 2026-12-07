# ADR-0145: o Perfil do Time não é Jogador

- **Situação:** aceita (03/12/2026).

## Contexto

Os Perfis do Time comentam "entra no Time" para chamar gente. O leitor entendia o comentário
como Inscrição e o perfil virava Jogador. Aconteceu duas vezes: o @leaoo.fc (removido em 25/11)
e o @besouro_fc_oficial, que entrou como goleiro da Tartaruga, foi escalado e por isso não
pôde ser removido pelo `remover-jogador` (03/12).

## Decisão

- Todo @ que já foi Perfil do Time fica em `historico_perfil_do_time` para sempre (o atual e os
  trocados, como o @tucanofutebolclube_ofc). O `perfil-do-time` grava ali ao reconhecer.
- Comentário de um desses @ nunca é Inscrição, Transferência nem voto: resultado
  `PERFIL_DO_TIME`. Vale também para a Inscrição pela DM e pela Fila.
- `afastar-perfis-do-time` (workflow, com simulação) tira do jogo quem já tinha entrado: nunca
  escalado é apagado; já escalado fica banido (sai do Elenco e da Escalação, o histórico fica,
  porque Partidas jogadas nunca mudam). O `perfil-do-time` faz o mesmo com o @ que reconhece.

## Consequências

- Perfil de Torcida (não reconhecido) ainda pode virar Jogador; se o dono quiser barrar, o
  caminho é reconhecê-lo ou removê-lo à mão.
- O banido não volta sozinho.
