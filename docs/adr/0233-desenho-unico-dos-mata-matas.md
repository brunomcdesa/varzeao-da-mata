# 0233 — Desenho único dos mata-matas e sub-aba da Supercopa

- Status: aceito (prévia aprovada pelo Bruno em 29/12/2026)
- Data: 2026-12-29

## Contexto

O Mata-mata da Liga tinha um desenho próprio (cartões cheios, Final no meio, colunas ligadas no computador). A Copa e o Mundial da Mata usavam uma grade solta. A Supercopa não tinha tela em Jogos.

## Decisão

- **Um desenho só:** a função `arvore` desenha o Mata-mata da Liga, a Copa e o Mundial, das Quartas em diante. No celular, dois jogos por linha e a Final no meio; no computador, colunas ligadas até a taça.
- **Fases maiores** (Fase do Clássico, Repescagem, Oitavas) seguem em grade, acima da chave.
- **Mundial parcial** usa os mesmos cartões cheios; o aviso "Chave parcial" e as vagas em aberto já dizem que falta gente.
- **Supercopa** (`#/jogos/supercopa`): o jogo da Temporada, por que cada Time está nele e, depois que ele acaba, quem já está na próxima. No dia do jogo, Jogos abre nela.

## Consequências

- Sai tudo dos dados que o site já recebe: não precisa esperar a atualização deles.
