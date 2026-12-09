# T4 — o que falta fazer (Partida longa e onze em campo)

Estado em 09/12/2026, branch `t4-onze`. Feito: Partida longa (ADR-0155), simulação com onze (ADR-0154), Escalação de 11 e desenho do onze no Reels/Ao Vivo com zoom 1,2× (ADR-0148, aprovado pelo dono).

## Falta
1. ~~Inscrição nas Posições novas~~ — feito (ADR-0148, `test/inscricaoT4.test.ts`). Resta só a Fila de espera e a tela do Técnico (`tecnico.ts`, `painel.ts`, `storiesDoDia.ts`, `limitePorPosicao.ts`) ainda usarem o Limite de 7 em campo: trocar para o da T4.
2. **Site e App**: Elenco com as 7 Posições, Limite de 30 Jogadores, 8 Habilidades (CRU/VEL/MAR), Formações e Especializações na interface. Prévia antes de aplicar.
3. **Reels da Partida longa**: Reels de anúncio na série da T4. Prévia e aprovação antes de postar.
4. **Narração**: conferir as falas novas (corte, cruzamento, lançamento, volante) com Gemini. Testes de voz pequenos e espaçados.
5. **Medir a cota do Gemini** com o Ao Vivo de 8/10 min (aceito usar mais pedidos, com o lite de reserva).
6. **Recalibrar Nota e evolução** quando tudo estiver integrado (`calibrar-t4`, `calibrar-onze`). Meta: ~4 gols por jogo, faltas, cartões, Nota e evolução parecidas com a T3.
7. **Medir a adesão**: resumo da audiência do Ao Vivo (pico, média, entradas) para decidir o salto de 8 para 10 min no fim da T4.
8. **Subir do `t4-onze` para o `master`**, só com aprovação do dono.

## Regras
Prévia antes de qualquer mudança visual; regra nova ganha teste; decisão vira ADR; termo novo vai ao GLOSSARY; `pnpm -r test` e `pnpm -r typecheck` antes de subir.
