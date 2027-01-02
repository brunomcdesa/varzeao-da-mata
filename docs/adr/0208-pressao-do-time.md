# 0208 — Pressão do Time sem a bola

- Status: regra, escolha e tela prontas na branch; tela aguardando aprovação da prévia
- Data: 2026-12-22

## Contexto

Depois do Movimento sem bola (ADR-0202) e do Volante na tabela (ADR-0206), faltava o Técnico poder escolher como o Time defende: subir a linha para roubar a bola no campo do rival ou esperar atrás. Vale só na T5, com onze em campo (T4 e antes não mudam).

## Decisão

- **Pressão** é uma escolha nova do Técnico, com três níveis: **Baixa**, **Normal** (padrão, não muda nada) e **Alta**.
- Só o **Técnico** escolhe, **só no Plano do Time do site** (sem comando no Instagram e sem Dica da Liga por ora), em segredo até o Corte. O Capitão não escolhe nem sugere.
- Ciclo próprio: **Alta ganha da saída curta e perde para a bola longa**; **Baixa** é o contrário.
  - Alta: o rival perde a posse mais vezes na saída; a criação pelo Meio (Passe × Marcação) fica mais difícil para ele; mas a corrida na bola longa (Lançamento) fica bem mais fácil (espaço nas costas) e o contra-ataque do rival sai mais (também quando a posse é ganha contra a pressão).
  - Baixa: o contrário, em menor medida.
- Parâmetros em `PARAMETROS_ONZE.pressao`. Armazenada em `postura.pressao` (migração 054), entra na sim por `EntradaPartidaT4.pressao`, só na Liga em pontos corridos.
- `VERSAO_SIM_T4` 38 e `VERSAO_SIM_T5` 39. Vale só para o próximo jogo escalado.

## Calibração

`N=4000 pnpm --filter @liga/sim exec tsx scripts/calibrar-pressao-onze.ts` (4-4-2 × 4-4-2, ovr 70, Equilibradas): nenhuma Pressão passa de ~39% de vitória contra Normal (Normal × Normal: 36% × 38%); gols por jogo sobem de 3,76 (Normal) para 3,91 (Alta × Alta) e caem para 3,59 (Baixa × Baixa). Contra-ataques por jogo: 3,1 (Baixa), 4,2 (Normal), 6,6 (Alta × Alta). Ciclo (10 000 jogos): contra bola longa (3-5-2 Defensiva) Alta rende 34,7% e Baixa 37,0%; pelo Meio (4-1-2-1-2) Alta rende 35,7% e Baixa 33,1%; as diferenças são de poucos pontos, como o Bônus tático.

## Consequências

- O desenho do Reels não muda (só o motor); a Pressão não aparece nas telas públicas. (Mudou no ADR-0240: sai na Escalação, no Corte.)
- Termo novo no `GLOSSARY.md`.
