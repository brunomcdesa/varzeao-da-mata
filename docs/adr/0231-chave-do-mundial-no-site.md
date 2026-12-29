# 0231 — Chave do Mundial da Mata no site

- Status: proposto (prévia da tela aguardando aprovação do Bruno)
- Data: 2026-12-29

## Contexto

O Mundial da Mata (ADR-0211) só aparecia no Reels e na História. Quem segue a Liga não via os confrontos nem entendia por que cada Time caiu naquela posição.

## Decisão

- **Onde:** Jogos ganha a sub-aba Mundial (`#/jogos/mundial`), com duas partes: "Chave" e "Por que está assim?".
- **Quando:** na última Temporada do ciclo (chave parcial) e na Temporada que o Mundial abre. Nos dias dele, Jogos já abre nessa sub-aba.
- **Chave parcial:** Título sem campeão vira "Vaga em aberto". Ninguém avança por folga até a lista fechar, porque o campeão que falta pode mudar a ordem.
- **Preenchimento:** cada vaga se preenche assim que a competição dela acaba, sem esperar o fechamento da Temporada.
- **Explicação:** a conta dos pontos de cada Time, o motivo do desempate e as regras do ADR-0211.
- **Dados:** o worker publica `mundial` no `liga.json` com o mesmo ranking que cria os jogos. O site só monta a chave com a mesma ordem das posições (`ordemDaChave`).
- **Sem estragar o Ao Vivo:** o Título só entra na conta depois do fim do Ao Vivo do jogo que decide.

## Consequências

- A sub-aba só aparece depois que o worker publicar o `liga.json` novo.
- O jogo do Mundial encerrado passa a dizer "avança", "na final do Mundial" ou "campeão do Mundial" (antes, sempre "na final").
