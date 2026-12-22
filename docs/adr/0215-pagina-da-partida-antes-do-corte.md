# 0215 — Página da Partida antes do Corte, para o Palpite

- Status: aceito (pedido do dono)
- Data: 2026-12-22

## Contexto

O Palpite (ADR-0089) vale até o Corte e mora na página da Partida. Mas `partidas/<id>.json` só era publicado com a Escalação, que sai no Corte: o formulário nunca aparecia. O envio também não estava ligado ao botão.

## Decisão

1. Da T3 em diante, a Partida ganha página desde que está no calendário: confronto, horário e Palpite, com `escalacoes` e `resultado` nulos. Nada do que é secreto até o Corte ou até o Apito Inicial sai antes.
2. O calendário marca `palpite` nas Partidas abertas. A lista de jogos e o Início convidam a palpitar e lembram o Palpite dado neste navegador.
3. Sem Vínculo, a página explica como vincular. Depois do Corte, diz que os Palpites fecharam.
4. O ranking "Palpiteiros da Temporada" (página Jogos) aparece mesmo vazio, com o convite.

## Consequências

- Cada publicação do site envia também as Partidas futuras da Temporada (arquivos pequenos).
- As regras e o pagamento do Palpite não mudam.
