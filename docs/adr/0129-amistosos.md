# ADR-0129 — Amistosos nos dias da Copa e do Mata-mata

## Contexto
Nos dias da Copa (ADR-0088) e do Mata-mata (ADR-0048), quem já caiu fica parado: no dia das
Quartas, os 8 eliminados nas Oitavas; no último dia da Copa, 14 Times; na Semifinal e na Final
da Liga, 8 e 12. Os Jogadores desses Times ficam dias sem jogo, e sobram horários livres no dia.

## Decisão
- **Quem joga:** todo Time sem Partida oficial no dia, nos dias da Copa e do Mata-mata (T3 em
  diante; a Supercopa fica de fora). Inclui quem perdeu a Semifinal, no dia da Final.
- **Confrontos:** os dois rivais de um Clássico livres no mesmo dia jogam entre si; os outros pares
  são sorteados com semente fixa, sem repetir o último adversário quando der. Manda quem tem a
  melhor campanha (a da Fase de Liga no Mata-mata; a da Temporada anterior na Copa).
- **Horários:** um por horário livre (11h às 18h; 9h às 18h com 10 Times por Série), nunca junto
  de jogo oficial nem dos horários que a Copa ainda vai usar no mesmo dia. Dois por horário só
  quando faltar horário (o dia das Quartas tem 15h e 16h para 4 Amistosos). Só entra horário com
  pelo menos 1 hora pela frente.
- **Criação:** `criarAmistososPendentes`, idempotente, nos jobs `escalar` e `resumo`, logo depois
  de a Copa e o Mata-mata criarem o dia seguinte. A Partida fica na Rodada do dia, com
  `partida.amistoso`.
- **O que vale:** a Habilidade evolui com metade do ganho e o Clássico não dobra as ações (fica só
  na tela) — `t3.amistoso` na simulação, VERSAO_SIM_T3 23. Empate fica empatado (a simulação recebe
  a fase LIGA). Moedas pela metade: gol 2, assistência 1, vitória do Técnico 2; o Salário segue o
  do dia, sem nada a mais. Palpite vale. Fica fora da Tabela, da Artilharia, do Craque, da Seleção,
  das Conquistas, do Rei do Clássico e do Título. O cartão fica no Amistoso: ninguém chega
  suspenso nele nem sai suspenso dele, e ele não cumpre Suspensão.
- **Escalação:** as regras de sempre (rodízio, Presença, Corte, Capitão ou Técnico). Conta no
  rodízio e no Capitão ativo (ADR-0114). Fixar no Amistoso gasta a vez de "um a cada dois
  jogos" (ADR-0111), como em qualquer jogo (mudou em 16/12/2026, ADR-0191). Sem a prioridade da Resenha no Clássico.
- **Público:** Ao Vivo, Replay e Reels próprio, com o selo "Amistoso" na capa e na abertura e o
  Narrador dizendo "sem valer pontos". Cartela "Amistosos" no Resumo. No site, bloco próprio na
  Rodada, sub-aba "Amistosos" em Jogos e linha separada na Carreira (o OVR do histórico conta). Os
  Avisos são os mesmos, com "Amistoso" na frente. No Stories do dia, os Amistosos entram na lista "Jogos de hoje", apagados e com selo "AMISTOSO" (ADR-0126, adendo de 02/12/2026; substitui a arte separada "Amistosos de hoje").
- **Lançamento:** Reels Programado "amistosos" na véspera dos primeiros (segunda 30/11, 20h).

## Alternativas
- Moedas e Habilidade iguais ao jogo oficial: descartado pelo dono, para premiar mais quem segue
  na disputa.
- Só no site, sem Reels: descartado, o Reels é o que leva o Amistoso ao público.
- Pênaltis no empate: descartado, nada está em disputa.

## Consequências
- Partidas já jogadas não mudam. A VERSAO_SIM_T3 23 vale para os jogos escalados daqui em diante;
  os oficiais saem iguais aos da 22.
- Toda consulta que olha o Mata-mata ou a Copa pela Rodada precisa ignorar `amistoso`.
