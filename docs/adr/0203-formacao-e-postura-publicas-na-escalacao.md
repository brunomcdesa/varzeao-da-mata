# 0203 — Formação e Postura públicas na Escalação

- Status: aceito (prévia aprovada pelo Bruno em 21/12/2026)
- Data: 2026-12-21

## Contexto

A Formação e a Postura de cada Time eram escolhidas em segredo até o Corte e só apareciam
para todos depois do Apito, dentro do jogo. Quem olhava a Escalação no site não sabia como
cada lado ia jogar, e a escolha virava surpresa só no Ao Vivo.

## Decisão

- No Corte, junto com a Escalação, a página da Partida mostra para todos a Formação e a Postura
  de cada lado (`PartidaPublica.planos`), a partir da T2.
- Os valores são os que a simulação usa: o Plano que vale (ADR-0111/0158) e, sem escolha,
  Equilibrada e a Formação padrão (2-2-2; 4-4-2 com 11 em campo, ADR-0148).
- Até o Corte continua segredo: o rival não vê a escolha antes de ela travar, então o Bônus
  tático (ADR-0158) segue sem "resposta" à Postura do outro.
- A Marcação individual continua saindo só depois do Apito (ADR-0112).
- A simulação não muda; `VERSAO_SIM` não sobe.

## Consequências

- Entre o Corte e o Apito, a torcida já discute o confronto de Posturas (quem leva o Bônus tático).
- Próximo passo possível: levar a Formação e a Postura também à cartela da Escalação no Reels
  e na fala do Narrador.
