# T4 — o que falta fazer (Partida longa e onze em campo)

Estado em 09/12/2026, branch `t4-onze`. Base pronta: Partida longa (ADR-0155), simulação com onze (ADR-0160), Escalação de 11 e desenho do onze no Reels/Ao Vivo com zoom 1,2× (ADR-0148).

## Feito
- Inscrição nas Posições novas; Fila de espera, Stories, painel, Técnico e correção de Limite usam o Limite da T4 (ADR-0148, `test/inscricaoT4.test.ts`).
- Site e App: Elenco com as 7 Posições, filtros, painel e cartão com 8 Habilidades (CRU/VEL/MAR) e Escalação de 11 na página do Time (aprovado em 09/12/2026).
- 4-4-2 igual à do futebol real (2 meias + 2 pontas, sem volantes); as outras 5 Formações conferidas. Rotas e retas de Nota recalibradas (3,57 gols por jogo no 70 × 70; tabela no ADR-0160).

## Falta
1. **Seletor de Formação do Capitão no site** (feito no branch `t4-seletor-formacao`, ADR-0162): as 6 Formações, com mini-campo de 11. Prévia enviada ao Bruno; falta a aprovação dele para aplicar. Especializações das Posições novas já listam no painel do Jogador.
2. **Worker sem T4 em alguns caminhos** (feito no branch `t4-worker-onze`, aguardando PR): `corrigirTrocasDePosicao` e o OVR à mão (`forcarOvr`) apagavam Cruzamento, Velocidade e Marcação; agora mantêm as 8, com teste. Sobra só `rebalanceamento.ts` (TAMANHO_DA_A = 7), que é da T2 e não roda na T4.
3. **Reels da Partida longa**: Reels de anúncio na série da T4. Prévia e aprovação antes de postar.
4. **Narração**: conferir as falas novas (corte, cruzamento, lançamento, volante) com Gemini. Testes de voz pequenos e espaçados.
5. **Medir a cota do Gemini** com o Ao Vivo de 8/10 min (aceito usar mais pedidos, com o lite de reserva).
6. **Recalibrar a evolução das Habilidades** para as 7 Posições e 8 Habilidades (`calibrar-t4`, `calibrar-onze`) quando tudo estiver integrado. A Nota já foi recalibrada; falta conferir faltas, cartões e evolução contra a T3.
7. **Medir a adesão**: resumo da audiência do Ao Vivo (pico, média, entradas) para decidir o salto de 8 para 10 min no fim da T4.
8. **Subir do `t4-onze` para o `master`**, só com aprovação do dono, depois de `pnpm -r test` e `pnpm -r typecheck` completos.

## Decidido pelo dono (09/12/2026, ADR-0162)
- 5-3-2 fica com 2 volantes + 1 meia.
- Vale o zoom 1,2× atual na T4; a câmera que segue a bola foi descartada.

## Regras
Prévia antes de qualquer mudança visual; regra nova ganha teste; decisão vira ADR; termo novo vai ao GLOSSARY; `pnpm -r test` e `pnpm -r typecheck` antes de subir.
