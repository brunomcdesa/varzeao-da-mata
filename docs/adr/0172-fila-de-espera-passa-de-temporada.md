# A Fila de espera passa de Temporada

A Fila de espera vencia quando a Temporada encerrava (ADR-0111), e quem ainda não era Jogador ficava de fora sem saber. Agora ela passa para a Temporada seguinte, mantendo a ordem de chegada. Entre duas Temporadas ninguém é chamado.

Quem já tinha saído da Fila assim é recuperado pelo workflow `recuperar-fila` (sem `gravar`, só lista). Para cada um que não é Jogador nem Técnico: a Posição pedida no Time pedido; sem vaga, a mesma Posição em outro Time; sem vaga, a Posição equivalente (LAT↔ZAG, VOL↔MEI, PON↔ATA; goleiro não tem); sem nenhuma, volta para a Fila do Time pedido. A recuperação não responde ninguém no Instagram.
