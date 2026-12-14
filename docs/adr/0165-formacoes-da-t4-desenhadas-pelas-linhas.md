# ADR-0165: Formações da T4 desenhadas pelas linhas do nome

- **Situação:** aceita pelo dono (14/12/2026) na prévia; no branch `t4-formacoes-campo`, aguardando o PR.
  Só muda o desenho: vagas, simulação e Escalação ficam como estão (ADR-0148, ADR-0160).

## Contexto

O campinho do site, o mini-campo do Capitão e o desenho da partida (Reels, Ao Vivo, Replay)
agrupavam as linhas pela Posição: lateral sempre com a zaga, ponta sempre com o atacante. Por isso
a 3-5-2 aparecia como 5 atrás, 3 no meio e 2 na frente, e a 4-4-2 como 4-2-4.

## Decisão

- Cada Formação ganha as próprias linhas (`LINHAS_DA_FORMACAO_T4`), com os números do nome:
  - **4-4-2:** 4 atrás (2 laterais, 2 zagueiros), 4 no meio (2 pontas nas beiradas, 2 meias), 2 atacantes.
  - **4-3-3:** 4 atrás, meias nos lados com o volante um pouco atrás, 3 na frente (2 pontas e o atacante).
  - **3-5-2:** 3 zagueiros atrás; os 2 laterais viram alas na linha do meio, com 2 meias e o volante.
  - **4-2-3-1:** 4 atrás, 2 volantes, 3 na linha do meia (2 pontas e o meia), 1 atacante.
  - **5-3-2:** 5 atrás (3 zagueiros e 2 laterais), 3 no meio (2 volantes e o meia), 2 atacantes.
  - **4-1-2-1-2:** 4 atrás, 1 volante, 2 meias, 1 meia à frente, 2 atacantes.
- `desenhoDaFormacaoT4` devolve x e y de cada vaga; o site, o mini-campo e o renderer só trocam o
  y pela escala do campo deles. O 1º de cada Posição continua sendo o da esquerda de quem ataca.
- Quem recebe só a lista de Posições acha a Formação pelas vagas (`formacaoDasPosicoesT4`); se não
  achar, cai no desenho por Posição de antes.

- **Espaço na partida:** com a frente em 0,40 do campo, a linha da frente de um Time caía na altura
  da linha do meio do outro (os 2 lados espelhados) e os 22 se amontoavam no centro. A frente
  passa para 0,46 e a defesa para 0,86 (goleiro em 0,94): as linhas dos dois Times ficam
  intercaladas, sem se encostar. O zoom do campo sobe de 1,2× para **1,35×** (escolha do dono em 14/12/2026, depois de ver 1,2×, 1,35× e 1,5×); o boneco continua do mesmo tamanho na tela. Substitui o 1,2× do ADR-0148 e do ADR-0162.

## Consequências

- Mudança visual: prévia ao dono antes de juntar ao master.
- Pontas passam de x 0,14/0,86 para 0,12/0,88, como os laterais.
- Testes em `packages/site/test/formacoesNoCampo.test.ts` e `packages/renderer/test/onze.test.ts`.
- `pnpm --filter @liga/site exec node scripts/previa-formacoes.mjs <pasta>` gera a prévia das 6.
