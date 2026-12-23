# 0216 — Presença no Plano do Time e na escalação provável

- Status: proposto (pedido do dono; visual esperando aprovação da prévia)
- Data: 2026-12-23

## Contexto

O Técnico não via quem confirmou Presença e gastava titular fixado com quem já ia entrar. A escalação provável era feita no site só com os dados públicos (jogos e Inscrição): ignorava Presença, Craque, Partidas Fora e corte da Formação, e podia sair diferente da Escalação.

## Decisão

1. O painel do Time (borda, só para quem é do Time) traz `confirmados` e `provavel`.
2. `provavelDaPartida` usa a mesma função da Escalação (`prepararEscalacao`), sem gravar: é o Time que sairia se o Corte fosse agora. O Craque da votação aberta é o que lidera no momento.
3. O Plano do Time mostra, a todos do Time com Vínculo, quem confirmou, com "Vai jogar", "Banco" ou "Fora deste jogo", e quem falta. Na lista de fixar, quem confirmou leva "✓ Confirmou". No campinho, leva o ✓.
4. A página confere de novo ao voltar para ela e, para o Técnico, a cada minuto. Essa conferência só troca a Presença e a provável, para não apagar um formulário no meio.
5. Quem não é do Time segue vendo a provável pública, sem a Presença: o Plano é segredo até o Corte.

## Consequências

- Confirmar não garante a vaga: a prioridade no rodízio não muda (ADR-0023).
- O painel faz mais algumas leituras no banco por pedido.
