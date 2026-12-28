# 0230 — Reels de novidades da T5, antes do Mundial

- Status: aceito (prévia aprovada pelo Bruno em 2026-12-28)
- Data: 2026-12-28

## Contexto

A Abertura automática (ADR-0226) só cita as novidades. O Bruno pediu Reels próprios para explicar cada uma e que todos saiam antes do início do Mundial da Mata, na sexta 01/01, às 15h.

## Decisão

- Cinco Reels, na sexta 01/01, de hora em hora: Conta da Liga (9h), Novo formato de Liga (10h), Novidades em campo (11h), Novo jeito de assistir (12h) e Loja de verão (13h). A Abertura sai na véspera, às 21h, e diz "os detalhes, nos próximos Reels".
- As datas ditas (começo da Liga e primeiro jogo do Mundial) vêm do calendário no banco, não do código.
- O Novidades em campo mostra três lances de verdade das Formações novas, simulados com as regras da T5 e escolhidos por busca. Se a simulação mudar, os lances mudam sozinhos.
- O Novo jeito de assistir mostra um gol na Visão 3D. O gravador não tem placa de vídeo, então os quadros ficam prontos numa imagem (`video/gol-3d.jpg`), refeita com `scripts/folha-3d.ts`.
- Os números pequenos usam a Jersey 10: na Pixelify Sans, o 5 e o 2 pequenos se confundem com S e 8.
- Tudo em um módulo por parte: cenas e desenho em `renderer/src/novidadesT5.ts`; datas e legendas em `worker/src/programados/novidadesDaT5.ts`.
- A Pressão (ADR-0208) aparece no segundo Reels como escolha do Técnico na Liga.
- A Loja de verão dá a tela grande às comemorações de gestos reais (ADR-0229): Boxe na bandeirinha e Peixinho, já à venda, e Pulo do trovão e Robô, na Rodada 4. As outras quatro da Rodada 4 dividem uma cartela.
- Conta da Liga e a cena do Teto do Elenco entraram depois, a pedido do Bruno. As telas no celular são fotos do site de verdade (`packages/site/scripts/telas-da-conta.mjs`), com nomes inventados.
