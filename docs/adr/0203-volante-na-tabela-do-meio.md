# 0203 — Volante na tabela do Meio

- Status: aceito (prévia em vídeo enviada em 21/12/2026, aguardando aprovação do Bruno)
- Data: 2026-12-21

## Contexto

No plano da Entrega 2 do ADR-0202 havia um novo duelo no passe da tabela. Ao olhar o motor de onze, esse duelo já existe: na rota Meio, o criador (Passe) disputa com o volante (Marcação) na criação. Se perde, o lance é DESARME ("Meio: criador × volante"); se ganha, o volante fica "superado no meio". O desenho da tabela não usava esse volante, que ficava parado.

## Decisão

- **Sem regra nova e sem calibração:** o resultado do jogo não muda e `VERSAO_SIM_T5` não sobe. O motor, a Nota e as estatísticas ficam como estão.
- Só no desenho, na T5 com onze em campo (`temMovimentoDaT5`, ADR-0202): na tabela do Meio com criação bem-sucedida, o volante que a sim já sorteou (`lance.volante`) vai no criador para cortar a tabela, chega atrasado e fica para trás.
- Quando o volante vence, o lance já é DESARME e continua com o desenho do desarme.
- Só aparece com um volante em campo (4-3-3, por exemplo); formações sem VOL não têm esse jogador.
- **Segunda versão da prévia (a pedido do Bruno):**
  - Tentativa visível: na tabela que passa, o volante estica o pé (carrinho) e erra a bola.
  - Mais gente: um segundo adversário fecha a linha de passe, e agora são os três mais perto de quem conduz, dos dois lados (ADR-0202).
  - Mais ritmo: o movimento começa mais cedo e com mais força.
  - Volante no drible: na criação do Meio, quem tenta o bote é o volante que a sim já sorteou.
  - Corte visível: quando o volante vence (DESARME do Meio), o criador toca para o apoio e o volante pega a bola no meio do passe. Ele antecipa (sai da marcação cedo e entra na linha de passe antes da bola), corta de pé, sem carrinho, e a bola sai desviada para o lado antes de ele dominar e sair jogando.
- Prévia: `packages/renderer/scripts/previa-movimento-video.ts`.
