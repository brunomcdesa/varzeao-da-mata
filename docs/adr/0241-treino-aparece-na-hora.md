# O Treino aparece no site assim que termina

Quem terminava o Treino (ADR-0159) via a Habilidade antiga no site por até 10 minutos, até a coleta seguinte. Com jogo escalado e ainda não encerrado, a espera ia até o fim do Ao Vivo, porque o site mostra as Habilidades de antes da Partida.

## Decisão

- **Para o dono, na hora:** ao concluir o Treino que vale, o navegador soma o ganho às Habilidades e ao OVR publicados, até a publicação trazer aquele Treino.
- **Para todo mundo, em 1 ou 2 minutos:** a borda dispara a coleta ao concluir o Treino que vale, como já faz com o Visual e as escolhas. A prática não dispara.
- **Com jogo pendente:** o site mostra as Habilidades de antes da Partida mais os Treinos feitos depois da Escalação. A evolução da Partida continua escondida até o fim do Ao Vivo.
- **Entre a Escalação e a simulação:** o Treino não muda a Partida já escalada, mas o ganho dele é somado ao que fica no Jogador. Antes, a simulação gravava por cima e o ganho se perdia.

## Considered Options

- **Só disparar a coleta:** rejeitada. O dono ainda esperaria, e o jogo pendente continuaria escondendo o Treino.
- **Mostrar no site o valor exato do banco:** rejeitada. Com jogo pendente, revelaria a evolução antes do Ao Vivo.

## Consequences

- `partida.escalada_em` (migração 058) marca a hora da Escalação. Partidas antigas ficam sem ela e seguem como antes.
- A simulação não muda, então a `VERSAO_SIM` não sobe.
