# 0232 — Chave do Mundial da Mata no site

- Status: aceito (prévia da tela aprovada pelo Bruno em 29/12/2026)
- Data: 2026-12-29

## Contexto

O Mundial da Mata (ADR-0211) só aparecia no Reels e na História. Quem segue a Liga não via os confrontos nem entendia por que cada Time caiu naquela posição.

## Decisão

- **Onde:** Jogos ganha a sub-aba Mundial (`#/jogos/mundial`), com duas partes: "Chave" e "Por que está assim?".
- **Quando:** sempre. Nos dias do Mundial, Jogos já abre nessa sub-aba.
  - Na Temporada que o Mundial abre (T5, T9…), mostra a chave dele. Com o campeão decidido e o primeiro Título novo conquistado, surge a parte "Próximo", com a corrida para o Mundial seguinte.
  - Nas outras Temporadas, a tela é a corrida para o próximo Mundial: cada campeão entra quando a competição dele acaba, até o torneio acontecer de novo.
- **Chave parcial:** Título sem campeão vira "Vaga em aberto". Ninguém avança por folga até a lista fechar, porque o campeão que falta pode mudar a ordem.
- **Preenchimento:** cada vaga se preenche assim que a competição dela acaba, sem esperar o fechamento da Temporada.
- **Explicação:** a conta dos pontos de cada Time, o motivo do desempate e as regras do ADR-0211.
- **Dados:** o worker publica `mundial` no `liga.json` com o mesmo ranking que cria os jogos. O site só monta a chave com a mesma ordem das posições (`ordemDaChave`).
- **Temporada, História e Time:** o Mundial ganha card na página Temporada (o primeiro, antes da Copa e da Supercopa), os fatos da Temporada na História e a taça branca na galeria "Títulos por Time" e na página do Time. Na ordem da galeria, o Título do Mundial vale antes do da Liga, por ser o mais raro.
- **Sem estragar o Ao Vivo:** o Título só entra na conta depois do fim do Ao Vivo do jogo que decide.

## Consequências

- A sub-aba só aparece depois que o worker publicar o `liga.json` novo.
- O jogo do Mundial encerrado passa a dizer "avança", "na final do Mundial" ou "campeão do Mundial" (antes, sempre "na final").
