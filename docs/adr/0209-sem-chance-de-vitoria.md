# 0209 — Sem Chance de vitória nas Partidas

- Status: aceito (pedido do dono)
- Data: 2026-12-22

## Contexto

A porcentagem de vitória de cada Partida (ADR-0142) estava gerando muita controvérsia entre os seguidores, principalmente quando o favorito não vencia.

## Decisão

1. A Chance de vitória sai de tudo que é público: lista de Jogos e página da Partida no site, abertura, capa e cartela "Números do jogo" no Reels, e a fala da abertura (Reels e Ao Vivo).
2. Saem também as falas que dependiam dela: "Deu zebra!" e "era o favorito, com X por cento". A cartela "Números do jogo" (ADR-0158) continua, sem fala.
3. O worker não calcula, não guarda e não publica mais a Chance, nem a das Partidas já jogadas. A coluna `partida.chance_de_vitoria` fica no banco, sem uso.
4. `chanceDeVitoria` continua em `@liga/sim` só para testes e calibração. A simulação não muda (sem nova `VERSAO_SIM`).
5. As **Chances** do Resumo (ADR-0099: Semifinal, título, acesso e queda pela tabela) não mudam.

## Consequences

- Reels já publicados continuam com a barra.
