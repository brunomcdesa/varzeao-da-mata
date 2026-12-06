# ADR-0148: consultar-jogador mostra as trocas de Time

- **Situação:** aceita (05/12/2026).

## Contexto

Um Jogador reclamou na DM que foi tirado da Coruja sem pedir. O site mostrava só
`transferenciaUsada` e o histórico de jogos (Coruja na Rodada 1 da T3, Jacaré na Rodada 2), sem
dizer quem pediu a troca. O consultar-jogador também não mostrava, e o dono não abre o banco.

## Decisão

O `consultar-jogador` (só leitura) passa a listar, além do que já mostrava (ADR-0143):

- Transferências feitas, com o comentário que pediu (autor, hora e texto) quando o `ig_comment_id`
  é de um comentário; senão, a referência (`site:`, `troca:`, `convite:`).
- Pedidos de Transferência, com status, quem decide e o motivo.
- Convites de Técnico.
- Trocas casadas, com o autor, os dois Jogadores, os aceites de cada um e dos Times.

## Consequências

Reclamação de "me mudaram de Time" se responde rodando um workflow, sem acesso ao banco.
