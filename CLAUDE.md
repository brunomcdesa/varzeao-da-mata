# CLAUDE.md — Varzeão da Mata

Mapa curto para não precisar explorar o repositório a cada sessão. Leia só o arquivo da tarefa.

## O projeto
Jogo de futebol no Instagram: seguidores comentam (ENTRO, CRAQUE...), viram Jogadores de 8 Times de bichos
brasileiros e acompanham Partidas simuladas em Reels diários, além do site/App (PWA). Monorepo pnpm,
TypeScript, pacotes `@liga/*` (shared, sim, renderer, worker, edge, admin, site). Fase atual: Temporada 4 (11 em campo, ADR-0148)
(código `*T4`); `VERSAO_SIM` 20. Leitura de contexto só se a tarefa pedir: `README.md`,
`docs/arquitetura.md`, `docs/times.md`, `docs/implantacao.md`, `docs/painel-de-audiencia.md`,
`docs/t4-o-que-falta.md`.

## Economia de tokens
- Sempre carregar e seguir a skill `modo-caverna` (caveman) no início de qualquer tarefa e em toda resposta.
- Respostas curtas e diretas, em português do Brasil. Sem introdução, sem recapitular passos.
- Não leia arquivos grandes inteiros: use `grep -n` e leia só o trecho (`sed -n A,Bp`).
- Testes: durante o trabalho, só o arquivo de teste ligado ao que mudou
  (`cd packages/worker && npx vitest run test/X.test.ts`). Antes de subir: `pnpm -r test` e
  `pnpm -r typecheck` (pacotes em paralelo).
- Não rode `pnpm calibrar`, `gravar` ou testes de voz sem pedido (caros e com cota do Gemini).
- Saída de comandos: filtre (`| tail`, `| grep -E "✓|×|Error"`).

## Onde fica cada coisa
- `GLOSSARY.md`: termos oficiais. `docs/adr/NNNN-*.md`: decisões (próximo número = último + 1; hoje 0201).
- `packages/shared/src`: tipos e regras puras (Times, OVR, Habilidades, cartões, Moedas, Copa).
- `packages/sim/src`: motor da Partida (`partida.ts`, `duelo.ts`, `evolucao.ts`, `nota.ts`,
  `parametros.ts`). Mudou a simulação → sobe `VERSAO_SIM`; vale só para o próximo jogo escalado.
- `packages/renderer/src`: desenho do Reels/Ao Vivo/Replay e Narração (`narracao.ts`,
  `narradores.ts`, `roteiro.ts`) e os Reels de anúncio.
- `packages/worker/src`: a Liga em si (banco PostgreSQL).
  - `coletar.ts`: leitura dos comentários, Inscrição, Transferência, `moverJogador`.
  - `comandos.ts`: frases que o leitor entende (comentário ignorado → ensinar aqui, com teste).
  - `escalacao.ts`, `partida.ts`, `resumo.ts`, `site.ts` (exporta dados do site), `calendario.ts`.
  - Ferramentas do dono: `aMao.ts` (Capitão/OVR à mão), `trocaDeConta.ts`, `apoiador.ts`,
    `tecnico.ts`, `rebalanceamento.ts`, `linkDeVinculo.ts`.
  - `packages/worker/migracoes/NNN_*.sql` (fora de `src/`): rodam em ordem; nova = próximo número (hoje 054).
  - `scripts/liga.ts`: um `case` por comando `pnpm liga X` (lista no topo do arquivo).
  - `test/`: Vitest com PGlite em memória (`bancoDeTeste()`); inscrever via `processarComentario`.
- `packages/edge/src`: Worker da Cloudflare (Vínculo, Avisos, Ao Vivo, webhook, painel).
- `packages/admin/src`: Worker do painel de audiência (só leitura, atrás do Cloudflare Access).
- `packages/site/src`: site/App (PWA); páginas em `paginas/`.
- Comandos úteis (raiz): `pnpm liga X` (Liga no computador, banco PGlite em `.cache/liga-local`, ou
  `DATABASE_URL`), `pnpm job coletar|partida|resumo`, `pnpm site` (localhost:5174), `pnpm site:build`,
  `pnpm demo`, `pnpm verificar` (confere .env), `pnpm edge:deploy`, `pnpm painel:deploy`.
- `docs/`: `adr/` (decisões), `arquitetura.md`, `times.md`, `implantacao.md`, `marca/`.
- `.github/workflows/*.yml` (~50): um workflow por ação do dono; padrão = `pnpm liga X` com
  `--gravar` opcional e depois `pnpm job coletar` para republicar o site.

## Regras do projeto
- Toda regra nova ganha teste; decisão relevante vira ADR; termo novo vai ao GLOSSARY.
- Mudança visual: prévia antes, branch próprio até aprovação.
- Commits como Bruno Cardoso <brunocdesa.dev@gmail.com>; branch principal `master`.
- Nunca pedir tokens/senhas no chat.
