# T4 — o que falta fazer (Partida longa e onze em campo)

Estado em 09/12/2026, branch `t4-onze`. Base pronta: Partida longa (ADR-0155), simulação com onze (ADR-0160), Escalação de 11 e desenho do onze no Reels/Ao Vivo com zoom 1,2× (ADR-0148).

## Feito
- Inscrição nas Posições novas; Fila de espera, Stories, painel, Técnico e correção de Limite usam o Limite da T4 (ADR-0148, `test/inscricaoT4.test.ts`).
- Site e App: Elenco com as 7 Posições, filtros, painel e cartão com 8 Habilidades (CRU/VEL/MAR) e Escalação de 11 na página do Time (aprovado em 09/12/2026).
- 4-4-2 igual à do futebol real (2 meias + 2 pontas, sem volantes); as outras 5 Formações conferidas. Rotas e retas de Nota recalibradas (3,57 gols por jogo no 70 × 70; tabela no ADR-0160).

## Falta
1. **Seletor de Formação do Capitão no site**: as 6 Formações na interface, com prévia antes de aplicar. Formações e Especializações ainda não aparecem no site.
2. **Worker sem T4 em alguns caminhos**: `corrigirTrocasDePosicao` e outros que ainda assumem 5 Posições.
3. **Reels da Partida longa**: Reels de anúncio na série da T4. Prévia e aprovação antes de postar.
4. **Narração**: conferir as falas novas (corte, cruzamento, lançamento, volante) com Gemini. Testes de voz pequenos e espaçados.
5. **Medir a cota do Gemini** com o Ao Vivo de 8/10 min (aceito usar mais pedidos, com o lite de reserva).
6. **Recalibrar a evolução das Habilidades** para as 7 Posições e 8 Habilidades (`calibrar-t4`, `calibrar-onze`) quando tudo estiver integrado. A Nota já foi recalibrada; falta conferir faltas, cartões e evolução contra a T3.
7. **Medir a adesão**: resumo da audiência do Ao Vivo (pico, média, entradas) para decidir o salto de 8 para 10 min no fim da T4.
8. **Subir do `t4-onze` para o `master`**, só com aprovação do dono, depois de `pnpm -r test` e `pnpm -r typecheck` completos.

## Em aberto (decisão do dono)
- 5-3-2: manter 2 volantes + 1 meia (variante defensiva, diferente da 3-5-2) ou trocar para 3 meias como no futebol real.

## Regras
Prévia antes de qualquer mudança visual; regra nova ganha teste; decisão vira ADR; termo novo vai ao GLOSSARY; `pnpm -r test` e `pnpm -r typecheck` antes de subir.
