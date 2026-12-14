# ADR-0163: Reels de agradecimento da Temporada 3

**Status:** aceito (12/12/2026)

## Contexto

A T1 e a T2 tiveram Reels de agradecimento com números da temporada, a participação da comunidade
e uma chamada para a próxima etapa da Liga. A T3 também precisa desse fechamento. A T4 já tem
mudanças confirmadas: onze em campo, novas Posições e novas Formações (ADR-0148).

## Decisão

- Criar o Reels `agradecimento-t3`, narrado pelo Seu Dito e com cartelas de abertura, números da
  temporada, agradecimento e chamada para a T4.
- Ler do banco os Jogadores que entraram em campo, partidas, gols sem os pênaltis da disputa e os
  Times participantes da T3. A gravação espera se houver jogo sem resultado.
- Gerar a prévia por workflow manual. Publicar é uma ação separada, depois da aprovação do dono.
- Não incluir o Reels na agenda automática de Programados nem criar, nesta decisão, um fluxo para
  agradecimentos de temporadas futuras.

## Consequências

- O renderer, o worker e `.github/workflows/agradecimento-t3.yml` passam a oferecer gravação e
  publicação em duas etapas.
- A prévia fica disponível no branch `amostras-agradecimento-t3` e no link do R2 mostrado no log.
- A legenda e o Reels usam os mesmos números do banco no momento de cada ação.
