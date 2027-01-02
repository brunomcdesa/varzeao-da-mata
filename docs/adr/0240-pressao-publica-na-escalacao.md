# 0240 — Pressão pública na Escalação

- Status: pronta na branch; tela aguardando aprovação da prévia
- Data: 2027-01-02

## Contexto

A Formação e a Postura saem para todos no Corte (ADR-0203), mas a Pressão (ADR-0208) não aparecia
em nenhuma tela pública, nem depois do jogo. A torcida não via uma escolha que muda a Partida.

## Decisão

- A página da Partida mostra a Pressão de cada lado junto da Formação e da Postura, a partir do
  Corte (`PartidaPublica.planos[lado].pressao`). Sem escolha do Técnico, mostra Normal.
- Só aparece onde a simulação usa a Pressão: Liga da T5 em diante. Mata-mata e Amistoso ficam sem o
  campo. A condição é uma só para a simulação e para o site (`pressaoNaPartida`).
- Até o Corte continua em segredo.

## Consequências

- Vale também para as Partidas da Liga já escaladas da T5 em diante.
- A simulação não muda; `VERSAO_SIM` não sobe. O Reels não muda.
