# ADR-0162: Seletor de Formação da T4 e decisões do onze

- **Situação:** aceita (09/12/2026). Vale a partir da T4, no branch `t4-onze`. Nada muda na T3.

## Contexto

O worker e a borda já aceitam as 6 Formações de 11 (ADR-0148, migração 048), mas o site ainda
listava as 4 de 7 em campo. O dono também decidiu duas pendências do onze.

## Decisão

- **Seletor do Capitão:** na T4, Postura/Formação do site (página do Time, painel do Jogador e
  painel do Técnico) listam as 6 Formações da T4, cada uma com mini-campo de 11 e uma linha de
  descrição (`DESCRICAO_DA_FORMACAO_T4`). Até a T3 continuam as 4 de antes. A Formação guardada de
  outra Temporada não vale: cai na padrão (2-2-2 até a T3, 4-4-2 na T4).
- **5-3-2:** fica com 2 volantes + 1 meia (variante defensiva, diferente da 3-5-2).
- **Câmera:** vale o zoom 1,2× atual do Reels e do Ao Vivo na T4. A câmera que segue a bola foi
  descartada.

## Consequências

- Mudança visual: a prévia (`previa-formacao-t4`) foi enviada ao dono antes de qualquer merge.
- Teste em `packages/site/test/planoDoTime.test.ts` (lista por Temporada, padrão por Temporada e 11
  vagas por Formação).
