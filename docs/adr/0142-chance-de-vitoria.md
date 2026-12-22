# 0142 — Chance de vitória em cada Partida

- Status: substituído pelo ADR-0209 (22/12/2026). Antes: aceito (aprovado pelo dono em 02/12/2026, com prévia)
- Data: 2026-12-02

## Contexto

O dono quer que cada Partida mostre, desde a Escalação, a chance de vitória de cada Time e de empate, para a galera se preparar e saber quando deu zebra.

## Decisão

1. **Conta pelo próprio motor:** na simulação (no Corte, ADR-0038), a mesma entrada da Partida (Escalação, Formação, Postura, Clássico, Juiz, Batedores…) é simulada 2.000 vezes com sementes próprias e fixas (`chanceDeVitoria` em `@liga/sim`), nunca com a semente de verdade. Conta o tempo normal: no Mata-mata, o empate é o que vai para os pênaltis. Porcentagens inteiras que somam 100; o que pode acontecer nunca aparece como 0%.
2. **Guardada na Partida** (`partida.chance_de_vitoria`, migração 043) e publicada junto com a Escalação: barra compacta Mandante / Empate / Visitante na lista de Jogos (Rodada, Jogos de hoje) e barra com nomes na página da Partida (antes do Apito, no Ao Vivo e no Replay).
3. **Reels:** barra "Chance de vitória" na abertura e na capa, embaixo dos nomes (ou das plaquinhas da Briga). O Narrador diz na abertura (Reels e Ao Vivo): "Na conta da Liga, a Onça tem 52 por cento de chance de vitória, o Tatu 25, e o empate 23."
4. **Zebra:** quem vence no tempo normal com 25% de chance ou menos (`LIMITE_DA_ZEBRA`) ganha "Deu zebra!" na fala do fim.
5. Vale também nos Amistosos. Não mexe na simulação (sem nova `VERSAO_SIM`); Partidas já jogadas ficam sem Chance.

## Considered Options

- **Fórmula pelo OVR:** rejeitada; ignora Formação, Postura e Clássico, e daria números diferentes do que o motor faz.
- **Só no site:** rejeitada; o dono quis também a abertura do Ao Vivo e do Reels.
- **Na arte "Jogos de hoje" dos Stories:** fora por enquanto (o dono não marcou).

## Consequences

- Cerca de meio segundo a mais por Partida na simulação do Corte.
- A Chance da Força do Time segue fora das Chances do Resumo (ADR-0099): lá é "matemática" pura da tabela; aqui é o motor da Partida.
